import React, { useState } from 'react';
import { Project } from '../types/command';
import { X, FolderPlus } from 'lucide-react';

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
  const [githubRepo, setGithubRepo] = useState('');
  const [zdrRequired, setZdrRequired] = useState(false);
  const [budgetCap, setBudgetCap] = useState('5');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const repo = githubRepo.trim() || `Project-Sutra/${slug}`;
    const today = new Date().toISOString().slice(0, 10);

    const project: Project = {
      id: `proj-${slug}-${Date.now()}`,
      slug,
      name: name.trim(),
      tagline: tagline.trim() || 'Native Yantra Command Project',
      githubRepo: repo,
      driveFolder: `/Yantra_Command/Artifacts/${slug}/`,
      retrofitStatus: 'NATIVE',
      repoLockMode: 'SAFE_SEQUENTIAL',
      zdrRequired,
      monthlyBudgetCapUsd: Math.max(1, Number(budgetCap) || 5),
      spentUsd: 0.0,
      summaryMd: `# ${name.trim()} — Living Project Summary\n\n- **Core Mission:** ${
        tagline.trim() || 'Defined in Yantra Command.'
      }\n- **Governance:** Native Yantra OS project (${
        zdrRequired ? 'B2B ZDR Enforced' : 'Personal Sutra'
      }), Safe Sequential repo lock.`,
      library: [],
      memory: {
        VISION: tagline.trim() || `${name.trim()} built natively on Yantra OS.`,
        DECISIONS: zdrRequired
          ? '- Enforce OpenRouter ZDR (provider.zdr: true) on all API fallbacks.\n- Default to Safe Sequential repo lock.'
          : '- Native Yantra OS project from Day 1.\n- Default to Ultra Queue ($0 API) for multi-file builds.',
        AGENTS_MD: 'Use agent/* branches; keep state IndexedDB-first and zero-CLI deployable.',
        BRAND_RULES: zdrRequired
          ? 'B2B airlocked identity (strict separation from personal Sutra branding).'
          : 'Sutra Dhyan Two-Voice (EB Garamond + Space Mono) and Five Mineral Pigments.',
        CHANGELOG: `- ${today}: Created native project in Yantra Command v1.6.`,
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

    onCreateProject(project);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-masi/50 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-lg rounded-lg border border-rudraksha/30 bg-shweta p-6 shadow-xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded p-1 text-rudraksha hover:bg-vibhuti"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>

        <p className="font-telemetry text-[10px] uppercase tracking-widest text-sage">
          NATIVE YANTRA OS WORKSPACE
        </p>
        <h2 className="mt-1 font-serif text-2xl font-semibold text-masi">
          Create New Project
        </h2>
        <p className="mt-1 text-sm text-masi/80">
          Spin up a brand-new project with a living SUMMARY.md, &lt;4k Memory Vault, traceable Register, and Job Sheet.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="block font-telemetry text-[10px] uppercase text-rudraksha">
              Project Name *
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Shvaas Breath Studio"
              className="mt-1 w-full rounded border border-rudraksha/30 bg-vibhuti/50 px-3 py-2 text-sm text-masi focus:border-sage focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-telemetry text-[10px] uppercase text-rudraksha">
              One-Line Purpose / Tagline
            </label>
            <input
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="e.g., Non-medical wellness & ambient breath intelligence"
              className="mt-1 w-full rounded border border-rudraksha/30 bg-vibhuti/50 px-3 py-2 text-sm text-masi focus:border-sage focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-telemetry text-[10px] uppercase text-rudraksha">
                GitHub Org/Repo (Optional)
              </label>
              <input
                value={githubRepo}
                onChange={(e) => setGithubRepo(e.target.value)}
                placeholder="Project-Sutra/shvaas"
                className="mt-1 w-full rounded border border-rudraksha/30 bg-vibhuti/50 px-3 py-2 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-telemetry text-[10px] uppercase text-rudraksha">
                Monthly Ops Budget Cap ($)
              </label>
              <input
                type="number"
                min="1"
                max="40"
                value={budgetCap}
                onChange={(e) => setBudgetCap(e.target.value)}
                className="mt-1 w-full rounded border border-rudraksha/30 bg-vibhuti/50 px-3 py-2 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs text-masi">
            <input
              type="checkbox"
              checked={zdrRequired}
              onChange={(e) => setZdrRequired(e.target.checked)}
              className="accent-sage"
            />
            <span>
              B2B / Confidential — enforce OpenRouter Zero Data Retention (blocks{' '}
              <code className="font-telemetry">:free</code> endpoints)
            </span>
          </label>

          <button
            type="submit"
            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded bg-sage px-4 py-2 font-telemetry text-xs font-bold uppercase text-shweta hover:opacity-90"
          >
            <FolderPlus className="h-4 w-4" />
            Create Project &amp; Open Cockpit
          </button>
        </form>
      </div>
    </div>
  );
};
