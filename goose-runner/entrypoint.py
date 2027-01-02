#!/usr/bin/env python3
"""Yantra Command v3.7.0 — Sandboxed AAIF Goose Sub-Agent Runner.
Invoked by Chief Hermes for multi-model OpenRouter/open-weight autonomous tasks.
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
ROLE = os.environ.get("YANTRA_SUBAGENT_ROLE", "maker")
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

    env = os.environ.copy()
    env.setdefault("GOOSE_PROVIDER", "openrouter")
    env.setdefault("GOOSE_MODEL", "google/gemini-2.5-flash")

    cmd = ["goose", "run", "--text", PROMPT]
    proc = subprocess.run(cmd, env=env, capture_output=True, text=True, timeout=1800)
    output_text = proc.stdout.strip() or proc.stderr.strip()

    status = "completed" if proc.returncode == 0 else "failed"
    notes = f"[Goose {ROLE.upper()} ({env['GOOSE_PROVIDER']}/{env['GOOSE_MODEL']}) exit={proc.returncode}]\n{output_text[:3500]}"
    if RUN_ID:
        mcp_call("report_ticket_status", {"runId": RUN_ID, "ticketId": TICKET_ID, "status": status, "notes": notes})
    print(notes)
    sys.exit(proc.returncode)


if __name__ == "__main__":
    main()
