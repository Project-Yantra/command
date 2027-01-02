import React, { useEffect, useState } from 'react';
import {
  AuditLogEntry,
  createFactoryTicket,
  dispatchHermesRun,
  FactoryTicket,
  FreshReviewResult,
  generateMorningReport,
  getGuardrailsStatus,
  GuardrailsStatus,
  HermesRunSummary,
  listAuditLog,
  listFactoryTickets,
  listHermesRuns,
  CloudDeployRecord,
  DeployTarget,
  getCloudDeployStatus,
  listCloudDeploys,
  MorningReportResponse,
  runFreshReviewer,
  triggerCloudDeploy,
  toggleKillSwitch,
  ToolPolicyConfig,
  updateToolPolicy,
} from '../lib/guardrailsBridge';
import {
  AlertOctagon,
  CheckCircle2,
  ClipboardCheck,
  FileSearch,
  Loader2,
  RefreshCw,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  Bot,
  Sunrise,
  Rocket,
  ExternalLink,
  X,
} from 'lucide-react';

interface GuardrailsModalProps {
  onClose: () => void;
  onKillSwitchChanged: (stopped: boolean) => void;
}

type GuardrailsTab = 'CONTROLS' | 'DEPLOY' | 'TICKETS' | 'HERMES' | 'REVIEWER' | 'AUDIT';

