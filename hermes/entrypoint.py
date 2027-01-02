import json
import os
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


def mcp_call(tool_name: str, args: dict) -> dict:
    if not COMMAND_URL or not MCP_TOKEN:
        return {"ok": False, "error": "Missing YANTRA_COMMAND_URL or YANTRA_MCP_TOKEN"}
    headers = {
        "Content-Type": "application/json",
        "X-Yantra-MCP-Token": MCP_TOKEN,
    }
    if OWNER_EMAIL:
        headers["X-Yantra-Owner-Email"] = OWNER_EMAIL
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
        with urllib.request.urlopen(req, timeout=45) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        body = ""
        try:
            body = err.read().decode("utf-8", errors="replace")[:300]
        except Exception:
            pass
        print(f"[Hermes Runner] MCP HTTP {err.code} on {tool_name}: {body}")
        raise


def main():
    print(f"[Hermes Runner] Starting run={RUN_ID} ticket={TICKET_ID} project={PROJECT_SLUG} bucket={PROVIDER_BUCKET} at {datetime.now(timezone.utc).isoformat()}")
    if not TICKET_ID:
        print("[Hermes Runner] No YANTRA_TICKET_ID supplied; exiting cleanly.")
        sys.exit(0)

    # 1. Fetch Warm Memory canon via Command's brokered MCP Bridge (zero raw keys in container)
    mem = mcp_call("search_warm_memory", {"project": PROJECT_SLUG, "query": f"ticket {TICKET_ID} architecture canon"})
    print(f"[Hermes Runner] Recalled Warm Memory hits: {len(mem.get('results', []))}")

    # 2. Report run completion / parked status back to Command's control plane
    report = mcp_call(
        "report_ticket_status",
        {
            "runId": RUN_ID,
            "ticketId": TICKET_ID,
            "status": "completed",
            "notes": f"Hermes verified MCP bridge ({len(mem.get('results', []))} memory hits, bucket={PROVIDER_BUCKET}). Ready for full agent loop.",
        },
    )
    print(f"[Hermes Runner] Control-plane report: {json.dumps(report)}")


if __name__ == "__main__":
    main()
