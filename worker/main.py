import base64
import json
import os
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path
import requests
from google.cloud import firestore

WORKER_JOBS_COL = "yantra_command_worker_jobs"
MAX_INLINE_ARTIFACT_BYTES = 250_000  # Keep Firestore docs lean


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def commit_artifact_to_github(file_path: Path, commit_target: dict, token: str) -> dict:
    owner = commit_target.get("owner") or os.getenv("GITHUB_DEFAULT_OWNER", "Project-Yantra")
    repo = commit_target.get("repo") or os.getenv("GITHUB_DEFAULT_REPO", "command")
    branch = commit_target.get("branch") or os.getenv("GITHUB_DEFAULT_BRANCH", "main")
    repo_path = commit_target.get("path") or f"artifacts/{file_path.name}"
    message = commit_target.get("message") or f"chore(worker): add {file_path.name}"

    api_url = f"https://api.github.com/repos/{owner}/{repo}/contents/{repo_path}"
    headers = {
        "Accept": "application/vnd.github+json",
        "Authorization": f"Bearer {token}",
        "X-GitHub-Api-Version": "2022-11-28",
    }

    sha = None
    existing = requests.get(f"{api_url}?ref={branch}", headers=headers, timeout=30)
    if existing.status_code == 200:
        sha = existing.json().get("sha")

    encoded = base64.b64encode(file_path.read_bytes()).decode("ascii")
    payload = {
        "message": message,
        "content": encoded,
        "branch": branch,
    }
    if sha:
        payload["sha"] = sha

    put_res = requests.put(api_url, headers=headers, json=payload, timeout=60)
    put_res.raise_for_status()
    data = put_res.json()
    return {
        "repoPath": repo_path,
        "commitSha": data.get("commit", {}).get("sha"),
        "commitUrl": data.get("commit", {}).get("html_url"),
    }


def main() -> int:
    job_id = os.getenv("YANTRA_JOB_ID", "").strip()
    if not job_id:
        print("ERROR: YANTRA_JOB_ID environment variable is required.", file=sys.stderr)
        return 1

    db = firestore.Client()
    doc_ref = db.collection(WORKER_JOBS_COL).document(job_id)
    snap = doc_ref.get()
    if not snap.exists:
        print(f"ERROR: Worker job {job_id} not found in Firestore.", file=sys.stderr)
        return 1

    job = snap.to_dict() or {}
    script = job.get("script", "")
    inputs = job.get("inputs", {})
    commit_target = job.get("commitTarget")

    doc_ref.update({"status": "running", "updatedAt": utc_now()})

    with tempfile.TemporaryDirectory(prefix="yantra_worker_") as tmp_dir:
        work_dir = Path(tmp_dir)
        out_dir = work_dir / "outputs"
        out_dir.mkdir(parents=True, exist_ok=True)

        script_file = work_dir / "task.py"
        inputs_file = work_dir / "inputs.json"
        script_file.write_text(script, encoding="utf-8")
        inputs_file.write_text(json.dumps(inputs, indent=2), encoding="utf-8")

        env = os.environ.copy()
        env["YANTRA_INPUTS_PATH"] = str(inputs_file)
        env["YANTRA_OUTPUT_DIR"] = str(out_dir)

        proc = subprocess.run(
            [sys.executable, str(script_file)],
            cwd=str(work_dir),
            env=env,
            capture_output=True,
            text=True,
        )

        artifacts = []
        github_token = os.getenv("GITHUB_TOKEN", "").strip()

        for file_path in sorted(out_dir.rglob("*")):
            if not file_path.is_file():
                continue
            rel_name = str(file_path.relative_to(out_dir))
            size_bytes = file_path.stat().st_size
            entry = {
                "name": rel_name,
                "sizeBytes": size_bytes,
            }
            if commit_target and github_token:
                try:
                    target = dict(commit_target)
                    if not target.get("path"):
                        target["path"] = f"artifacts/{job_id}/{rel_name}"
                    entry["github"] = commit_artifact_to_github(file_path, target, github_token)
                except Exception as exc:
                    entry["githubError"] = str(exc)
            elif size_bytes <= MAX_INLINE_ARTIFACT_BYTES:
                entry["base64"] = base64.b64encode(file_path.read_bytes()).decode("ascii")

            artifacts.append(entry)

        final_status = "completed" if proc.returncode == 0 else "failed"
        doc_ref.update(
            {
                "status": final_status,
                "exitCode": proc.returncode,
                "stdout": (proc.stdout or "")[-50000:],
                "stderr": (proc.stderr or "")[-50000:],
                "artifacts": artifacts,
                "updatedAt": utc_now(),
            }
        )

        print(f"Job {job_id} finished with status={final_status} exit={proc.returncode} artifacts={len(artifacts)}")
        return proc.returncode


if __name__ == "__main__":
    sys.exit(main())
