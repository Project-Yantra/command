import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone

COMMAND_URL = os.environ.get("YANTRA_COMMAND_URL", "").rstrip("/")
MCP_TOKEN = os.environ.get("YANTRA_MCP_TOKEN", "").strip()
TICKET_ID = os.environ.get("YANTRA_TICKET_ID", "").strip()
RUN_ID = os.environ.get("YANTRA_HERMES_RUN_ID", "").strip()
PROJECT_SLUG = os.environ.get("YANTRA_PROJECT", "general").strip()
PROVIDER_BUCKET = os.environ.get("YANTRA_PROVIDER_BUCKET", "ultra").strip()
OWNER_EMAIL = os.environ.get("YANTRA_OWNER_EMAIL", "").strip()
PROFILE_ID = os.environ.get("YANTRA_PROFILE_ID", "").strip()


def fetch_iap_access_token() -> str:
    """Fetch a Google OAuth 2.0 access token (openid + userinfo.email) for Cloud Run IAP."""
    scopes = urllib.parse.quote(
        "openid,https://www.googleapis.com/auth/userinfo.email", safe=","
    )
    meta_url = (
        "http://metadata.google.internal/computeMetadata/v1/instance/"
        f"service-accounts/default/token?scopes={scopes}"
    )
    try:
        req = urllib.request.Request(meta_url, headers={"Metadata-Flavor": "Google"})
        with urllib.request.urlopen(req, timeout=10) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
            return str(payload.get("access_token", "")).strip()
    except Exception as exc:
        print(f"[Hermes Runner] Warning: could not fetch OAuth access token from metadata server: {exc}")
        return ""