export const GuardrailsModal: React.FC<GuardrailsModalProps> = ({
  onClose,
  onKillSwitchChanged,
}) => {
  const [tab, setTab] = useState<GuardrailsTab>('CONTROLS');
  const [status, setStatus] = useState<GuardrailsStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Tickets state
  const [tickets, setTickets] = useState<FactoryTicket[]>([]);
  const [tProject, setTProject] = useState('sutra-intranet');
  const [tTitle, setTTitle] = useState('');
  const [tOutcome, setTOutcome] = useState('');
  const [tConstraints, setTConstraints] = useState('Do not touch main branch or production secrets.');
  const [tVerify, setTVerify] = useState('npm run build');
  const [tBudget, setTBudget] = useState('30 min, 3 tries, max 500 lines');
  const [savingTicket, setSavingTicket] = useState(false);

  // Reviewer state
  const [revTicket, setRevTicket] = useState('');
  const [revDiff, setRevDiff] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [reviewResult, setReviewResult] = useState<FreshReviewResult | null>(null);

  // Audit state
  const [auditEntries, setAuditEntries] = useState<AuditLogEntry[]>([]);

  // Stage 5B: Hermes & Morning Report state
  const [hermesRuns, setHermesRuns] = useState<HermesRunSummary[]>([]);
  const [hermesJobName, setHermesJobName] = useState('yantra-hermes-runner');
  const [mcpConfigured, setMcpConfigured] = useState(false);
  const [dispatchingTicketId, setDispatchingTicketId] = useState<string | null>(null);
  const [hermesNotice, setHermesNotice] = useState<string | null>(null);
  const [morningReport, setMorningReport] = useState<MorningReportResponse | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);

  // Stage 5B v3.1.0: 1-Tap Cloud Build Deploy state
  const [deploys, setDeploys] = useState<CloudDeployRecord[]>([]);
  const [deployingTarget, setDeployingTarget] = useState<DeployTarget | null>(null);
  const [deployNotice, setDeployNotice] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [st, tRes, aRes, hRes, dRes] = await Promise.all([
        getGuardrailsStatus(),
        listFactoryTickets(),
        listAuditLog(),
        listHermesRuns(),
        listCloudDeploys(),
      ]);
      setStatus(st);
      onKillSwitchChanged(st.stopAll);
      setTickets(tRes.tickets || []);
      setAuditEntries(aRes.entries || []);
      setHermesRuns(hRes.runs || []);
      setHermesJobName(hRes.hermesJobName || 'yantra-hermes-runner');
      setMcpConfigured(Boolean(hRes.mcpConfigured));
      setDeploys(dRes.deploys || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load guardrails');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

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
      const updated = await updateToolPolicy({ [key]: value });
      setStatus(updated);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to update policy');
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tTitle.trim() || !tOutcome.trim() || !tConstraints.trim() || !tVerify.trim() || !tBudget.trim()) {
      setError('All 4 ticket fields (Outcome, Constraints, Verify, Budget) + Title are mandatory.');
      return;
    }
    setSavingTicket(true);
    setError(null);
    try {
      await createFactoryTicket({
        project: tProject.trim() || 'general',
        title: tTitle.trim(),
        outcome: tOutcome.trim(),
        constraints: tConstraints.trim(),
        verify: tVerify.trim(),
        budget: tBudget.trim(),
      });
      setTTitle('');
      setTOutcome('');
      const [tRes, aRes] = await Promise.all([listFactoryTickets(), listAuditLog()]);
      setTickets(tRes.tickets || []);
      setAuditEntries(aRes.entries || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create ticket');
    } finally {
      setSavingTicket(false);
    }
  };

  const handleDispatchHermes = async (ticketId: string) => {
    setDispatchingTicketId(ticketId);
    setError(null);
    setHermesNotice(null);
    try {
      const res = await dispatchHermesRun(ticketId);
      setHermesNotice(res.notice || `Dispatched ${ticketId} → ${res.run.runId} (${res.run.status})`);
      const [hRes, aRes] = await Promise.all([listHermesRuns(), listAuditLog()]);
      setHermesRuns(hRes.runs || []);
      setAuditEntries(aRes.entries || []);
      setTab('HERMES');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Hermes dispatch failed');
    } finally {
      setDispatchingTicketId(null);
    }
  };

  const handleTriggerDeploy = async (target: DeployTarget) => {
    setDeployingTarget(target);
    setError(null);
    setDeployNotice(null);
    try {
      const res = await triggerCloudDeploy({ target, branch: 'main' });
      setDeployNotice(
        res.notice || `Cloud Build started (${res.deploy.buildId}) for ${target}.`
      );
      const [dRes, aRes] = await Promise.all([listCloudDeploys(), listAuditLog()]);
      setDeploys(dRes.deploys || []);
      setAuditEntries(aRes.entries || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Cloud Build trigger failed');
    } finally {
      setDeployingTarget(null);
    }
  };

  const handleRefreshBuildStatus = async (buildId: string) => {
    try {
      const st = await getCloudDeployStatus(buildId);
      setDeploys((prev) =>
        prev.map((d) =>
          d.buildId === buildId ? { ...d, status: st.status, logUrl: st.logUrl || d.logUrl } : d
        )
      );
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to refresh build status');
    }
  };

  const handleGenerateReport = async () => {
    setLoadingReport(true);
    setError(null);
    try {
      const rep = await generateMorningReport();
      setMorningReport(rep);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Morning report failed');
    } finally {
      setLoadingReport(false);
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
                Stage 5A Guardrails &amp; Software Factory
              </h2>
              <p className="font-telemetry text-[10px] uppercase text-rudraksha">
                Code-Enforced Control Plane • Zero-Secret Hygiene • 4-Field Ticket Contract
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
              { id: 'CONTROLS', label: 'Kill Switch & Policy' },
              { id: 'DEPLOY', label: '1-Tap Deploy' },
              { id: 'TICKETS', label: `4-Field Tickets (${tickets.length})` },
              { id: 'HERMES', label: `Hermes & Night (${hermesRuns.length})` },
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

          {tab === 'CONTROLS' && status && (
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
                        ? 'EMERGENCY STOP ACTIVE — ALL WORKERS & COMMITS HALTED'
                        : 'CONTROL PLANE ARMED — GUARDRAILS ENFORCED'}
                    </div>
                    <p className="mt-1 text-xs text-rudraksha">
                      Checked in Firestore before every Python Worker dispatch, branch commit, and autonomous ticket execution.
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

              {/* Hardcoded Security Invariants */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded border border-rudraksha/20 bg-vibhuti/40 p-3">
                  <div className="font-telemetry text-xs font-bold text-masi">
                    Pre-Commit Secret Scanner: ACTIVE
                  </div>
                  <p className="mt-1 text-xs text-rudraksha">
                    Blocks any commit or worker script containing raw GitHub PATs, Gemini/OpenRouter keys, AWS keys, or private PEM blocks.
                  </p>
                </div>
                <div className="rounded border border-rudraksha/20 bg-vibhuti/40 p-3">
                  <div className="font-telemetry text-xs font-bold text-masi">
                    Branch-Only Writes: ENFORCED
                  </div>
                  <p className="mt-1 text-xs text-rudraksha">
                    Autonomous and chat commits are restricted to <code>agent/*</code> and <code>night/*</code> branches. Direct pushes to <code>main</code> are hard-denied.
                  </p>
                </div>
              </div>

              {/* Tool Policy Matrix */}
              <div className="rounded border border-rudraksha/20 bg-shweta p-3">
                <h3 className="mb-2 font-telemetry text-xs font-bold uppercase text-rudraksha">
                  Allow / Ask / Deny Tool Policy
                </h3>
                <div className="space-y-2 text-xs">
                  {(
                    [
                      { key: 'readMemoryAndRepo', label: 'Read Warm Memory & GitHub Repos' },
                      { key: 'dispatchWorker', label: 'Dispatch Cloud Run Python Worker' },
                      { key: 'commitAgentBranch', label: 'Commit to agent/* or night/* Branch' },
                    ] as Array<{ key: keyof Omit<ToolPolicyConfig, 'pushMainBranch'>; label: string }>
                  ).map((row) => (
                    <div
                      key={row.key}
                      className="flex items-center justify-between border-b border-rudraksha/10 pb-2 last:border-0 last:pb-0"
                    >
                      <span className="font-medium text-masi">{row.label}</span>
                      <select
                        value={status.policy[row.key]}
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

          {tab === 'DEPLOY' && (
            <div className="space-y-4">
              <div className="rounded border border-sage/35 bg-sage/5 p-3 text-xs text-masi">
                <div className="flex items-center gap-1.5 font-bold">
                  <Rocket className="h-4 w-4 text-sage" />
                  Zero-Cloud-Shell Deployments (Google Cloud Build API)
                </div>
                <p className="mt-1 text-rudraksha">
                  Triggers Google Cloud Build directly from Yantra Command. Every Command deploy runs <code>npm ci &amp;&amp; npm run build</code> as a syntax &amp; clean-build gate before deploying to Cloud Run.
                </p>
              </div>

              {deployNotice && (
                <div className="rounded border border-sage/40 bg-sage/10 px-3 py-2 font-telemetry text-xs text-sage">
                  {deployNotice}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="flex flex-col justify-between rounded border border-rudraksha/20 bg-shweta p-3">
                  <div>
                    <div className="font-telemetry text-xs font-bold text-masi">
                      1. Yantra Command
                    </div>
                    <p className="mt-1 text-[11px] text-rudraksha">
                      Clones <code>main</code>, verifies TypeScript + Vite build, and deploys <code>yantra-command</code> to Cloud Run.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={deployingTarget !== null || Boolean(status?.stopAll)}
                    onClick={() => handleTriggerDeploy('command')}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded bg-masi px-3 py-2 font-telemetry text-[11px] font-bold uppercase text-shweta hover:bg-terracotta disabled:opacity-50"
                  >
                    {deployingTarget === 'command' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Rocket className="h-3.5 w-3.5" />
                    )}
                    Deploy Command
                  </button>
                </div>

                <div className="flex flex-col justify-between rounded border border-rudraksha/20 bg-shweta p-3">
                  <div>
                    <div className="font-telemetry text-xs font-bold text-masi">
                      2. Arm MCP + Hermes
                    </div>
                    <p className="mt-1 text-[11px] text-rudraksha">
                      Auto-arms <code>YANTRA_MCP_TOKEN</code> and deploys sandboxed <code>yantra-hermes-runner</code> Cloud Run Job.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={deployingTarget !== null || Boolean(status?.stopAll)}
                    onClick={() => handleTriggerDeploy('hermes')}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded bg-masi px-3 py-2 font-telemetry text-[11px] font-bold uppercase text-shweta hover:bg-terracotta disabled:opacity-50"
                  >
                    {deployingTarget === 'hermes' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Bot className="h-3.5 w-3.5" />
                    )}
                    Deploy Hermes
                  </button>
                </div>

                <div className="flex flex-col justify-between rounded border border-rudraksha/20 bg-shweta p-3">
                  <div>
                    <div className="font-telemetry text-xs font-bold text-masi">
                      3. Python Worker
                    </div>
                    <p className="mt-1 text-[11px] text-rudraksha">
                      Rebuilds and deploys <code>yantra-python-worker</code> from <code>/worker</code> on Cloud Run Jobs.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={deployingTarget !== null || Boolean(status?.stopAll)}
                    onClick={() => handleTriggerDeploy('python-worker')}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded border border-rudraksha/30 bg-vibhuti px-3 py-2 font-telemetry text-[11px] font-bold uppercase text-masi hover:border-terracotta disabled:opacity-50"
                  >
                    {deployingTarget === 'python-worker' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    Deploy Worker
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-telemetry text-xs font-bold uppercase text-rudraksha">
                  Recent Cloud Build Deployments
                </div>
                {deploys.length === 0 ? (
                  <p className="py-4 text-center font-telemetry text-xs text-rudraksha">
                    No Cloud Build deploys triggered from Command yet.
                  </p>
                ) : (
                  deploys.map((d) => (
                    <div
                      key={d.buildId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-rudraksha/20 bg-shweta px-3 py-2 font-telemetry text-[11px]"
                    >
                      <div>
                        <span className="font-bold uppercase text-masi">{d.target}</span>
                        <span className="ml-2 text-rudraksha">({d.branch})</span>
                        <span className="ml-2 rounded bg-vibhuti px-1.5 py-0.5 text-[10px] font-bold text-masi">
                          {d.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleRefreshBuildStatus(d.buildId)}
                          className="rounded border border-rudraksha/25 px-2 py-0.5 text-[10px] text-masi hover:border-sage"
                        >
                          Check Status
                        </button>
                        {d.logUrl && (
                          <a
                            href={d.logUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-sage hover:underline"
                          >
                            Logs <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'TICKETS' && (
            <div className="space-y-4">
              <form onSubmit={handleCreateTicket} className="space-y-2.5 rounded border border-rudraksha/20 bg-vibhuti/40 p-3">
                <div className="flex items-center gap-1.5 font-telemetry text-xs font-bold uppercase text-masi">
                  <ClipboardCheck className="h-4 w-4 text-sage" />
                  New 4-Field Software Factory Ticket
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    value={tProject}
                    onChange={(e) => setTProject(e.target.value)}
                    placeholder="Project slug (e.g., sutra-intranet)"
                    className="rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 text-xs text-masi"
                  />
                  <input
                    value={tTitle}
                    onChange={(e) => setTTitle(e.target.value)}
                    placeholder="Ticket title (e.g., Generate CMS skeleton)"
                    className="rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 text-xs text-masi"
                  />
                </div>
                <input
                  value={tOutcome}
                  onChange={(e) => setTOutcome(e.target.value)}
                  placeholder="1. OUTCOME (exact target state, not an activity)"
                  className="w-full rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 text-xs text-masi"
                />
                <input
                  value={tConstraints}
                  onChange={(e) => setTConstraints(e.target.value)}
                  placeholder="2. CONSTRAINTS (forbidden paths & rules)"
                  className="w-full rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 text-xs text-masi"
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    value={tVerify}
                    onChange={(e) => setTVerify(e.target.value)}
                    placeholder="3. VERIFY (deterministic exit 0 command)"
                    className="rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-xs text-masi"
                  />
                  <input
                    value={tBudget}
                    onChange={(e) => setTBudget(e.target.value)}
                    placeholder="4. BUDGET (time, tries, max diff lines)"
                    className="rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-xs text-masi"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingTicket}
                  className="inline-flex items-center gap-1.5 rounded bg-masi px-3.5 py-1.5 font-telemetry text-xs font-bold uppercase text-shweta hover:bg-terracotta disabled:opacity-50"
                >
                  {savingTicket && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Queue Validated Ticket
                </button>
              </form>

              <div className="space-y-2">
                {tickets.length === 0 ? (
                  <p className="py-4 text-center font-telemetry text-xs text-rudraksha">
                    No Software Factory tickets queued yet.
                  </p>
                ) : (
                  tickets.map((t) => (
                    <div
                      key={t.ticketId}
                      className="rounded border border-rudraksha/20 bg-shweta p-3 text-xs"
                    >
                      <div className="flex items-center justify-between font-telemetry">
                        <span className="font-bold text-masi">
                          {t.ticketId} • {t.title}
                        </span>
                        <span className="rounded bg-vibhuti px-2 py-0.5 text-[10px] uppercase text-rudraksha">
                          {t.project} • {t.status}
                        </span>
                      </div>
                      <div className="mt-1.5 space-y-0.5 text-[11px] text-rudraksha">
                        <div><strong>Outcome:</strong> {t.outcome}</div>
                        <div><strong>Constraints:</strong> {t.constraints}</div>
                        <div><strong>Verify:</strong> <code>{t.verify}</code> • <strong>Budget:</strong> {t.budget}</div>
                      </div>
                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          disabled={dispatchingTicketId === t.ticketId || Boolean(status?.stopAll)}
                          onClick={() => handleDispatchHermes(t.ticketId)}
                          className="inline-flex items-center gap-1 rounded bg-masi px-2.5 py-1 font-telemetry text-[10px] font-bold uppercase text-shweta hover:bg-terracotta disabled:opacity-50"
                        >
                          {dispatchingTicketId === t.ticketId ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Bot className="h-3 w-3" />
                          )}
                          Dispatch to Hermes
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'HERMES' && (
            <div className="space-y-4">
              <div className="rounded border border-sage/35 bg-sage/5 p-3 text-xs text-masi">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-bold">
                    <Bot className="h-4 w-4 text-sage" />
                    Sandboxed Hermes Runner ({hermesJobName})
                  </span>
                  <span className="rounded bg-shweta px-2 py-0.5 font-telemetry text-[10px] text-rudraksha">
                    MCP Bridge: {mcpConfigured ? 'TOKEN ARMED' : 'SET YANTRA_MCP_TOKEN'}
                  </span>
                </div>
                <p className="mt-1 text-rudraksha">
                  Executes validated 4-Field Tickets inside an isolated Cloud Run Job with zero raw secrets. Reads Warm Memory and commits to <code>agent/*</code> branches strictly through Command&apos;s MCP Bridge.
                </p>
              </div>

              {hermesNotice && (
                <div className="rounded border border-sage/40 bg-sage/10 px-3 py-2 font-telemetry text-xs text-sage">
                  {hermesNotice}
                </div>
              )}

              {/* Morning Report Generator */}
              <div className="rounded border border-rudraksha/20 bg-vibhuti/40 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-telemetry text-xs font-bold uppercase text-masi">
                    <Sunrise className="h-4 w-4 text-terracotta" />
                    Ledger Morning Report (Max 25 Lines)
                  </div>
                  <button
                    type="button"
                    disabled={loadingReport}
                    onClick={handleGenerateReport}
                    className="inline-flex items-center gap-1.5 rounded bg-masi px-3 py-1.5 font-telemetry text-[11px] font-bold uppercase text-shweta hover:bg-terracotta disabled:opacity-50"
                  >
                    {loadingReport && <Loader2 className="h-3 w-3 animate-spin" />}
                    Generate Report
                  </button>
                </div>
                {morningReport && (
                  <pre className="overflow-x-auto whitespace-pre-wrap rounded border border-rudraksha/20 bg-shweta p-3 font-telemetry text-[11px] text-masi">
                    {morningReport.reportText}
                  </pre>
                )}
              </div>

              {/* Hermes Runs List */}
              <div className="space-y-2">
                <div className="font-telemetry text-xs font-bold uppercase text-rudraksha">
                  Recent Hermes Executions
                </div>
                {hermesRuns.length === 0 ? (
                  <p className="py-4 text-center font-telemetry text-xs text-rudraksha">
                    No Hermes runs yet. Create a 4-Field Ticket and tap &ldquo;Dispatch to Hermes&rdquo;.
                  </p>
                ) : (
                  hermesRuns.map((r) => (
                    <div
                      key={r.runId}
                      className="rounded border border-rudraksha/20 bg-shweta p-3 font-telemetry text-[11px]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-masi">
                          {r.runId} • {r.ticketId} ({r.project})
                        </span>
                        <span className="rounded bg-vibhuti px-2 py-0.5 text-[10px] uppercase text-rudraksha">
                          {r.status}
                        </span>
                      </div>
                      <div className="mt-1 text-rudraksha">{r.title}</div>
                      {r.notes && <div className="mt-1 text-[10px] text-masi">{r.notes}</div>}
                    </div>
                  ))
                )}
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
                  Zero access to worker reasoning. Sees ONLY the ticket and git diff, answering: <em>"What would someone relying on this change implement or test wrongly?"</em>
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
