# Yantra Command v3.7.0 — Claude Agent SDK Runner (Cloud Run Job)
# Uses Claude Pro subscription via CLAUDE_CODE_OAUTH_TOKEN (ANTHROPIC_API_KEY explicitly unset).
FROM node:22-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 python3-pip git curl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

RUN npm install -g @anthropic-ai/claude-code

WORKDIR /workspace
COPY entrypoint.py /workspace/entrypoint.py

ENV PYTHONUNBUFFERED=1
ENTRYPOINT ["python3", "/workspace/entrypoint.py"]
