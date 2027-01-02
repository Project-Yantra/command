import React, { useEffect, useState } from 'react';
import {
  AuditLogEntry,
  FreshReviewResult,
  getGuardrailsStatus,
  GuardrailsStatus,
  listAuditLog,
  listRegisteredAgents,
  RegisteredAgent,
  runFreshReviewer,
  toggleKillSwitch,
  ToolPolicyConfig,
  updateAutoHealConfig,
  updateToolPolicy,
} from '../lib/guardrailsBridge';
import {
  AlertOctagon,
  CheckCircle2,
  FileSearch,
  Loader2,
  RefreshCw,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';

interface GuardrailsModalProps {
  onClose: () => void;
  onKillSwitchChanged: (stopped: boolean) => void;
  projectSlugs: string[];
}

type GuardrailsTab = 'POLICY' | 'REVIEWER' | 'AUDIT';

export const GuardrailsModal: React.FC<GuardrailsModalProps> = ({
  onClose,
  onKillSwitchChanged,
  projectSlugs,
}) => {
  const [tab, setTab] = useState<GuardrailsTab>('POLICY');
  const [status, setStatus] = useState<GuardrailsStatus | null>(null);
  const [agents, setAgents] = useState<RegisteredAgent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Cascading Scope Selector (Global -> Agent -> Project)
  const [scope, setScope] = useState<'global' | 'agent' | 'project'>('global');
  const [scopeKey, setScopeKey] = useState<string>('');

  // Reviewer state
  const [revTicket, setRevTicket] = useState('');
  const [revDiff, setRevDiff] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [reviewResult, setReviewResult] = useState<FreshReviewResult | null>(null);

  // Audit state
  const [auditEntries, setAuditEntries] = useState<AuditLogEntry[]>([]);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [st, aRes, agRes] = await Promise.all([
        getGuardrailsStatus(),
        listAuditLog(),
        listRegisteredAgents(),
      ]);
      setStatus(st);
      onKillSwitchChanged(st.stopAll);
      setAuditEntries(aRes.entries || []);
      setAgents(agRes.agents || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load guardrails');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleScopeSwitch = (nextScope: 'global' | 'agent' | 'project') => {
    setScope(nextScope);
    if (nextScope === 'agent') {
      setScopeKey(agents[0]?.id || 'hermes');
    } else if (nextScope === 'project') {
      setScopeKey(projectSlugs[0] || 'sutra-intranet');
    } else {
      setScopeKey('');
    }
  };

  const getEffectivePolicy = (): ToolPolicyConfig => {
    const base: ToolPolicyConfig = status?.policy || {
      readMemoryAndRepo: 'ALLOW',
      dispatchWorker: 'ALLOW',
      commitAgentBranch: 'ALLOW',
      pushMainBranch: 'DENY',
    };
    if (scope === 'agent' && scopeKey && status?.agentOverrides?.[scopeKey]) {
      return { ...base, ...status.agentOverrides[scopeKey], pushMainBranch: 'DENY' };
    }
    if (scope === 'project' && scopeKey && status?.projectOverrides?.[scopeKey]) {
      return { ...base, ...status.projectOverrides[scopeKey], pushMainBranch: 'DENY' };
    }
    return base;
  };

  const handleToggleStop = async () => {
    if (!status) return;
    setError(null);
    try {
      const next = !status.stopAll;
      const updated = await toggleKillSwitch(
        next,
        next ? 'Manual emergency halt from Yantra Command' : 'Resumed by operator'
      );
      setStatus(updated);
      onKillSwitchChanged(updated.stopAll);
      const aRes = await listAuditLog();
      setAuditEntries(aRes.entries || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to toggle STOP switch');
    }
  };

  const handlePolicyChange = async (
    key: keyof Omit<ToolPolicyConfig, 'pushMainBranch'>,
    value: 'ALLOW' | 'ASK' | 'DENY'
  ) => {
    setError(null);
    try {
      const updated = await updateToolPolicy({
        policy: { [key]: value },
        scope,
        scopeKey: scope === 'global' ? undefined : scopeKey,
      });
      setStatus(updated);
      const aRes = await listAuditLog();
      setAuditEntries(aRes.entries || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to update policy');
    }
  };

  const handleToggleAutoHeal = async () => {
    if (!status) return;
    setError(null);
    try {
      const next = !status.autoHealOnFailure;
      const updated = await updateAutoHealConfig({
        autoHealOnFailure: next,
        autoHealMaxRetries: status.autoHealMaxRetries || 3,
      });
      setStatus(updated);
      const aRes = await listAuditLog();
      setAuditEntries(aRes.entries || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to update Auto-Heal setting');
    }
  };

  const handleRunReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revTicket.trim() || !revDiff.trim()) {
      setError('Provide both the ticket summary and the diff/code to review.');
      return;
    }
    setReviewing(true);
    setError(null);
    setReviewResult(null);
    try {
      const res = await runFreshReviewer({
        ticketSummary: revTicket.trim(),
        diffText: revDiff.trim(),
      });
      setReviewResult(res);
      const aRes = await listAuditLog();
      setAuditEntries(aRes.entries || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Fresh reviewer failed');
    } finally {
      setReviewing(false);
    }
  };

  const activePolicy = getEffectivePolicy();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-masi/60 p-3 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-rudraksha/30 bg-shweta shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-rudraksha/20 bg-vibhuti px-4 py-3">
          <div className="flex items-center gap-2">
            {status?.stopAll ? (
              <ShieldAlert className="h-5 w-5 text-terracotta" />
            ) : (
              <ShieldCheck className="h-5 w-5 text-sage" />
            )}
            <div>
              <h2 className="font-serif text-lg font-bold text-masi">
                Guardrails &amp; Governance
              </h2>
              <p className="font-telemetry text-[10px] uppercase text-rudraksha">
                Global Defaults • Per-Agent &amp; Per-Project Overrides • Secret Scan &amp; Audit
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={loadAll}
              className="rounded border border-rudraksha/25 bg-shweta p-1.5 text-masi hover:border-sage"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="rounded border border-rudraksha/25 bg-shweta p-1.5 text-masi hover:border-terracotta"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-1 border-b border-rudraksha/15 bg-vibhuti/40 px-4 py-2 font-telemetry text-xs">
          {(
            [
              { id: 'POLICY', label: 'Kill Switch & Policies' },
              { id: 'REVIEWER', label: 'Fresh Reviewer' },
              { id: 'AUDIT', label: `Audit Log (${auditEntries.length})` },
            ] as Array<{ id: GuardrailsTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded px-3 py-1.5 font-bold transition ${
                tab === t.id
                  ? 'bg-masi text-shweta'
                  : 'text-rudraksha hover:bg-shweta hover:text-masi'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {error && (
            <div className="rounded border border-terracotta/40 bg-terracotta/10 px-3 py-2 font-telemetry text-xs text-terracotta">
              {error}
            </div>
          )}

          {tab === 'POLICY' && status && (
            <div className="space-y-4">
              {/* Kill Switch Card */}
              <div
                className={`rounded-lg border p-4 ${
                  status.stopAll
                    ? 'border-terracotta bg-terracotta/10'
                    : 'border-sage/40 bg-sage/5'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 font-telemetry text-xs font-bold uppercase">
                      <AlertOctagon
                        className={`h-4 w-4 ${
                          status.stopAll ? 'text-terracotta' : 'text-sage'
                        }`}
                      />
                      {status.stopAll
                        ? 'EMERGENCY STOP ACTIVE — ALL AGENTS & DEPLOYS HALTED'
                        : 'CONTROL PLANE ARMED — GUARDRAILS ENFORCED'}
                    </div>
                    <p className="mt-1 text-xs text-rudraksha">
                      Checked in Firestore before every agent dispatch, branch commit, and Cloud Build deploy.
                    </p>
                  </div>
                  <button
                    onClick={handleToggleStop}
                    className={`rounded px-4 py-2 font-telemetry text-xs font-bold uppercase text-shweta ${
                      status.stopAll
                        ? 'bg-sage hover:opacity-90'
                        : 'bg-terracotta hover:opacity-90'
                    }`}
                  >
                    {status.stopAll ? 'Resume Operations' : 'STOP ALL NOW'}
                  </button>
                </div>
              </div>

              {/* Hardcoded Invariants */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded border border-rudraksha/20 bg-vibhuti/40 p-3">
                  <div className="font-telemetry text-xs font-bold text-masi">
                    Pre-Commit Secret Scanner: ACTIVE
                  </div>
                  <p className="mt-1 text-xs text-rudraksha">
                    Blocks any commit or script containing raw GitHub PATs, Gemini/OpenRouter keys, AWS keys, or PEM private blocks.
                  </p>
                </div>
                <div className="rounded border border-rudraksha/20 bg-vibhuti/40 p-3">
                  <div className="font-telemetry text-xs font-bold text-masi">
                    Branch-Only Writes: ENFORCED
                  </div>
                  <p className="mt-1 text-xs text-rudraksha">
                    Agent commits are restricted to <code>agent/*</code> and <code>night/*</code> branches. Direct pushes to <code>main</code> are permanently hard-denied.
                  </p>
                </div>
              </div>

              {/* Autonomous Self-Heal Toggle (Default OFF) */}
              <div className="rounded-lg border border-rudraksha/25 bg-vibhuti/50 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-telemetry text-xs font-bold uppercase text-masi">
                      Autonomous Build Self-Heal (Night / Offline Runs):{' '}
                      <span className={status.autoHealOnFailure ? 'text-terracotta' : 'text-sage'}>
                        {status.autoHealOnFailure ? 'ON (OPT-IN)' : 'OFF (SUPERVISED DEFAULT)'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-rudraksha">
                      When OFF, failed builds wait for you to inspect logs and approve fixes. When ON, Command diagnoses failed logs, commits fixes to an <code>agent/*</code> branch (never <code>main</code>), and retries up to {status.autoHealMaxRetries || 3} times.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleToggleAutoHeal}
                    className={`rounded px-3.5 py-1.5 font-telemetry text-xs font-bold uppercase text-shweta ${
                      status.autoHealOnFailure
                        ? 'bg-terracotta hover:opacity-90'
                        : 'bg-masi hover:bg-sage'
                    }`}
                  >
                    {status.autoHealOnFailure ? 'Switch to Supervised' : 'Enable Auto-Heal'}
                  </button>
                </div>
              </div>

              {/* Cascading Scope Selector */}
              <div className="rounded border border-rudraksha/20 bg-shweta p-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-telemetry text-xs font-bold uppercase text-rudraksha">
                    Cascading Tool Policy (Global → Agent → Project)
                  </h3>
                  <div className="flex items-center gap-1 font-telemetry text-[11px]">
                    {(['global', 'agent', 'project'] as const).map((sc) => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => handleScopeSwitch(sc)}
                        className={`rounded px-2.5 py-1 uppercase font-bold ${
                          scope === sc
                            ? 'bg-masi text-shweta'
                            : 'bg-vibhuti text-rudraksha hover:text-masi'
                        }`}
                      >
                        {sc}
                      </button>
                    ))}
                  </div>
                </div>

                {scope === 'agent' && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-telemetry text-[11px] text-rudraksha">Agent:</span>
                    <select
                      value={scopeKey}
                      onChange={(e) => setScopeKey(e.target.value)}
                      className="rounded border border-rudraksha/25 bg-vibhuti/60 px-2.5 py-1 font-telemetry text-xs text-masi"
                    >
                      {agents.map((ag) => (
                        <option key={ag.id} value={ag.id}>
                          {ag.name} ({ag.id})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {scope === 'project' && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-telemetry text-[11px] text-rudraksha">Project:</span>
                    <select
                      value={scopeKey}
                      onChange={(e) => setScopeKey(e.target.value)}
                      className="rounded border border-rudraksha/25 bg-vibhuti/60 px-2.5 py-1 font-telemetry text-xs text-masi"
                    >
                      {(projectSlugs.length > 0 ? projectSlugs : ['sutra-intranet']).map((slug) => (
                        <option key={slug} value={slug}>
                          {slug}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="space-y-2 text-xs pt-1">
                  {(
                    [
                      { key: 'readMemoryAndRepo', label: 'Read Warm Memory & GitHub Repos' },
                      { key: 'dispatchWorker', label: 'Dispatch Cloud Run Workers / Agents' },
                      { key: 'commitAgentBranch', label: 'Commit to agent/* or night/* Branch' },
                    ] as Array<{ key: keyof Omit<ToolPolicyConfig, 'pushMainBranch'>; label: string }>
                  ).map((row) => (
                    <div
                      key={row.key}
                      className="flex items-center justify-between border-b border-rudraksha/10 pb-2 last:border-0 last:pb-0"
                    >
                      <span className="font-medium text-masi">{row.label}</span>
                      <select
                        value={activePolicy[row.key]}
                        onChange={(e) =>
                          handlePolicyChange(
                            row.key,
                            e.target.value as 'ALLOW' | 'ASK' | 'DENY'
                          )
                        }
                        className="rounded border border-rudraksha/25 bg-vibhuti/60 px-2 py-1 font-telemetry text-[11px] font-bold text-masi"
                      >
                        <option value="ALLOW">ALLOW</option>
                        <option value="ASK">ASK</option>
                        <option value="DENY">DENY</option>
                      </select>
                    </div>
                  ))}
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-medium text-masi">Direct Push to main / master</span>
                    <span className="rounded bg-terracotta/15 px-2 py-0.5 font-telemetry text-[10px] font-bold text-terracotta">
                      HARD DENY
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'REVIEWER' && (
            <form onSubmit={handleRunReview} className="space-y-3">
              <div className="rounded border border-sage/30 bg-sage/5 p-3 text-xs text-masi">
                <div className="flex items-center gap-1.5 font-bold">
                  <FileSearch className="h-4 w-4 text-sage" />
                  Fresh-Context Reviewer Pass
                </div>
                <p className="mt-1 text-rudraksha">
                  Zero access to worker reasoning. Sees ONLY the ticket and git diff, returning strict PASS or FAIL.
                </p>
              </div>
              <textarea
                rows={3}
                value={revTicket}
                onChange={(e) => setRevTicket(e.target.value)}
                placeholder="Paste ticket Outcome, Constraints & Verify..."
                className="w-full rounded border border-rudraksha/25 bg-shweta p-2.5 text-xs text-masi"
              />
              <textarea
                rows={6}
                value={revDiff}
                onChange={(e) => setRevDiff(e.target.value)}
                placeholder="Paste git diff or generated code/HTML..."
                className="w-full rounded border border-rudraksha/25 bg-shweta p-2.5 font-telemetry text-xs text-masi"
              />
              <button
                type="submit"
                disabled={reviewing}
                className="inline-flex items-center gap-1.5 rounded bg-masi px-4 py-2 font-telemetry text-xs font-bold uppercase text-shweta hover:bg-terracotta disabled:opacity-50"
              >
                {reviewing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                {reviewing ? 'Running Fresh Review...' : 'Run Fresh PASS / FAIL Review'}
              </button>
              {reviewResult && (
                <div
                  className={`rounded border p-3 font-telemetry text-xs ${
                    reviewResult.verdict === 'PASS'
                      ? 'border-sage bg-sage/10 text-masi'
                      : 'border-terracotta bg-terracotta/10 text-masi'
                  }`}
                >
                  <div className="font-bold">
                    VERDICT: {reviewResult.verdict} ({reviewResult.model})
                  </div>
                  <pre className="mt-1.5 whitespace-pre-wrap text-[11px]">{reviewResult.findings}</pre>
                </div>
              )}
            </form>
          )}

          {tab === 'AUDIT' && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 font-telemetry text-xs font-bold uppercase text-rudraksha">
                <ScrollText className="h-4 w-4" />
                Immutable Control-Plane Audit Ledger
              </div>
              {auditEntries.length === 0 ? (
                <p className="py-4 text-center font-telemetry text-xs text-rudraksha">
                  No guardrail events logged yet.
                </p>
              ) : (
                auditEntries.map((a) => (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded border border-rudraksha/15 bg-vibhuti/40 px-3 py-2 font-telemetry text-[11px]"
                  >
                    <div>
                      <span
                        className={`mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          a.status === 'BLOCKED'
                            ? 'bg-terracotta/20 text-terracotta'
                            : a.status === 'ALLOWED'
                            ? 'bg-sage/20 text-sage'
                            : 'bg-masi/10 text-masi'
                        }`}
                      >
                        {a.status}
                      </span>
                      <span className="font-bold text-masi">{a.action}</span>
                      <span className="ml-2 text-rudraksha">{a.detail}</span>
                    </div>
                    <span className="text-[10px] text-rudraksha">{a.createdAt}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
