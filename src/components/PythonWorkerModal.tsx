import React, { useEffect, useState } from 'react';
import {
  dispatchPythonWorkerJob,
  getPythonWorkerJob,
  listPythonWorkerJobs,
  WorkerJobDetail,
  WorkerJobSummary,
} from '../lib/workerBridge';
import {
  Cpu,
  Download,
  ExternalLink,
  Loader2,
  Play,
  RefreshCw,
  X,
} from 'lucide-react';

interface PythonWorkerModalProps {
  onClose: () => void;
}

const SAMPLE_SCRIPT = `import os, json
from pathlib import Path

out_dir = Path(os.environ["YANTRA_OUTPUT_DIR"])
report = out_dir / "worker_check.txt"
report.write_text("Yantra Python Worker 3B executed cleanly!\n", encoding="utf-8")
print("Wrote:", report.name)
`;

export const PythonWorkerModal: React.FC<PythonWorkerModalProps> = ({ onClose }) => {
  const [title, setTitle] = useState('Python Worker Check');
  const [project, setProject] = useState('command');
  const [script, setScript] = useState(SAMPLE_SCRIPT);
  const [dispatching, setDispatching] = useState(false);

  const [jobs, setJobs] = useState<WorkerJobSummary[]>([]);
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [selectedJob, setSelectedJob] = useState<WorkerJobDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadJobs = async () => {
    setLoadingJobs(true);
    setError(null);
    try {
      const res = await listPythonWorkerJobs();
      setJobs(res.jobs);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to list worker jobs');
    } finally {
      setLoadingJobs(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, []);

  const handleSelectJob = async (jobId: string) => {
    setLoadingDetail(true);
    setError(null);
    try {
      const res = await getPythonWorkerJob(jobId);
      setSelectedJob(res.job);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load job detail');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!script.trim()) return;
    setDispatching(true);
    setError(null);
    try {
      const res = await dispatchPythonWorkerJob({
        title: title.trim() || 'Python Worker Job',
        project: project.trim() || 'general',
        script,
      });
      await loadJobs();
      await handleSelectJob(res.jobId);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to dispatch job');
    } finally {
      setDispatching(false);
    }
  };

  const downloadBase64Artifact = (name: string, base64: string) => {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blob = new Blob([bytes]);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusBadgeClass = (status: WorkerJobSummary['status']) => {
    switch (status) {
      case 'completed':
        return 'border-sage/40 bg-sage/15 text-sage';
      case 'failed':
        return 'border-agni/40 bg-agni/15 text-agni';
      case 'running':
        return 'border-gold/50 bg-gold/20 text-masi';
      default:
        return 'border-rudraksha/30 bg-vibhuti text-rudraksha';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-masi/55 p-3 backdrop-blur-sm sm:p-5">
      <div className="flex h-[88vh] w-full max-w-6xl flex-col overflow-hidden rounded-lg border border-rudraksha/30 bg-shweta shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-rudraksha/20 bg-vibhuti px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-5 w-5 text-agni" />
            <div>
              <h2 className="font-serif text-lg font-semibold text-masi">
                Cloud Run Python Worker
              </h2>
              <p className="font-telemetry text-[10px] uppercase tracking-wider text-rudraksha">
                yantra-python-worker • 2 GiB RAM • 3600s Timeout • DOCX / PDF / Data
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadJobs}
              disabled={loadingJobs}
              className="inline-flex items-center gap-1 rounded border border-sage/40 bg-sage/10 px-2.5 py-1 font-telemetry text-[11px] font-bold text-sage hover:bg-sage hover:text-shweta"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingJobs ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              onClick={onClose}
              className="rounded p-1 text-rudraksha hover:bg-rudraksha/10 hover:text-masi"
              title="Close Python Worker"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {error && (
          <div className="border-b border-agni/30 bg-agni/10 px-4 py-2 font-telemetry text-xs text-agni">
            {error}
          </div>
        )}

        {/* Main Grid */}
        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-12">
          {/* Left: Dispatch Form */}
          <form
            onSubmit={handleDispatch}
            className="flex min-h-0 flex-col border-b border-rudraksha/20 bg-shweta p-4 md:col-span-6 md:border-b-0 md:border-r"
          >
            <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                  Job Title
                </label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                  Project
                </label>
                <input
                  value={project}
                  onChange={(e) => setProject(e.target.value)}
                  className="w-full rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
                />
              </div>
            </div>

            <label className="mb-1 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
              Python 3.12 Script (write outputs to os.environ[&quot;YANTRA_OUTPUT_DIR&quot;])
            </label>
            <textarea
              value={script}
              onChange={(e) => setScript(e.target.value)}
              spellCheck={false}
              className="min-h-[180px] flex-1 resize-none rounded border border-rudraksha/25 bg-vibhuti/35 p-3 font-mono text-xs leading-relaxed text-masi focus:border-sage focus:outline-none"
            />

            <div className="mt-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setScript(SAMPLE_SCRIPT)}
                className="font-telemetry text-[11px] text-rudraksha underline hover:text-masi"
              >
                Reset Sample Script
              </button>
              <button
                type="submit"
                disabled={dispatching || !script.trim()}
                className="inline-flex items-center gap-1.5 rounded bg-agni px-4 py-2 font-telemetry text-xs font-bold uppercase text-shweta shadow-sm hover:opacity-90 disabled:opacity-50"
              >
                {dispatching ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                Run on Cloud Run Job
              </button>
            </div>
          </form>

          {/* Right: Job History & Output Inspector */}
          <div className="flex min-h-0 flex-col bg-vibhuti/30 md:col-span-6">
            <div className="max-h-56 overflow-y-auto border-b border-rudraksha/20 p-3">
              <div className="mb-2 font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                Recent Jobs ({jobs.length})
              </div>
              {jobs.length === 0 ? (
                <div className="py-6 text-center font-telemetry text-xs text-rudraksha">
                  No Python worker jobs dispatched yet.
                </div>
              ) : (
                <ul className="space-y-1.5">
                  {jobs.map((job) => {
                    const active = selectedJob?.jobId === job.jobId;
                    return (
                      <li key={job.jobId}>
                        <button
                          onClick={() => handleSelectJob(job.jobId)}
                          className={`flex w-full items-center justify-between gap-2 rounded border px-2.5 py-2 text-left transition ${
                            active
                              ? 'border-agni bg-shweta shadow-sm'
                              : 'border-rudraksha/15 bg-shweta/70 hover:border-sage'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate font-telemetry text-xs font-bold text-masi">
                              {job.title}
                            </div>
                            <div className="font-telemetry text-[10px] text-rudraksha">
                              {job.jobId} • {job.project} • {job.artifactCount} artifact(s)
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded border px-1.5 py-0.5 font-telemetry text-[10px] font-bold uppercase ${statusBadgeClass(
                              job.status
                            )}`}
                          >
                            {job.status}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {loadingDetail ? (
                <div className="flex items-center justify-center gap-2 py-10 font-telemetry text-xs text-rudraksha">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading job logs...
                </div>
              ) : !selectedJob ? (
                <div className="py-10 text-center font-telemetry text-xs text-rudraksha">
                  Select a job above to inspect stdout, stderr, and output artifacts.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-serif text-base font-semibold text-masi">
                        {selectedJob.title}
                      </div>
                      <div className="font-telemetry text-[10px] text-rudraksha">
                        {selectedJob.jobId} • exitCode: {selectedJob.exitCode ?? 'pending'}
                      </div>
                    </div>
                    <button
                      onClick={() => handleSelectJob(selectedJob.jobId)}
                      className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2 py-1 font-telemetry text-[10px] font-bold text-masi hover:border-sage"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Poll
                    </button>
                  </div>

                  {selectedJob.artifacts.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                        Artifacts ({selectedJob.artifacts.length})
                      </div>
                      {selectedJob.artifacts.map((art) => (
                        <div
                          key={art.name}
                          className="flex items-center justify-between rounded border border-sage/30 bg-shweta px-2.5 py-1.5 font-telemetry text-xs"
                        >
                          <span className="truncate text-masi">
                            {art.name} ({art.sizeBytes} B)
                          </span>
                          <div className="flex items-center gap-2">
                            {art.base64 && (
                              <button
                                onClick={() => downloadBase64Artifact(art.name, art.base64!)}
                                className="inline-flex items-center gap-1 font-bold text-sage underline"
                              >
                                <Download className="h-3 w-3" />
                                Download
                              </button>
                            )}
                            {art.github?.commitUrl && (
                              <a
                                href={art.github.commitUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-bold text-agni underline"
                              >
                                GitHub
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div>
                    <div className="mb-1 font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                      STDOUT
                    </div>
                    <pre className="max-h-40 overflow-auto rounded border border-rudraksha/20 bg-shweta p-2.5 font-mono text-[11px] text-masi">
                      {selectedJob.stdout || '(empty)'}
                    </pre>
                  </div>

                  {selectedJob.stderr && (
                    <div>
                      <div className="mb-1 font-telemetry text-[10px] font-bold uppercase text-agni">
                        STDERR
                      </div>
                      <pre className="max-h-32 overflow-auto rounded border border-agni/30 bg-agni/5 p-2.5 font-mono text-[11px] text-agni">
                        {selectedJob.stderr}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