def mcp_call(tool_name: str, args: dict, timeout: int = 90) -> dict:
    if not COMMAND_URL or not MCP_TOKEN:
        return {"ok": False, "error": "Missing YANTRA_COMMAND_URL or YANTRA_MCP_TOKEN"}
    headers = {
        "Content-Type": "application/json",
        "X-Yantra-MCP-Token": MCP_TOKEN,
    }
    if OWNER_EMAIL:
        headers["X-Yantra-Owner-Email"] = OWNER_EMAIL
    if PROFILE_ID:
        headers["X-Yantra-Profile-Id"] = PROFILE_ID
    access_token = fetch_iap_access_token()
    if access_token:
        headers["Authorization"] = f"Bearer {access_token}"
    req = urllib.request.Request(
        f"{COMMAND_URL}/api/mcp/call",
        data=json.dumps({"tool": tool_name, "args": args}).encode("utf-8"),
        headers=headers,
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        body = ""
        try:
            body = err.read().decode("utf-8", errors="replace")[:400]
        except Exception:
            pass
        print(f"[Hermes Runner] MCP HTTP {err.code} on {tool_name}: {body}")
        raise


def extract_repo_target(text: str):
    """Optional: detect explicit 'repo: owner/name' and 'path: dir/file.md' hints in constraints."""
    repo_m = re.search(r"repo\s*:\s*([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+)", text or "", re.IGNORECASE)
    path_m = re.search(r"path\s*:\s*([A-Za-z0-9_./-]+)", text or "", re.IGNORECASE)
    if repo_m:
        return repo_m.group(1).strip(), (path_m.group(1).strip() if path_m else f"docs/hermes-{TICKET_ID.lower()}.md")
    return None, None


def main():
    print(
        f"[Hermes Runner] Starting run={RUN_ID} ticket={TICKET_ID} project={PROJECT_SLUG} "
        f"bucket={PROVIDER_BUCKET} profile={PROFILE_ID or 'legacy'} at {datetime.now(timezone.utc).isoformat()}"
    )
    if not TICKET_ID:
        print("[Hermes Runner] No YANTRA_TICKET_ID supplied; exiting cleanly.")
        sys.exit(0)

    try:
        # 1. Fetch the 4-Field Ticket from Command
        t_res = mcp_call("get_ticket", {"ticketId": TICKET_ID})
        ticket = t_res.get("ticket") or {}
        title = ticket.get("title") or TICKET_ID
        outcome = ticket.get("outcome") or "Execute ticket objective cleanly."
        constraints = ticket.get("constraints") or "Do not touch main branch."
        verify = ticket.get("verify") or "Deliverable satisfies outcome and constraints."
        budget = ticket.get("budget") or "15 min, 1 try"
        bucket = ticket.get("providerBucket") or PROVIDER_BUCKET or "ultra"

        # 2. Recall relevant Warm Memory canon via Command's MCP Bridge
        query = f"{title} {outcome}"[:240]
        mem = mcp_call("search_warm_memory", {"project": PROJECT_SLUG, "query": query})
        hits = mem.get("results") or []
        print(f"[Hermes Runner] Recalled Warm Memory hits: {len(hits)}")

        mem_context = "\n\n".join(
            f"### {h.get('title', 'Memory')}\n{str(h.get('content', ''))[:1600]}"
            for h in hits[:5]
        ) or "(No prior Warm Memory hits found for this project.)"

        # 3. Execute Full Agent Loop via brokered llm_complete
        prompt = (
            f"You are Hermes, an autonomous execution runner inside Yantra Command.\n"
            f"Execute the following 4-Field Ticket cleanly, thoroughly, and concisely in Markdown.\n\n"
            f"## 4-Field Ticket ({TICKET_ID} • Project: {PROJECT_SLUG})\n"
            f"- **Title:** {title}\n"
            f"- **Outcome:** {outcome}\n"
            f"- **Constraints:** {constraints}\n"
            f"- **Verify:** {verify}\n"
            f"- **Budget:** {budget}\n\n"
            f"## Recalled Warm Memory ({len(hits)} hits)\n"
            f"{mem_context}\n\n"
            f"## Instructions\n"
            f"1. Produce the exact deliverable requested in Outcome while strictly obeying Constraints.\n"
            f"2. End with a short '## Verification Checklist' section mapping your output against Verify.\n"
            f"3. Do not include meta-chatter; output the ready-to-use deliverable directly."
        )

        llm = mcp_call("llm_complete", {"bucket": bucket, "prompt": prompt}, timeout=120)
        if not llm.get("ok") or not llm.get("text"):
            raise RuntimeError(llm.get("error") or "llm_complete returned empty output")

        deliverable = str(llm.get("text", "")).strip()
        model_used = str(llm.get("model", bucket))
        print(f"[Hermes Runner] Generated deliverable: {len(deliverable)} chars via {model_used}")

        # 4. Save deliverable back to Warm Memory so it is visible in Memory -> Docs and reusable by Claude/Gemini
        mem_title = f"Hermes Deliverable: {title} ({TICKET_ID})"
        mcp_call(
            "save_warm_memory",
            {
                "project": PROJECT_SLUG,
                "title": mem_title,
                "content": deliverable[:12000],
                "tags": ["hermes", "deliverable", TICKET_ID.lower()],
            },
        )

        # 5. Optional: if constraints explicitly specify 'repo: owner/name', commit to agent/<ticket> branch
        commit_note = ""
        repo_slug, target_path = extract_repo_target(f"{constraints}\n{verify}")
        if repo_slug and target_path:
            branch_name = f"agent/{TICKET_ID.lower()}"
            c_res = mcp_call(
                "commit_to_agent_branch",
                {
                    "repo": repo_slug,
                    "branch": branch_name,
                    "path": target_path,
                    "content": deliverable,
                    "message": f"hermes({TICKET_ID}): {title}",
                },
            )
            if c_res.get("ok"):
                commit_note = f" • Committed to {repo_slug}@{branch_name}:{target_path}"
            else:
                commit_note = f" • GitHub commit skipped ({c_res.get('error', 'not configured')})"

        # 6. Report completion back to Command's control plane
        summary_note = (
            f"Completed via {model_used} ({len(hits)} memory hits, {len(deliverable)} chars). "
            f"Saved to Warm Memory as '{mem_title}'{commit_note}."
        )
        report = mcp_call(
            "report_ticket_status",
            {
                "runId": RUN_ID,
                "ticketId": TICKET_ID,
                "status": "completed",
                "notes": summary_note,
            },
        )
        print(f"[Hermes Runner] Control-plane report: {json.dumps(report)}")

    except Exception as exc:
        err_msg = f"Hermes parked on error: {str(exc)[:260]}"
        print(f"[Hermes Runner] ERROR: {err_msg}")
        try:
            mcp_call(
                "report_ticket_status",
                {
                    "runId": RUN_ID,
                    "ticketId": TICKET_ID,
                    "status": "parked",
                    "notes": err_msg,
                },
            )
        except Exception as rep_exc:
            print(f"[Hermes Runner] Failed to report parked status: {rep_exc}")
        sys.exit(1)


if __name__ == "__main__":
    main()
