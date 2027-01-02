#!/usr/bin/env python3
"""Yantra Command v3.7.0 — Sandboxed Claude Agent SDK Sub-Agent Runner.
Invoked by Chief Hermes for coding, PR verification, or Maker-Checker audits.
Authenticates via CLAUDE_CODE_OAUTH_TOKEN (Claude Pro subscription).
"""
import json
import os
import subprocess
import sys
import urllib.request

COMMAND_URL = os.environ.get("YANTRA_COMMAND_URL", "").rstrip("/")
MCP_TOKEN = os.environ.get("YANTRA_MCP_TOKEN", "")
RUN_ID = os.environ.get("YANTRA_RUN_ID", "")
TICKET_ID = os.environ.get("YANTRA_TICKET_ID", "")
ROLE = os.environ.get("YANTRA_SUBAGENT_ROLE", "maker")  # maker | checker
PROMPT = os.environ.get("YANTRA_SUBAGENT_PROMPT", "")


def mcp_call(tool: str, args: dict):
    if not COMMAND_URL or not MCP_TOKEN:
        return {"ok": False, "error": "Missing YANTRA_COMMAND_URL or YANTRA_MCP_TOKEN"}
    req = urllib.request.Request(
        f"{COMMAND_URL}/api/mcp/call",
        data=json.dumps({"tool": tool, "args": args}).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "x-yantra-mcp-token": MCP_TOKEN,
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        return json.loads(resp.read().decode("utf-8"))


def main():
    if not PROMPT:
        print("No YANTRA_SUBAGENT_PROMPT provided; exiting cleanly.")
        sys.exit(0)

    # Ensure Claude Pro OAuth is used rather than pay-as-you-go API key
    env = os.environ.copy()
    env.pop("ANTHROPIC_API_KEY", None)

    if not env.get("CLAUDE_CODE_OAUTH_TOKEN"):
        msg = "CLAUDE_CODE_OAUTH_TOKEN is not configured on yantra-claude-runner."
        print(msg, file=sys.stderr)
        if RUN_ID:
            mcp_call("report_ticket_status", {"runId": RUN_ID, "ticketId": TICKET_ID, "status": "failed", "notes": msg})
        sys.exit(1)

    cmd = ["claude", "-p", PROMPT, "--output-format", "json"]
    proc = subprocess.run(cmd, env=env, capture_output=True, text=True, timeout=1800)
    output_text = proc.stdout.strip() or proc.stderr.strip()

    status = "completed" if proc.returncode == 0 else "failed"
    notes = f"[Claude SDK {ROLE.upper()} exit={proc.returncode}]\n{output_text[:3500]}"
    if RUN_ID:
        mcp_call("report_ticket_status", {"runId": RUN_ID, "ticketId": TICKET_ID, "status": status, "notes": notes})
    print(notes)
    sys.exit(proc.returncode)


if __name__ == "__main__":
    main()
