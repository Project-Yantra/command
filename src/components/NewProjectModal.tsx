import React, { useEffect, useState } from 'react';
import { Project } from '../types/command';
import { AccessibleRepo, listAccessibleRepos, runRetrofitScan } from '../lib/githubBridge';
import { X, FolderPlus, Loader2 } from 'lucide-react';

interface NewProjectModalProps {
  onClose: () => void;
  onCreateProject: (project: Project) => void;
}

export const NewProjectModal: React.FC<NewProjectModalProps> = ({
  onClose,
  onCreateProject,
}) => {
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [repoChoice, setRepoChoice] = useState<string>('NONE');
  const [customRepo, setCustomRepo] = useState('');
  const [readReposInput, setReadReposInput] = useState('');
  const [repos, setRepos] = useState<AccessibleRepo[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [zdrRequired, setZdrRequired] = useState(false);
  const [budgetCap, setBudgetCap] = useState('5');

  useEffect(() => {
    setLoadingRepos(true);
    listAccessibleRepos()
      .then((res) => setRepos(res.repos || []))
      .catch(() => setRepos([]))
      .finally(() => setLoadingRepos(false));
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const parsedReadRepos = readReposInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const resolvedRepo =
      repoChoice === 'NONE'
        ? 'No GitHub (Drive / Artifacts)'
        : repoChoice === 'CUSTOM'
        ? customRepo.trim() || 'No GitHub (Drive / Artifacts)'
        : repoChoice;

    const project: Project = {
      id: `proj-${slug}-${Date.now()}`,
      slug,
      name: name.trim(),
      tagline: tagline.trim() || 'Native Yantra Command Project',
      githubRepo: resolvedRepo,
      readRepos: parsedReadRepos,
      driveFolder: `/Yantra_Command/Artifacts/${slug}/`,
      retrofitStatus: 'NATIVE',
      repoLockMode: 'SAFE_SEQUENTIAL',
      zdrRequired,
      monthlyBudgetCapUsd: Math.max(1, Number(budgetCap) || 5),
      spentUsd: 0.0,
      summaryMd: `# ${name.trim()} — Living Project Summary\n\n- **Core Mission:** ${
        tagline.trim() || 'Defined in Yantra Command.'
      }\n- **Source:** ${resolvedRepo}\n- **Governance:** Native Yantra OS project (${
        zdrRequired ? 'B2B ZDR Enforced' : 'Personal Sutra'
      }).`,
      library: [],
      memory: {
        VISION: tagline.trim() || `${name.trim()} built natively on Yantra OS.`,
        DECISIONS: zdrRequired
          ? '- Enforce OpenRouter ZDR (provider.zdr: true) on all API fallbacks.\n- Default to Safe Sequential repo lock.'
          : '- Stay in chat mode; let Command manage Warm Memory and Python Worker.',
        AGENTS_MD: `Keep state Firestore-first, Warm Memory auto-indexed, and zero-CLI deployable.${parsedReadRepos.length > 0 ? `\n- Read-Only GitHub Repos: ${parsedReadRepos.join(', ')}` : ''}\n- Google Drive: Sutra_Workspace (Read/Write) + Working Files (Read-Only).`,
        BRAND_RULES: zdrRequired
          ? 'B2B airlocked identity (strict separation from personal Sutra branding).'
          : 'Sutra Dhyan Two-Voice (EB Garamond + Space Mono) and Five Mineral Pigments.',
        CHANGELOG: `- ${new Date().toISOString().slice(0, 10)}: Created project in Yantra Command v2.7.`,
      },
      pendingPromotions: [],
      retrofitBacklog: [],
      register: [],
      activeJobSheet: {
        title: `${name.trim()} — Initial Architecture & Scaffold`,
        instructions: '',
        acceptanceCriteria: '',
        assignedRegisterIds: [],
        attachedTiles: [
          { tileId: 'yantra-memory', commentOverride: '' },
          { tileId: 'yantra-ui', commentOverride: '' },
        ],
        urgency: 'ASYNC_ZERO_COST',
        routeOverride: null,
        agentOverride: null,
        modelOverride: null,
        bundleRetrofitTicketId: null,
      },
    };

    if (resolvedRepo.includes('/')) {
      runRetrofitScan({
        fullName: resolvedRepo,
        projectSlug: slug,
        projectName: name.trim(),
      }).catch(() => {
        // best-effort background scan
      });
    }

    onCreateProject(project);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-masi/55 p-3 backdrop-blur-sm sm:p-5">
      <div className="w-full max-w-lg overflow-hidden rounded-lg border border-rudraksha/30 bg-shweta shadow-2xl">
        <div className="flex items-center justify-between border-b border-rudraksha/20 bg-vibhuti px-4 py-3">
          <div className="flex items-center gap-2">
            <FolderPlus className="h-5 w-5 text-agni" />
            <div>
              <h2 className="font-serif text-lg font-semibold text-masi">New Project</h2>
              <p className="font-telemetry text-[10px] uppercase tracking-wider text-rudraksha">
                Chat-Driven Workspace • Optional GitHub Link
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-rudraksha hover:bg-rudraksha/10 hover:text-masi"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 p-4">
          <div>
            <label className="mb-1 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
              Project Name *
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="e.g. Sutra Intranet"
              className="w-full rounded border border-rudraksha/25 bg-shweta px-3 py-2 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
              Short Goal / Tagline
            </label>
            <input
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="e.g. Private Drive-hosted Sutra HTML CMS"
              className="w-full rounded border border-rudraksha/25 bg-shweta px-3 py-2 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center justify-between font-telemetry text-[10px] font-bold uppercase text-rudraksha">
              <span>GitHub Repository (Optional)</span>
              {loadingRepos && <Loader2 className="h-3 w-3 animate-spin text-sage" />}
            </label>
            <select
              value={repoChoice}
              onChange={(e) => setRepoChoice(e.target.value)}
              className="w-full rounded border border-rudraksha/25 bg-shweta px-3 py-2 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
            >
              <option value="NONE">No GitHub Repo (Drive / Artifacts Only)</option>
              {repos.map((r) => (
                <option key={r.fullName} value={r.fullName}>
                  {r.fullName} {r.private ? '(private)' : '(public)'}
                </option>
              ))}
              <option value="CUSTOM">Custom owner/repo...</option>
            </select>
            {repoChoice === 'CUSTOM' && (
              <input
                value={customRepo}
                onChange={(e) => setCustomRepo(e.target.value)}
                placeholder="e.g. Project-Sutra/my-repo"
                className="mt-2 w-full rounded border border-rudraksha/25 bg-shweta px-3 py-2 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
              />
            )}
          </div>

          <div>
            <label className="mb-1 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
              Additional Read-Only GitHub Repos (Optional — Hybrid / Intranet)
            </label>
            <input
              value={readReposInput}
              onChange={(e) => setReadReposInput(e.target.value)}
              placeholder="e.g. Project-Yantra/command, Project-Yantra/yantra-sdk, Project-Vayga/*"
              className="w-full rounded border border-rudraksha/25 bg-shweta px-3 py-2 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
            />
            <p className="mt-1 font-telemetry text-[10px] text-sage">
              Google Drive active automatically: Sutra_Workspace (Read/Write) + Working Files (Read-Only).
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                Monthly Budget Cap ($)
              </label>
              <input
                type="number"
                min="1"
                value={budgetCap}
                onChange={(e) => setBudgetCap(e.target.value)}
                className="w-full rounded border border-rudraksha/25 bg-shweta px-3 py-2 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
              />
            </div>
            <label className="mt-5 flex cursor-pointer items-center gap-2 font-telemetry text-xs text-masi">
              <input
                type="checkbox"
                checked={zdrRequired}
                onChange={(e) => setZdrRequired(e.target.checked)}
                className="accent-agni"
              />
              B2B ZDR Mode
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-rudraksha/25 px-3 py-1.5 font-telemetry text-xs text-rudraksha hover:text-masi"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="rounded bg-agni px-4 py-1.5 font-telemetry text-xs font-bold uppercase text-shweta hover:opacity-90 disabled:opacity-50"
            >
              Create Project
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
