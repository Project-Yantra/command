import React, { useEffect, useMemo, useState } from 'react';
import {
  commitRepoFile,
  fetchRepoFile,
  fetchRepoTree,
  getRepoBridgeStatus,
  RepoTreeEntry,
} from '../lib/githubBridge';
import {
  CheckCircle2,
  ExternalLink,
  FileCode2,
  GitBranch,
  Loader2,
  RefreshCw,
  Save,
  Search,
  X,
} from 'lucide-react';

interface RepoExplorerModalProps {
  onClose: () => void;
}

export const RepoExplorerModal: React.FC<RepoExplorerModalProps> = ({ onClose }) => {
  const [owner, setOwner] = useState('Project-Yantra');
  const [repo, setRepo] = useState('command');
  const [branch, setBranch] = useState('main');
  const [configured, setConfigured] = useState<boolean | null>(null);

  const [files, setFiles] = useState<RepoTreeEntry[]>([]);
  const [filter, setFilter] = useState('');
  const [loadingTree, setLoadingTree] = useState(false);

  const [selectedPath, setSelectedPath] = useState<string>('');
  const [fileSha, setFileSha] = useState<string | undefined>(undefined);
  const [content, setContent] = useState<string>('');
  const [originalContent, setOriginalContent] = useState<string>('');
  const [loadingFile, setLoadingFile] = useState(false);

  const [commitMessage, setCommitMessage] = useState('');
  const [committing, setCommitting] = useState(false);
  const [commitResult, setCommitResult] = useState<{ sha: string; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isDirty = selectedPath !== '' && content !== originalContent;

  const loadTree = async (targetOwner = owner, targetRepo = repo, targetBranch = branch) => {
    setLoadingTree(true);
    setError(null);
    try {
      const res = await fetchRepoTree({
        owner: targetOwner,
        repo: targetRepo,
        branch: targetBranch,
      });
      setFiles(res.files);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load repository tree');
    } finally {
      setLoadingTree(false);
    }
  };

  useEffect(() => {
    let active = true;
    getRepoBridgeStatus()
      .then((status) => {
        if (!active) return;
        setConfigured(status.configured);
        setOwner(status.defaultOwner);
        setRepo(status.defaultRepo);
        setBranch(status.defaultBranch);
        if (status.configured) {
          loadTree(status.defaultOwner, status.defaultRepo, status.defaultBranch);
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setConfigured(false);
        setError(err instanceof Error ? err.message : 'Failed to check GitHub Bridge status');
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredFiles = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return files;
    return files.filter((f) => f.path.toLowerCase().includes(q));
  }, [files, filter]);

  const handleSelectFile = async (path: string) => {
    setLoadingFile(true);
    setError(null);
    setCommitResult(null);
    try {
      const res = await fetchRepoFile({ owner, repo, branch, path });
      setSelectedPath(res.path);
      setFileSha(res.sha);
      setContent(res.content);
      setOriginalContent(res.content);
      setCommitMessage(`chore(command): update ${res.path}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load file');
    } finally {
      setLoadingFile(false);
    }
  };

  const handleCommit = async () => {
    if (!selectedPath) return;
    setCommitting(true);
    setError(null);
    setCommitResult(null);
    try {
      const res = await commitRepoFile({
        owner,
        repo,
        branch,
        path: selectedPath,
        content,
        sha: fileSha,
        message: commitMessage.trim() || `chore(command): update ${selectedPath}`,
      });
      setFileSha(res.sha);
      setOriginalContent(content);
      setCommitResult({ sha: res.commitSha, url: res.commitUrl });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to commit file');
    } finally {
      setCommitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-masi/55 p-3 backdrop-blur-sm sm:p-5">
      <div className="flex h-[88vh] w-full max-w-6xl flex-col overflow-hidden rounded-lg border border-rudraksha/30 bg-shweta shadow-2xl">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rudraksha/20 bg-vibhuti px-4 py-3">
          <div className="flex items-center gap-2.5">
            <GitBranch className="h-5 w-5 text-sage" />
            <div>
              <h2 className="font-serif text-lg font-semibold text-masi">
                GitHub Repo Bridge
              </h2>
              <p className="font-telemetry text-[10px] uppercase tracking-wider text-rudraksha">
                Zero-CLI Live Tree • Direct Commit &amp; Cloud Build Auto-Deploy
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <input
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              className="w-28 rounded border border-rudraksha/25 bg-shweta px-2 py-1 font-telemetry text-xs text-masi"
              placeholder="owner"
              title="GitHub Owner / Org"
            />
            <span className="font-telemetry text-xs text-rudraksha">/</span>
            <input
              value={repo}
              onChange={(e) => setRepo(e.target.value)}
              className="w-28 rounded border border-rudraksha/25 bg-shweta px-2 py-1 font-telemetry text-xs text-masi"
              placeholder="repo"
              title="Repository Name"
            />
            <span className="font-telemetry text-xs text-rudraksha">@</span>
            <input
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="w-20 rounded border border-rudraksha/25 bg-shweta px-2 py-1 font-telemetry text-xs text-masi"
              placeholder="main"
              title="Branch"
            />
            <button
              onClick={() => loadTree(owner, repo, branch)}
              disabled={loadingTree}
              className="inline-flex items-center gap-1 rounded border border-sage/40 bg-sage/10 px-2.5 py-1 font-telemetry text-[11px] font-bold text-sage hover:bg-sage hover:text-shweta disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingTree ? 'animate-spin' : ''}`} />
              Load
            </button>
            <button
              onClick={onClose}
              className="ml-1 rounded p-1 text-rudraksha hover:bg-rudraksha/10 hover:text-masi"
              title="Close Repo Bridge"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Error / Status Banner */}
        {error && (
          <div className="border-b border-agni/30 bg-agni/10 px-4 py-2 font-telemetry text-xs text-agni">
            {error}
          </div>
        )}
        {configured === false && !error && (
          <div className="border-b border-gold/40 bg-gold/15 px-4 py-2 font-telemetry text-xs text-masi">
            GITHUB_TOKEN is not configured on Cloud Run. Add it under Cloud Run → Containers → Variables &amp; Secrets.
          </div>
        )}

        {/* Main Split Pane */}
        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-12">
          {/* Left: File Tree */}
          <div className="flex min-h-0 flex-col border-b border-rudraksha/20 bg-vibhuti/40 md:col-span-4 md:border-b-0 md:border-r">
            <div className="border-b border-rudraksha/15 p-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-rudraksha" />
                <input
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder={`Filter ${files.length} files...`}
                  className="w-full rounded border border-rudraksha/25 bg-shweta py-1.5 pl-8 pr-2.5 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-1.5">
              {loadingTree ? (
                <div className="flex items-center justify-center gap-2 py-10 font-telemetry text-xs text-rudraksha">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading repository tree...
                </div>
              ) : filteredFiles.length === 0 ? (
                <div className="py-10 text-center font-telemetry text-xs text-rudraksha">
                  No files match.
                </div>
              ) : (
                <ul className="space-y-0.5">
                  {filteredFiles.map((file) => {
                    const active = file.path === selectedPath;
                    return (
                      <li key={file.path}>
                        <button
                          onClick={() => handleSelectFile(file.path)}
                          className={`flex w-full items-center justify-between gap-2 rounded px-2.5 py-1.5 text-left font-telemetry text-[11px] transition ${
                            active
                              ? 'bg-agni font-bold text-shweta'
                              : 'text-masi hover:bg-shweta'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-1.5 truncate">
                            <FileCode2 className="h-3.5 w-3.5 shrink-0 opacity-75" />
                            <span className="truncate">{file.path}</span>
                          </span>
                          <span className="shrink-0 text-[10px] opacity-70">
                            {file.size >= 1024
                              ? `${(file.size / 1024).toFixed(1)}k`
                              : `${file.size}B`}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Right: File Editor & Direct Commit */}
          <div className="flex min-h-0 flex-col bg-shweta md:col-span-8">
            {!selectedPath ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
                <FileCode2 className="h-8 w-8 text-rudraksha/50" />
                <p className="font-serif text-base text-masi">
                  Select a file from {owner}/{repo}
                </p>
                <p className="font-telemetry text-xs text-rudraksha">
                  Inspect or edit any file and commit straight to {branch} to trigger Cloud Build.
                </p>
              </div>
            ) : loadingFile ? (
              <div className="flex flex-1 items-center justify-center gap-2 font-telemetry text-xs text-rudraksha">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading {selectedPath}...
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rudraksha/15 bg-vibhuti/30 px-4 py-2">
                  <div className="flex items-center gap-2">
                    <span className="font-telemetry text-xs font-bold text-masi">
                      {selectedPath}
                    </span>
                    {isDirty && (
                      <span className="rounded bg-agni/15 px-1.5 py-0.5 font-telemetry text-[10px] font-bold text-agni">
                        MODIFIED
                      </span>
                    )}
                  </div>
                  {fileSha && (
                    <span className="font-telemetry text-[10px] text-rudraksha">
                      SHA {fileSha.slice(0, 7)}
                    </span>
                  )}
                </div>

                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  spellCheck={false}
                  className="min-h-0 flex-1 resize-none bg-shweta p-4 font-mono text-xs leading-relaxed text-masi focus:outline-none"
                />

                {/* Commit Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rudraksha/20 bg-vibhuti/50 px-4 py-2.5">
                  <input
                    value={commitMessage}
                    onChange={(e) => setCommitMessage(e.target.value)}
                    placeholder="Commit message..."
                    className="min-w-[220px] flex-1 rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
                  />

                  <div className="flex items-center gap-2">
                    {commitResult && (
                      <a
                        href={commitResult.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-telemetry text-[11px] font-bold text-sage underline"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Committed ({commitResult.sha.slice(0, 7)})
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}

                    <button
                      onClick={handleCommit}
                      disabled={committing || !isDirty}
                      className="inline-flex items-center gap-1.5 rounded bg-agni px-3.5 py-1.5 font-telemetry text-xs font-bold uppercase text-shweta shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {committing ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      Commit &amp; Deploy
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
