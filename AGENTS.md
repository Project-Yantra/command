# Yantra Command — AGENTS.md (Stage 5A Software Factory Map)

This file is a map, not a manual. Follow these hard boundaries on every autonomous or chat-dispatched run.

## 1. Repository & Branch Rules
- One ticket, one branch, one PR. Branch name: `agent/<slug>` or `night/T-<id>`.
- **Never push directly to `main`.** Control-plane guardrails hard-deny direct `main` writes.
- **Zero secrets in code:** Never hardcode API keys, PATs, or `.env` values. Pre-commit secret scanning blocks any diff containing tokens.
- Verify command before marking done: `npm run build` (must exit `0`).

## 2. 4-Field Ticket Contract (Mandatory)
Every autonomous or worker task must specify:
1. **Outcome:** Exact target state, not an activity.
2. **Constraints:** Paths and rules you must not touch.
3. **Verify:** Deterministic shell/test command that exits `0` only when done.
4. **Budget:** Wall-clock minutes, max retry loops (default 3), and max diff lines.

## 3. Working Rules (Codex Standard)
- **On pushback:** Evaluate feedback on its merits. If your reasoning holds, defend it. If unsure, investigate. If wrong, acknowledge the specific mistake and correct it.
- **On blockers:** If your chosen approach creates an obstacle, pivot to another approach within scope and continue unless policy or a genuine technical dependency blocks it.
- **On long runs:** Post a brief progress update after each completed milestone, then continue.

## 4. Clean Park Rule
- If stuck after **3 retries or 20 minutes**, stop cleanly. Write what you tried, what failed, and the **single human decision** required into `NOTES.md` and park the ticket. Never weaken or delete tests to force a green run.
