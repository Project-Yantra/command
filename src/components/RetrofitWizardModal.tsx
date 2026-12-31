import React, { useState } from 'react';
import { Project } from '../types/command';
import { X, Wrench, CheckCircle2 } from 'lucide-react';

interface RetrofitWizardModalProps {
  onClose: () => void;
  onCompleteRetrofit: (newProject: Project) => void;
}

export const RetrofitWizardModal: React.FC<RetrofitWizardModalProps> = ({
  onClose,
  onCompleteRetrofit,
}) => {
  const [name, setName] = useState('');
  const [githubRepo, setGithubRepo] = useState('');
  const [driveFolder, setDriveFolder] = useState('');
  const [zdrRequired, setZdrRequired] = useState(false);
  const [audited, setAudited] = useState(false);

  const handleRunAudit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !githubRepo.trim()) return;
    setAudited(true);
  };

  const handleConfirm = () => {
    const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const newProject: Project = {
      id: `retro-${slug}-${Date.now()}`,
      slug,
      name: name.trim(),
      tagline: 'Retrofitted via Phase A Read-Only Setu Audit (Zero Code Edits)',
      githubRepo: githubRepo.trim(),
      driveFolder: driveFolder.trim() || `/Yantra_Command/Artifacts/${slug}/`,
      retrofitStatus: 'PHASE_A_CONTROLLED',
      repoLockMode: 'SAFE_SEQUENTIAL',
      zdrRequired,
      monthlyBudgetCapUsd: 5.0,
      spentUsd: 0.0,
      summaryMd: `# ${name.trim()} — Living Project Summary\n\nOnboarded via Phase A Read-Only Setu Audit. Zero source edits made; 3 Anvaya seams queued for Phase B.`,
      library: [],
      memory: {
        VISION: `${name.trim()} onboarded into Yantra Command via non-breaking Phase A Retrofit.`,
        DECISIONS: '- Phase A read-only audit complete; live app untouched.\n- Queue Anvaya adapter swaps for next planned feature branch.',
        AGENTS_MD: 'Use agent/* branches and Strangler-Fig thin adapters; preserve existing user keys and data.',
        BRAND_RULES: 'Retain existing brand identity until explicitly updated via House-Style Pack.',
        CHANGELOG: `- ${new Date().toISOString().slice(0, 10)}: Phase A Setu Audit completed; 3 Anvaya seams queued.`,
      },
      pendingPromotions: [],
      retrofitBacklog: [
        {
          id: `rt-${slug}-auth`,
          seam: 'anvaya.auth',
          legacyFile: 'src/auth/session.ts',
          description: 'Wrap legacy OAuth login behind canonical anvaya.auth primitive.',
          bundleOnNextBuild: true,
          status: 'QUEUED',
        },
        {
          id: `rt-${slug}-vault`,
          seam: 'anvaya.vault',
          legacyFile: 'src/utils/localKeys.ts',
          description: 'Migrate raw localStorage API keys to encrypted anvaya.vault.',
          bundleOnNextBuild: false,
          status: 'QUEUED',
        },
        {
          id: `rt-${slug}-storage`,
          seam: 'anvaya.storage',
          legacyFile: 'src/services/driveSync.ts',
          description: 'Delegate custom Drive sync to anvaya.storage with staleness check.',
          bundleOnNextBuild: false,
          status: 'QUEUED',
        },
      ],
      register: [],
      activeJobSheet: {
        title: `${name.trim()} — Initial Feature / Retrofit Task`,
        instructions: '',
        acceptanceCriteria: '',
        assignedRegisterIds: [],
        attachedTiles: [{ tileId: 'setu-bridge', commentOverride: '' }],
        urgency: 'ASYNC_ZERO_COST',
        routeOverride: null,
        agentOverride: null,
        modelOverride: null,
        bundleRetrofitTicketId: `rt-${slug}-auth`,
      },
    };
    onCompleteRetrofit(newProject);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-masi/50 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-lg rounded-lg border border-rudraksha/30 bg-shweta p-6 shadow-xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded p-1 text-rudraksha hover:bg-vibhuti"
        >
          <X className="h-5 w-5" />
        </button>

        <p className="font-telemetry text-[10px] uppercase tracking-widest text-agni">
          TWO-PHASE NON-BREAKING ONBOARDING
        </p>
        <h2 className="mt-1 font-serif text-2xl font-semibold text-masi">
          Retrofit Existing Repo into Command
        </h2>
        <p className="mt-1 text-sm text-masi/80">
          Phase A performs a read-only Setu audit with zero source edits, drafts your &lt;4k Memory Vault, and queues Anvaya adapter swaps for Phase B.
        </p>

        {!audited ? (
          <form onSubmit={handleRunAudit} className="mt-4 space-y-3">
            <div>
              <label className="block font-telemetry text-[10px] uppercase text-rudraksha">
                Project Name
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Shvaas Wellness"
                className="mt-1 w-full rounded border border-rudraksha/30 bg-vibhuti/50 px-3 py-2 text-sm text-masi focus:border-sage focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-telemetry text-[10px] uppercase text-rudraksha">
                Existing GitHub Repository URL or Org/Repo
              </label>
              <input
                required
                value={githubRepo}
                onChange={(e) => setGithubRepo(e.target.value)}
                placeholder="e.g., Project-Sutra/shvaas"
                className="mt-1 w-full rounded border border-rudraksha/30 bg-vibhuti/50 px-3 py-2 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-telemetry text-[10px] uppercase text-rudraksha">
                Google Drive Deliverables Folder (Optional)
              </label>
              <input
                value={driveFolder}
                onChange={(e) => setDriveFolder(e.target.value)}
                placeholder="/Yantra_Command/Artifacts/shvaas/"
                className="mt-1 w-full rounded border border-rudraksha/30 bg-vibhuti/50 px-3 py-2 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-masi">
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
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded bg-agni px-4 py-2 font-telemetry text-xs font-bold uppercase text-shweta hover:opacity-90"
            >
              <Wrench className="h-4 w-4" />
              Run Phase A Read-Only Setu Audit
            </button>
          </form>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="rounded border border-sage/35 bg-sage/10 p-3 text-sm">
              <div className="flex items-center gap-2 font-telemetry text-xs font-bold text-sage">
                <CheckCircle2 className="h-4 w-4" />
                Setu Read-Only Audit Complete (0 files modified)
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-masi/85">
                <li>Drafted SUMMARY.md + &lt;4k Living Memory Vault</li>
                <li>Detected 3 legacy seams queued for Phase B: <code className="font-telemetry">anvaya.auth</code>, <code className="font-telemetry">anvaya.vault</code>, <code className="font-telemetry">anvaya.storage</code></li>
              </ul>
            </div>
            <button
              onClick={handleConfirm}
              className="w-full rounded bg-sage px-4 py-2 font-telemetry text-xs font-bold uppercase text-shweta hover:opacity-90"
            >
              Approve &amp; Add Project to Command Dashboard
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
