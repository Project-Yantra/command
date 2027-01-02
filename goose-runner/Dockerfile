# Yantra Command v3.7.0 — AAIF Goose Autonomous Runner (Cloud Run Job)
# Vendor-neutral open-source agent harness routed via OpenRouter / Gemini.
FROM python:3.12-slim-bookworm

RUN apt-get update && apt-get install -y --no-install-recommends \
    curl git ca-certificates bzip2 \
  && rm -rf /var/lib/apt/lists/*

RUN curl -fsSL https://github.com/aaif-goose/goose/releases/download/stable/download_cli.sh | bash || true
ENV PATH="/root/.local/bin:${PATH}"

WORKDIR /workspace
COPY entrypoint.py /workspace/entrypoint.py

ENV PYTHONUNBUFFERED=1
ENTRYPOINT ["python3", "/workspace/entrypoint.py"]
