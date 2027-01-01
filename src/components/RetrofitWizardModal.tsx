import React, { useEffect, useState } from 'react';
import { Project } from '../types/command';
import { AccessibleRepo, listAccessibleRepos, runRetrofitScan } from '../lib/githubBridge';
import { X, Wrench, CheckCircle2, Loader2 } from 'lucide-react';

interface RetrofitWizardModalProps {
  onClose: () => void;
  onCompleteRetrofit: (newProject: Project) => void;
}

export const RetrofitWizardModal: React.FC<RetrofitWizardModalProps> = ({
  onClose,
  onCompleteRetrofit,
}) => {
  const [name, setName] = useState('');
  const [repoChoice, setRepoChoice] = useState('');
  const [customRepo, setCustomRepo] = useState('');
  const [repos, setRepos] = useState<AccessibleRepo[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [zdrRequired, setZdrRequired] = useState(false);

  const [scanning, setScanning] = useState(false);
  const [scanSummary, setScanSummary] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  useEffect(() => {
    setLoadingRepos(true);
    listAccessibleRepos()
      .then((res) => {
        const list = res.repos || [];
        setRepos(list);
        if (list.length > 0) {
          setRepoChoice(list[0].fullName);
          if (!name) setName(list[0].name);
        } else {
          setRepoChoice('CUSTOM');
        }
      })
      .catch(() => {
        setRepos([]);
        setRepoChoice('CUSTOM');
      })
      .finally(() => setLoadingRepos(false));
  }, []);

  const resolvedRepo = repoChoice === 'CUSTOM' ? customRepo.trim() : repoChoice;

  const handleRunAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !resolvedRepo.includes('/')) return;
    setScanning(true);
    setScanError(null);
    setScanSummary(null);
    const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    try {
      const res = await runRetrofitScan({
        fullName: resolvedRepo,
        projectSlug: slug,
        projectName: name.trim(),
      });
      setScanSummary(
        `Scanned ${res.fullName}: ${res.topLevelCount} top-level entries, README=${
          res.hasReadme ? 'yes' : 'no'
        }, package.json=${res.hasPackageJson ? 'yes' : 'no'}. Indexed ${
          res.chunksIndexed
        } chunk(s) into Warm Memory.`
      );
    } catch (err: unknown) {
      setScanError(err instanceof Error ? err.message : 'Retrofit scan failed');
    } finally {
      setScanning(false);
    }
  };

  const handleConfirm = () => {
    const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const newProject: Project = {
      id: `retro-${slug}-${Date.now()}`,
      slug,
      name: name.trim(),
      tagline: `Connected to ${resolvedRepo} (Warm Memory indexed)`,
      githubRepo: resolvedRepo,
      driveFolder: `/Yantra_Command/Artifacts/${slug}/`,
      retrofitStatus: 'PHASE_A_CONTROLLED',
      repoLockMode: 'SAFE_SEQUENTIAL',
      zdrRequired,
      monthlyBudgetCapUsd: 5.0,
      spentUsd: 0.0,
      summaryMd: `# ${name.trim()} — Living Project Summary\n\nConnected to **${resolvedRepo}** via Phase A Read-Only Retrofit Scan. Codebase structure and README indexed into Warm Memory.`,
      library: [],
      memory: {
        VISION: `${name.trim()} onboarded into Yantra Command via non-breaking Phase A Retrofit.`,
        DECISIONS: `- Connected repo: ${resolvedRepo}.\n- Initial codebase scan indexed into Firestore Warm Memory.`,
        AGENTS_MD: 'Use agent/* branches and thin adapters; preserve existing user keys and data.',
        BRAND_RULES: zdrRequired
          ? 'B2B airlocked identity (strict separation from personal Sutra branding).'
          : 'Retain existing brand identity until explicitly updated via House-Style Pack.',
        CHANGELOG: `- ${new Date().toISOString().slice(0, 10)}: Connected ${resolvedRepo} and indexed into Warm Memory.`,
      },
      pendingPromotions: [],
      retrofitBacklog: [],
      register: [],
      activeJobSheet: {
        title: `${name.trim()} — First Connected Task`,
        instructions: '',
        acceptanceCriteria: '',
        assignedRegisterIds: [],
        attachedTiles: [
          { tileId: 'yantra-memory', commentOverride: '' },
        ],
        urgency: 'ASYNC_ZERO_COST',
        routeOverride: null,
        agentOverride: null,
        modelOverride: null,
        bundleRetrofitTicketId: null,
      },
    };
    onCompleteRetrofit(newProject);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-masi/55 p-3 backdrop-blur-sm sm:p-5">
      <div className="w-full max-w-lg overflow-hidden rounded-lg border border-rudraksha/30 bg-shweta shadow-2xl">
        <div className="flex items-center justify-between border-b border-rudraksha/20 bg-vibhuti px-4 py-3">
          <div className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-sage" />
            <div>
              <h2 className="font-serif text-lg font-semibold text-masi">
                Connect Existing GitHub Repo
              </h2>
              <p className="font-telemetry text-[10px] uppercase tracking-wider text-rudraksha">
                Phase A Read-Only Scan • Auto-Indexes into Warm Memory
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

        <form onSubmit={handleRunAudit} className="space-y-3.5 p-4">
          <div>
            <label className="mb-1 flex items-center justify-between font-telemetry text-[10px] font-bold uppercase text-rudraksha">
              <span>Select GitHub Repository *</span>
              {loadingRepos && <Loader2 className="h-3 w-3 animate-spin text-sage" />}
            </label>
            <select
              value={repoChoice}
              onChange={(e) => {
                const val = e.target.value;
                setRepoChoice(val);
                const found = repos.find((r) => r.fullName === val);
                if (found) setName(found.name);
              }}
              className="w-full rounded border border-rudraksha/25 bg-shweta px-3 py-2 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
            >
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
                placeholder="e.g. Project-Vayga/Mandala"
                className="mt-2 w-full rounded border border-rudraksha/25 bg-shweta px-3 py-2 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
              />
            )}
          </div>

          <div>
            <label className="mb-1 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
              Display Name *
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="e.g. Mandala"
              className="w-full rounded border border-rudraksha/25 bg-shweta px-3 py-2 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 font-telemetry text-xs text-masi">
            <input
              type="checkbox"
              checked={zdrRequired}
              onChange={(e) => setZdrRequired(e.target.checked)}
              className="accent-agni"
            />
            B2B ZDR Mode (Zero Data Retention)
          </label>

          {scanError && (
            <div className="rounded border border-agni/30 bg-agni/10 px-3 py-2 font-telemetry text-xs text-agni">
              {scanError}
            </div>
          )}

          {scanSummary && (
            <div className="flex items-start gap-2 rounded border border-sage/40 bg-sage/10 px-3 py-2 font-telemetry text-xs text-sage">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{scanSummary}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-rudraksha/25 px-3 py-1.5 font-telemetry text-xs text-rudraksha hover:text-masi"
            >
              Cancel
            </button>
            {!scanSummary ? (
              <button
                type="submit"
                disabled={scanning || !name.trim() || !resolvedRepo.includes('/')}
                className="inline-flex items-center gap-1.5 rounded bg-sage px-4 py-1.5 font-telemetry text-xs font-bold uppercase text-shweta hover:opacity-90 disabled:opacity-50"
              >
                {scanning && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Scan &amp; Index Repo
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConfirm}
                className="rounded bg-agni px-4 py-1.5 font-telemetry text-xs font-bold uppercase text-shweta hover:opacity-90"
              >
                Add to Dashboard
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
