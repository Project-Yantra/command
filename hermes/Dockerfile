# Yantra Command — Stage 5B Sandboxed Hermes Runner (Cloud Run Job)
# Zero raw GitHub/prod credentials inside container; all access brokered via Command MCP Bridge.
FROM nousresearch/hermes-agent:main

WORKDIR /workspace
COPY entrypoint.py /workspace/entrypoint.py

ENV PYTHONUNBUFFERED=1
ENTRYPOINT ["python3", "/workspace/entrypoint.py"]
