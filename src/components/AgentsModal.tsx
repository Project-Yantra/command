import React, { useEffect, useState } from 'react';
import {
  applyDeployFixAndRerun,
  cancelCloudDeploy,
  CloudDeployRecord,
  createFactoryTicket,
  DeployDiagnosisResult,
  DeployLogsResponse,
  DeployTarget,
  diagnoseDeployFailure,
  dispatchHermesRun,
  FactoryTicket,
  fetchCloudDeployLogs,
  generateMorningReport,
  getCloudDeployStatus,
  getGuardrailsStatus,
  HermesRunSummary,
  listCloudDeploys,
  listFactoryTickets,
  listHermesRuns,
  listRegisteredAgents,
  MorningReportResponse,
  pruneCloudDeploys,
  pruneFactoryTickets,
  pruneHermesRuns,
  registerAgent,
  RegisteredAgent,
  getMudraQuotas,
  MudraQuotasResponse,
  triggerCloudDeploy,
} from '../lib/guardrailsBridge';
import {
  Bot,
  ClipboardCheck,
  Cpu,
  ExternalLink,
  Loader2,
  PlusCircle,
  RefreshCw,
  Rocket,
  Sunrise,
  Terminal,
  Copy,
  Check,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';

interface AgentsModalProps {
  onClose: () => void;
  onOpenPythonWorker: () => void;
  killSwitchActive: boolean;
  projectSlugs: string[];
}

type AgentsTab = 'ROSTER' | 'TICKETS' | 'RUNS' | 'DEPLOY';

export const AgentsModal: React.FC<AgentsModalProps> = ({
  onClose,
  onOpenPythonWorker,
  killSwitchActive,
  projectSlugs,
}) => {
  const [tab, setTab] = useState<AgentsTab>('ROSTER');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Roster
  const [agents, setAgents] = useState<RegisteredAgent[]>([]);
  const [newAgentName, setNewAgentName] = useState('');
  const [newAgentDesc, setNewAgentDesc] = useState('');
  const [newAgentRuntime, setNewAgentRuntime] = useState<'cloud-run-job' | 'mcp-external'>('mcp-external');
  const [addingAgent, setAddingAgent] = useState(false);

  // Tickets
  const [tickets, setTickets] = useState<FactoryTicket[]>([]);
  const [tProject, setTProject] = useState(projectSlugs[0] || 'sutra-intranet');
  const [tTitle, setTTitle] = useState('');
  const [tOutcome, setTOutcome] = useState('');
  const [tConstraints, setTConstraints] = useState('Do not touch main branch or production secrets.');
  const [tVerify, setTVerify] = useState('npm run build');
  const [tBudget, setTBudget] = useState('30 min, 3 tries, max 500 lines');
  const [tBucket, setTBucket] = useState<'ultra' | 'openrouter'>('ultra');
  const [pruneOldImages, setPruneOldImages] = useState(false);
  const [cancellingBuildId, setCancellingBuildId] = useState<string | null>(null);
  const [showAllDeploys, setShowAllDeploys] = useState(false);
  const [showAllRuns, setShowAllRuns] = useState(false);
  const [pruningDeploys, setPruningDeploys] = useState(false);
  const [pruningRuns, setPruningRuns] = useState(false);
  const [pruningTickets, setPruningTickets] = useState(false);
  const [showArchivedTickets, setShowArchivedTickets] = useState(false);
  const [savingTicket, setSavingTicket] = useState(false);

  // Runs & Morning Report
  const [hermesRuns, setHermesRuns] = useState<HermesRunSummary[]>([]);
  const [hermesJobName, setHermesJobName] = useState('yantra-hermes-runner');
  const [mcpConfigured, setMcpConfigured] = useState(false);
  const [dispatchingTicketId, setDispatchingTicketId] = useState<string | null>(null);
  const [morningReport, setMorningReport] = useState<MorningReportResponse | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);

  // 1-Tap Deploy + In-App Log Viewer & Self-Heal (v3.2.1)
  const [deploys, setDeploys] = useState<CloudDeployRecord[]>([]);
  const [deployingTarget, setDeployingTarget] = useState<DeployTarget | null>(null);
  const [mudraQuotas, setMudraQuotas] = useState<MudraQuotasResponse | null>(null);
  useEffect(() => {
    getMudraQuotas().then((res) => { if (res?.ok) setMudraQuotas(res); }).catch(() => {});
  }, []);
  const [autoHealEnabled, setAutoHealEnabled] = useState(false);
  const [activeLogBuild, setActiveLogBuild] = useState<CloudDeployRecord | null>(null);
  const [logData, setLogData] = useState<DeployLogsResponse | null>(null);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [copiedLog, setCopiedLog] = useState(false);
  const [diagnosing, setDiagnosing] = useState(false);
  const [diagnosis, setDiagnosis] = useState<DeployDiagnosisResult | null>(null);
  const [applyingFix, setApplyingFix] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [aRes, tRes, hRes, dRes, gRes] = await Promise.all([
        listRegisteredAgents(),
        listFactoryTickets(),
        listHermesRuns(),
        listCloudDeploys(),
        getGuardrailsStatus().catch(() => null),
      ]);
      setAgents(aRes.agents || []);
      setTickets(tRes.tickets || []);
      setHermesRuns(hRes.runs || []);
      setHermesJobName(hRes.hermesJobName || 'yantra-hermes-runner');
      setMcpConfigured(Boolean(hRes.mcpConfigured));
      setDeploys(dRes.deploys || []);
      if (gRes) setAutoHealEnabled(Boolean(gRes.autoHealOnFailure));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load agents');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleAddAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAgentName.trim()) return;
    setAddingAgent(true);
    setError(null);
    try {
      const id = newAgentName.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
      await registerAgent({
        id,
        name: newAgentName.trim(),
        runtime: newAgentRuntime,
        description: newAgentDesc.trim() || 'Custom pluggable agent runner',
      });
      setNewAgentName('');
      setNewAgentDesc('');
      setNotice(`Registered agent "${newAgentName.trim()}". You can now configure per-agent rules in Guardrails.`);
      const aRes = await listRegisteredAgents();
      setAgents(aRes.agents || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to register agent');
    } finally {
      setAddingAgent(false);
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
        providerBucket: tBucket,
      });
      setTTitle('');
      setTOutcome('');
      setNotice('Validated 4-Field Ticket queued.');
      const tRes = await listFactoryTickets();
      setTickets(tRes.tickets || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create ticket');
    } finally {
      setSavingTicket(false);
    }
  };

  const handleDispatchHermes = async (ticketId: string) => {
    setDispatchingTicketId(ticketId);
    setError(null);
    setNotice(null);
    try {
      const res = await dispatchHermesRun(ticketId);
      setNotice(res.notice || `Dispatched ${ticketId} → ${res.run.runId} (${res.run.status})`);
      const hRes = await listHermesRuns();
      setHermesRuns(hRes.runs || []);
      setTab('RUNS');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Hermes dispatch failed');
    } finally {
      setDispatchingTicketId(null);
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

  const handleTriggerDeploy = async (target: DeployTarget) => {
    setDeployingTarget(target);
    setError(null);
    setNotice(null);
    try {
      const res = await triggerCloudDeploy({
        target,
        branch: 'main',
        autoHeal: autoHealEnabled,
        pruneOldImages,
      });
      setNotice(res.notice || `Cloud Build started (${res.deploy.buildId}) for ${target}.`);
      const dRes = await listCloudDeploys();
      setDeploys(dRes.deploys || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Cloud Build trigger failed');
    } finally {
      setDeployingTarget(null);
    }
  };

  const handleViewBuildLogs = async (deploy: CloudDeployRecord) => {
    setActiveLogBuild(deploy);
    setLogData(null);
    setDiagnosis(null);
    setCopiedLog(false);
    setLoadingLogs(true);
    setError(null);
    try {
      const res = await fetchCloudDeployLogs(deploy.buildId);
      setLogData(res);
      setDeploys((prev) =>
        prev.map((d) => (d.buildId === deploy.buildId ? { ...d, status: res.status } : d))
      );
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to fetch build logs');
    } finally {
      setLoadingLogs(false);
    }
  };

  const handleCancelBuild = async (buildId: string) => {
    setCancellingBuildId(buildId);
    setError(null);
    try {
      const res = await cancelCloudDeploy(buildId);
      setDeploys((prev) =>
        prev.map((d) => (d.buildId === buildId ? { ...d, status: res.status || 'CANCELLED' } : d))
      );
      setNotice(`Build ${buildId.slice(0, 8)} cancelled.`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to cancel build');
    } finally {
      setCancellingBuildId(null);
    }
  };

  const handlePruneDeploys = async (mode: 'finished' | 'single', buildId?: string) => {
    setPruningDeploys(true);
    setError(null);
    try {
      const res = await pruneCloudDeploys({ mode, buildId });
      if (activeLogBuild && (mode === 'finished' || activeLogBuild.buildId === buildId)) {
        setActiveLogBuild(null);
        setLogData(null);
      }
      const dRes = await listCloudDeploys();
      setDeploys(dRes.deploys || []);
      if (mode === 'finished') {
        setNotice(res.prunedCount > 0 ? `Archived ${res.prunedCount} finished deploy record(s).` : 'No finished deploy records to archive.');
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to prune deploy records');
    } finally {
      setPruningDeploys(false);
    }
  };

  const handlePruneRuns = async (mode: 'finished' | 'single', runId?: string) => {
    setPruningRuns(true);
    setError(null);
    try {
      const res = await pruneHermesRuns({ mode, runId });
      const rRes = await listHermesRuns();
      setHermesRuns(rRes.runs || []);
      if (mode === 'finished') {
        setNotice(res.prunedCount > 0 ? `Archived ${res.prunedCount} finished run(s).` : 'No finished runs to archive.');
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to prune runs');
    } finally {
      setPruningRuns(false);
    }
  };

  const handlePruneTickets = async (mode: 'finished' | 'single', ticketId?: string) => {
    setPruningTickets(true);
    setError(null);
    try {
      const res = await pruneFactoryTickets({ mode, ticketId });
      const tRes = await listFactoryTickets(undefined, showArchivedTickets);
      setTickets(tRes.tickets || []);
      if (mode === 'finished') {
        setNotice(res.prunedCount > 0 ? `Archived ${res.prunedCount} finished ticket(s).` : 'No finished tickets to archive.');
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to archive tickets');
    } finally {
      setPruningTickets(false);
    }
  };

  const handleToggleArchivedTickets = async () => {
    const next = !showArchivedTickets;
    setShowArchivedTickets(next);
    try {
      const tRes = await listFactoryTickets(undefined, next);
      setTickets(tRes.tickets || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to reload tickets');
    }
  };

  const isTargetActive = (target: DeployTarget) =>
    deploys.some((d) => d.target === target && ['QUEUED', 'WORKING'].includes(String(d.status || '').toUpperCase()));

  const handleCopyLogs = async () => {
    if (!logData?.logs) return;
    try {
      await navigator.clipboard.writeText(logData.logs);
      setCopiedLog(true);
      setTimeout(() => setCopiedLog(false), 2000);
    } catch {
      setError('Clipboard copy blocked by browser; select and copy from the log box.');
    }
  };

  const handleDiagnoseLog = async () => {
    if (!activeLogBuild || !logData?.logs) return;
    setDiagnosing(true);
    setError(null);
    setDiagnosis(null);
    try {
      const diag = await diagnoseDeployFailure({
        buildId: activeLogBuild.buildId,
        target: activeLogBuild.target,
        branch: activeLogBuild.branch,
        logs: logData.logs,
      });
      setDiagnosis(diag);
      // If Autonomous Self-Heal is opted ON and a safe agent/* patch was proposed, auto-apply (max 3 tries)
      const attempts = activeLogBuild.retryAttempt || 0;
      if (autoHealEnabled && diag.suggestedFix && attempts < 3 && !killSwitchActive) {
        await handleApplyFix(diag, true);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Diagnosis failed');
    } finally {
      setDiagnosing(false);
    }
  };

  const handleApplyFix = async (diagObj: DeployDiagnosisResult, rerun: boolean) => {
    if (!activeLogBuild || !diagObj.suggestedFix) return;
    setApplyingFix(true);
    setError(null);
    try {
      const fix = diagObj.suggestedFix;
      const res = await applyDeployFixAndRerun({
        buildId: activeLogBuild.buildId,
        target: activeLogBuild.target,
        repo: fix.repo,
        branch: fix.branch,
        path: fix.path,
        content: fix.content,
        message: fix.message,
        rerun,
        retryAttempt: (activeLogBuild.retryAttempt || 0) + 1,
      });
      setNotice(res.notice || `Committed fix to ${fix.branch} (${fix.path}).`);
      const dRes = await listCloudDeploys();
      setDeploys(dRes.deploys || []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to apply fix');
    } finally {
      setApplyingFix(false);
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-masi/60 p-3 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-rudraksha/30 bg-shweta shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-rudraksha/20 bg-vibhuti px-4 py-3">
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-terracotta" />
            <div>
              <h2 className="font-serif text-lg font-bold text-masi">
                Agents &amp; Execution Runners
              </h2>
              <p className="font-telemetry text-[10px] uppercase text-rudraksha">
                Pluggable Workers • 4-Field Tickets • 1-Tap Cloud Build Deploy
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
              { id: 'ROSTER', label: `Agent Roster (${agents.length})` },
              { id: 'TICKETS', label: `4-Field Tickets (${tickets.length})` },
              { id: 'RUNS', label: `Runs & Report (${hermesRuns.length})` },
              { id: 'DEPLOY', label: '1-Tap Deploy' },
            ] as Array<{ id: AgentsTab; label: string }>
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
          {killSwitchActive && (
            <div className="rounded border border-terracotta bg-terracotta/10 px-3 py-2 font-telemetry text-xs font-bold text-terracotta">
              EMERGENCY STOP IS ACTIVE — Dispatches and deploys are paused until released in Guardrails.
            </div>
          )}
          {error && (
            <div className="rounded border border-terracotta/40 bg-terracotta/10 px-3 py-2 font-telemetry text-xs text-terracotta">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded border border-sage/40 bg-sage/10 px-3 py-2 font-telemetry text-xs text-sage">
              {notice}
            </div>
          )}

          {tab === 'ROSTER' && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                {agents.map((ag) => (
                  <div
                    key={ag.id}
                    className="flex flex-col justify-between rounded border border-rudraksha/20 bg-shweta p-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-telemetry text-xs font-bold text-masi">
                          {ag.name}
                        </span>
                        <span className="rounded bg-vibhuti px-1.5 py-0.5 font-telemetry text-[10px] uppercase text-rudraksha">
                          {ag.runtime}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-rudraksha">{ag.description}</p>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {ag.id === 'python-worker' && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenPythonWorker();
                          }}
                          className="inline-flex items-center gap-1 rounded bg-masi px-2.5 py-1 font-telemetry text-[10px] font-bold uppercase text-shweta hover:bg-terracotta"
                        >
                          <Cpu className="h-3 w-3" />
                          Open Python Console
                        </button>
                      )}
                      {ag.id === 'hermes' && (
                        <button
                          type="button"
                          onClick={() => setTab('TICKETS')}
                          className="inline-flex items-center gap-1 rounded bg-masi px-2.5 py-1 font-telemetry text-[10px] font-bold uppercase text-shweta hover:bg-terracotta"
                        >
                          <ClipboardCheck className="h-3 w-3" />
                          Dispatch Ticket
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Register Future Agent */}
              <form
                onSubmit={handleAddAgent}
                className="space-y-2.5 rounded border border-rudraksha/20 bg-vibhuti/40 p-3"
              >
                <div className="flex items-center gap-1.5 font-telemetry text-xs font-bold uppercase text-masi">
                  <PlusCircle className="h-4 w-4 text-sage" />
                  Register New Pluggable Agent
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    value={newAgentName}
                    onChange={(e) => setNewAgentName(e.target.value)}
                    placeholder="Agent Name (e.g., ResearchBot, Antigravity)"
                    className="rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 text-xs text-masi"
                  />
                  <select
                    value={newAgentRuntime}
                    onChange={(e) =>
                      setNewAgentRuntime(e.target.value as 'cloud-run-job' | 'mcp-external')
                    }
                    className="rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 text-xs text-masi"
                  >
                    <option value="mcp-external">MCP External Runner</option>
                    <option value="cloud-run-job">Cloud Run Job Container</option>
                  </select>
                </div>
                <input
                  value={newAgentDesc}
                  onChange={(e) => setNewAgentDesc(e.target.value)}
                  placeholder="Short role description..."
                  className="w-full rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 text-xs text-masi"
                />
                <button
                  type="submit"
                  disabled={addingAgent || !newAgentName.trim()}
                  className="inline-flex items-center gap-1.5 rounded bg-masi px-3.5 py-1.5 font-telemetry text-xs font-bold uppercase text-shweta hover:bg-terracotta disabled:opacity-50"
                >
                  {addingAgent && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Register Agent
                </button>
              </form>
            </div>
          )}

          {tab === 'TICKETS' && (
            <div className="space-y-4">
              <form
                onSubmit={handleCreateTicket}
                className="space-y-2.5 rounded border border-rudraksha/20 bg-vibhuti/40 p-3"
              >
                <div className="flex items-center gap-1.5 font-telemetry text-xs font-bold uppercase text-masi">
                  <ClipboardCheck className="h-4 w-4 text-sage" />
                  New 4-Field Ticket
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="block font-telemetry text-[10px] font-bold uppercase tracking-wider text-rudraksha">Project Slug</span>
                    <input
                      value={tProject}
                      onChange={(e) => setTProject(e.target.value)}
                      placeholder="e.g., sutra-intranet"
                      className="w-full rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 text-xs text-masi"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="block font-telemetry text-[10px] font-bold uppercase tracking-wider text-rudraksha">Ticket Title</span>
                    <input
                      value={tTitle}
                      onChange={(e) => setTTitle(e.target.value)}
                      placeholder="e.g., Generate CMS skeleton"
                      className="w-full rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 text-xs text-masi"
                    />
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className="block font-telemetry text-[10px] font-bold uppercase tracking-wider text-rudraksha">1. Outcome (Exact Target State)</span>
                  <input
                    value={tOutcome}
                    onChange={(e) => setTOutcome(e.target.value)}
                    placeholder="Exact target state, not an activity"
                    className="w-full rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 text-xs text-masi"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="block font-telemetry text-[10px] font-bold uppercase tracking-wider text-rudraksha">2. Constraints (Guardrails &amp; Forbidden Paths)</span>
                  <input
                    value={tConstraints}
                    onChange={(e) => setTConstraints(e.target.value)}
                    placeholder="Forbidden paths & rules"
                    className="w-full rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 text-xs text-masi"
                  />
                </label>
                <div className="grid gap-2 sm:grid-cols-3">
                  <label className="block space-y-1">
                    <span className="block font-telemetry text-[10px] font-bold uppercase tracking-wider text-rudraksha">3. Verify (Exit 0 Check)</span>
                    <input
                      value={tVerify}
                      onChange={(e) => setTVerify(e.target.value)}
                      placeholder="npm run build"
                      className="w-full rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-xs text-masi"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="block font-telemetry text-[10px] font-bold uppercase tracking-wider text-rudraksha">4. Budget (Time / Tries / Diff)</span>
                    <input
                      value={tBudget}
                      onChange={(e) => setTBudget(e.target.value)}
                      placeholder="30 min, 3 tries, max 500 lines"
                      className="w-full rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-xs text-masi"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="block font-telemetry text-[10px] font-bold uppercase tracking-wider text-rudraksha">Intelligence Bucket (Zero-Key)</span>
                    <select
                      value={tBucket}
                      onChange={(e) => setTBucket(e.target.value as 'ultra' | 'openrouter')}
                      className="w-full rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-xs text-masi"
                    >
                      <option value="ultra">Ultra Bucket (Gemini $40/mo)</option>
                      <option value="openrouter">OpenRouter (Proxy)</option>
                    </select>
                  </label>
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-telemetry text-xs font-bold uppercase text-rudraksha">
                    Queued &amp; Active Tickets ({tickets.length})
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleToggleArchivedTickets}
                      className="font-telemetry text-[10px] font-bold text-sage hover:underline"
                    >
                      {showArchivedTickets ? 'Hide archived' : 'Show archived'}
                    </button>
                    {tickets.length > 0 && (
                      <button
                        type="button"
                        disabled={pruningTickets}
                        onClick={() => handlePruneTickets('finished')}
                        className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2 py-0.5 font-telemetry text-[10px] font-bold text-rudraksha hover:border-terracotta hover:text-terracotta disabled:opacity-50"
                      >
                        <Trash2 className="h-3 w-3" />
                        Prune Finished
                      </button>
                    )}
                  </div>
                </div>
                {tickets.length === 0 ? (
                  <p className="py-4 text-center font-telemetry text-xs text-rudraksha">
                    No active tickets queued.
                  </p>
                ) : (
                  tickets.map((t) => (
                    <div
                      key={t.ticketId}
                      className={`rounded border border-rudraksha/20 bg-shweta p-3 text-xs ${t.archived ? 'opacity-65' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2 font-telemetry">
                        <span className="font-bold text-masi">
                          {t.ticketId} • {t.title}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-vibhuti px-2 py-0.5 text-[10px] uppercase text-rudraksha">
                            {t.project} • {t.archived ? 'ARCHIVED' : t.status}
                          </span>
                          {!t.archived && (
                            <button
                              type="button"
                              onClick={() => handlePruneTickets('single', t.ticketId)}
                              title="Archive this ticket"
                              className="rounded p-0.5 text-rudraksha/70 hover:bg-vibhuti hover:text-terracotta"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="mt-1.5 space-y-0.5 text-[11px] text-rudraksha">
                        <div><strong>Outcome:</strong> {t.outcome}</div>
                        <div><strong>Constraints:</strong> {t.constraints}</div>
                        <div><strong>Verify:</strong> <code>{t.verify}</code> • <strong>Budget:</strong> {t.budget}</div>
                      </div>
                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          disabled={dispatchingTicketId === t.ticketId || killSwitchActive}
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

              {/* In-App Build Log Viewer, Copy & Diagnose/Fix Panel */}
              {activeLogBuild && (
                <div className="rounded-lg border border-rudraksha/30 bg-vibhuti/60 p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-telemetry text-xs font-bold text-masi">
                      <Terminal className="h-4 w-4 text-terracotta" />
                      Build Log: {activeLogBuild.target} ({activeLogBuild.buildId.slice(0, 8)})
                      {logData && (
                        <span className="rounded bg-shweta px-1.5 py-0.5 text-[10px] text-rudraksha">
                          {logData.status} • {logData.lineCount} lines
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!logData?.logs}
                        onClick={handleCopyLogs}
                        className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2.5 py-1 font-telemetry text-[10px] font-bold text-masi hover:border-sage disabled:opacity-50"
                      >
                        {copiedLog ? <Check className="h-3 w-3 text-sage" /> : <Copy className="h-3 w-3" />}
                        {copiedLog ? 'Copied!' : 'Copy Log'}
                      </button>
                      <button
                        type="button"
                        disabled={!logData?.logs || diagnosing || killSwitchActive}
                        onClick={handleDiagnoseLog}
                        className="inline-flex items-center gap-1 rounded bg-terracotta px-2.5 py-1 font-telemetry text-[10px] font-bold uppercase text-shweta hover:opacity-90 disabled:opacity-50"
                      >
                        {diagnosing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Wrench className="h-3 w-3" />}
                        {diagnosing ? 'Diagnosing...' : 'Diagnose & Propose Fix'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveLogBuild(null);
                          setLogData(null);
                          setDiagnosis(null);
                        }}
                        className="rounded border border-rudraksha/25 bg-shweta p-1 text-masi hover:border-terracotta"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {loadingLogs ? (
                    <div className="flex items-center gap-2 py-4 font-telemetry text-xs text-rudraksha">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Fetching logs from Google Cloud Logging...
                    </div>
                  ) : (
                    <pre className="max-h-60 overflow-auto whitespace-pre-wrap rounded border border-rudraksha/20 bg-masi p-3 font-telemetry text-[11px] text-shweta">
                      {logData?.logs || 'No log lines returned yet. Tap View Log again in a few seconds.'}
                    </pre>
                  )}

                  {diagnosis && (
                    <div className="rounded border border-sage/40 bg-shweta p-3 text-xs space-y-2">
                      <div className="font-telemetry text-[11px] font-bold uppercase text-sage">
                        Diagnosis &amp; Proposed Fix
                      </div>
                      <div className="text-masi">
                        <strong>Summary:</strong> {diagnosis.summary}
                      </div>
                      <div className="text-rudraksha">
                        <strong>Root Cause:</strong> {diagnosis.rootCause}
                      </div>
                      {diagnosis.manualSteps && (
                        <div className="text-rudraksha">
                          <strong>Steps:</strong> {diagnosis.manualSteps}
                        </div>
                      )}
                      {diagnosis.suggestedFix && (
                        <div className="rounded border border-rudraksha/20 bg-vibhuti/50 p-2.5 space-y-2">
                          <div className="font-telemetry text-[10px] text-masi">
                            <strong>Patch Target:</strong> {diagnosis.suggestedFix.repo} →{' '}
                            <code>{diagnosis.suggestedFix.branch}</code> ({diagnosis.suggestedFix.path})
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={applyingFix || killSwitchActive}
                              onClick={() => handleApplyFix(diagnosis, true)}
                              className="inline-flex items-center gap-1 rounded bg-masi px-3 py-1.5 font-telemetry text-[10px] font-bold uppercase text-shweta hover:bg-terracotta disabled:opacity-50"
                            >
                              {applyingFix ? <Loader2 className="h-3 w-3 animate-spin" /> : <Rocket className="h-3 w-3" />}
                              Approve, Commit to {diagnosis.suggestedFix.branch} &amp; Rerun
                            </button>
                            <button
                              type="button"
                              disabled={applyingFix || killSwitchActive}
                              onClick={() => handleApplyFix(diagnosis, false)}
                              className="inline-flex items-center gap-1 rounded border border-rudraksha/30 bg-shweta px-3 py-1.5 font-telemetry text-[10px] font-bold uppercase text-masi hover:border-sage disabled:opacity-50"
                            >
                              Commit to Branch Only
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'RUNS' && (
            <div className="space-y-4">
              <div className="rounded border border-sage/35 bg-sage/5 p-3 text-xs text-masi">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-bold">
                    <Bot className="h-4 w-4 text-sage" />
                    Hermes Runner ({hermesJobName})
                  </span>
                  <span className="rounded bg-shweta px-2 py-0.5 font-telemetry text-[10px] text-rudraksha">
                    MCP Bridge: {mcpConfigured ? 'TOKEN ARMED' : 'NOT DEPLOYED YET'}
                  </span>
                </div>
              </div>

              <div className="rounded border border-rudraksha/20 bg-vibhuti/40 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-telemetry text-xs font-bold uppercase text-masi">
                    <Sunrise className="h-4 w-4 text-terracotta" />
                    Morning Report (Max 25 Lines)
                  </div>
                  <div className="flex items-center gap-1.5">
                    {morningReport && (
                      <button
                        type="button"
                        onClick={() => setMorningReport(null)}
                        className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-[10px] font-bold uppercase text-rudraksha hover:border-terracotta hover:text-terracotta"
                      >
                        <X className="h-3 w-3" />
                        Hide
                      </button>
                    )}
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
                </div>
                {morningReport && (
                  <pre className="overflow-x-auto whitespace-pre-wrap rounded border border-rudraksha/20 bg-shweta p-3 font-telemetry text-[11px] text-masi">
                    {morningReport.reportText}
                  </pre>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-telemetry text-xs font-bold uppercase text-rudraksha">
                    Recent Agent Runs ({hermesRuns.length})
                  </div>
                  {hermesRuns.length > 0 && (
                    <div className="flex items-center gap-2">
                      {hermesRuns.length > 5 && (
                        <button
                          type="button"
                          onClick={() => setShowAllRuns((v) => !v)}
                          className="font-telemetry text-[10px] font-bold text-sage hover:underline"
                        >
                          {showAllRuns ? 'Show latest 5' : `Show all (${hermesRuns.length})`}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={pruningRuns}
                        onClick={() => handlePruneRuns('finished')}
                        className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2 py-0.5 font-telemetry text-[10px] font-bold text-rudraksha hover:border-terracotta hover:text-terracotta disabled:opacity-50"
                      >
                        <Trash2 className="h-3 w-3" />
                        Prune Finished
                      </button>
                    </div>
                  )}
                </div>
                {hermesRuns.length === 0 ? (
                  <p className="py-4 text-center font-telemetry text-xs text-rudraksha">
                    No runs yet. Queue a ticket and tap &ldquo;Dispatch to Hermes&rdquo;.
                  </p>
                ) : (
                  (showAllRuns ? hermesRuns : hermesRuns.slice(0, 5)).map((r) => (
                    <div
                      key={r.runId}
                      className="rounded border border-rudraksha/20 bg-shweta p-3 font-telemetry text-[11px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-masi">
                          {r.runId} • {r.ticketId} ({r.project})
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-vibhuti px-2 py-0.5 text-[10px] uppercase text-rudraksha">
                            {r.status}
                          </span>
                          <button
                            type="button"
                            onClick={() => handlePruneRuns('single', r.runId)}
                            title="Archive / dismiss this run"
                            className="rounded p-0.5 text-rudraksha/70 hover:bg-vibhuti hover:text-terracotta"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <div className="mt-1 text-rudraksha">{r.title}</div>
                      {r.notes && <div className="mt-1 text-[10px] text-masi">{r.notes}</div>}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'DEPLOY' && (
            <div className="space-y-4">
              <div className="rounded border border-sage/35 bg-sage/5 p-3 text-xs text-masi">
                <div className="flex items-center gap-1.5 font-bold">
                  <Rocket className="h-4 w-4 text-sage" />
                  1-Tap Cloud Build Deployments (Zero Cloud Shell)
                </div>
                <p className="mt-1 text-rudraksha">
                  Triggers Google Cloud Build directly from Yantra Command with a clean-build gate before deploying to Cloud Run. Inspect logs, copy them, or run Diagnose &amp; Fix right here without opening GCP Console.
                </p>
                <label className="mt-2.5 flex cursor-pointer items-center gap-2 rounded border border-rudraksha/20 bg-shweta px-2.5 py-1.5 font-telemetry text-[11px] text-masi">
                  <input
                    type="checkbox"
                    checked={autoHealEnabled}
                    onChange={(e) => setAutoHealEnabled(e.target.checked)}
                  />
                  <span>
                    <strong>Autonomous Self-Heal</strong> (Night / Offline mode — OFF by default; auto-commits fix to <code>agent/*</code> &amp; retries up to 3x)
                  </span>
                </label>
                <label className="mt-2 flex cursor-pointer items-center gap-2 rounded border border-rudraksha/20 bg-shweta px-2.5 py-1.5 font-telemetry text-[11px] text-masi">
                  <input
                    type="checkbox"
                    checked={pruneOldImages}
                    onChange={(e) => setPruneOldImages(e.target.checked)}
                  />
                  <span>
                    <strong>Auto-Prune Artifact Registry</strong> (ON by default — deletes old container images after deploy, keeping last 2 to stay under 0.5 GB free tier)
                  </span>
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="flex flex-col justify-between rounded border border-rudraksha/20 bg-shweta p-3">
                  <div>
                    <div className="font-telemetry text-xs font-bold text-masi">1. Yantra Command</div>
                    <p className="mt-1 text-[11px] text-rudraksha">
                      Runs <code>npm ci &amp;&amp; npm run build</code> and deploys <code>yantra-command</code>.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={deployingTarget !== null || killSwitchActive || isTargetActive('command')}
                    onClick={() => handleTriggerDeploy('command')}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded bg-masi px-3 py-2 font-telemetry text-[11px] font-bold uppercase text-shweta hover:bg-terracotta disabled:opacity-50"
                  >
                    {deployingTarget === 'command' || isTargetActive('command') ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Rocket className="h-3.5 w-3.5" />}
                    {isTargetActive('command') ? 'Build In Progress' : 'Deploy Command'}
                  </button>
                </div>

                <div className="flex flex-col justify-between rounded border border-rudraksha/20 bg-shweta p-3">
                  <div>
                    <div className="font-telemetry text-xs font-bold text-masi">2. Arm MCP + Hermes</div>
                    <p className="mt-1 text-[11px] text-rudraksha">
                      Auto-arms <code>YANTRA_MCP_TOKEN</code> and deploys <code>yantra-hermes-runner</code>.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={deployingTarget !== null || killSwitchActive || isTargetActive('hermes')}
                    onClick={() => handleTriggerDeploy('hermes')}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded bg-masi px-3 py-2 font-telemetry text-[11px] font-bold uppercase text-shweta hover:bg-terracotta disabled:opacity-50"
                  >
                    {deployingTarget === 'hermes' || isTargetActive('hermes') ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bot className="h-3.5 w-3.5" />}
                    {isTargetActive('hermes') ? 'Build In Progress' : 'Deploy Hermes'}
                  </button>
                </div>

                <div className="flex flex-col justify-between rounded border border-rudraksha/20 bg-shweta p-3">
                  <div>
                    <div className="font-telemetry text-xs font-bold text-masi">3. Python Worker</div>
                    <p className="mt-1 text-[11px] text-rudraksha">
                      Redeploys <code>yantra-python-worker</code> from <code>/worker</code>.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={deployingTarget !== null || killSwitchActive || isTargetActive('python-worker')}
                    onClick={() => handleTriggerDeploy('python-worker')}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded border border-rudraksha/30 bg-vibhuti px-3 py-2 font-telemetry text-[11px] font-bold uppercase text-masi hover:border-terracotta disabled:opacity-50"
                  >
                    {deployingTarget === 'python-worker' || isTargetActive('python-worker') ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                    {isTargetActive('python-worker') ? 'Build In Progress' : 'Deploy Worker'}
                  </button>
                </div>

                <div className="flex flex-col justify-between rounded border border-rudraksha/20 bg-shweta p-3">
                  <div>
                    <div className="font-telemetry text-xs font-bold text-masi">4. Claude SDK Runner</div>
                    <p className="mt-1 text-[11px] text-rudraksha">
                      Deploys <code>yantra-claude-runner</code> (Claude Pro OAuth Maker/Checker).
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={deployingTarget !== null || killSwitchActive || isTargetActive('claude-runner')}
                    onClick={() => handleTriggerDeploy('claude-runner')}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded bg-masi px-3 py-2 font-telemetry text-[11px] font-bold uppercase text-shweta hover:bg-terracotta disabled:opacity-50"
                  >
                    {deployingTarget === 'claude-runner' || isTargetActive('claude-runner') ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bot className="h-3.5 w-3.5" />}
                    {isTargetActive('claude-runner') ? 'Build In Progress' : 'Deploy Claude SDK'}
                  </button>
                </div>

                <div className="flex flex-col justify-between rounded border border-rudraksha/20 bg-shweta p-3">
                  <div>
                    <div className="font-telemetry text-xs font-bold text-masi">5. Goose Runner</div>
                    <p className="mt-1 text-[11px] text-rudraksha">
                      Deploys <code>yantra-goose-runner</code> (AAIF Goose via OpenRouter).
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={deployingTarget !== null || killSwitchActive || isTargetActive('goose-runner')}
                    onClick={() => handleTriggerDeploy('goose-runner')}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded bg-masi px-3 py-2 font-telemetry text-[11px] font-bold uppercase text-shweta hover:bg-terracotta disabled:opacity-50"
                  >
                    {deployingTarget === 'goose-runner' || isTargetActive('goose-runner') ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bot className="h-3.5 w-3.5" />}
                    {isTargetActive('goose-runner') ? 'Build In Progress' : 'Deploy Goose'}
                  </button>
                </div>
              </div>

              {/* In-App Build Log Viewer (Pinned Above List for Immediate Visibility) */}
              {activeLogBuild && (
                <div className="rounded-lg border border-rudraksha/30 bg-vibhuti/60 p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-telemetry text-xs font-bold text-masi">
                      <Terminal className="h-4 w-4 text-terracotta" />
                      Build Log: {activeLogBuild.target} ({activeLogBuild.buildId.slice(0, 8)})
                      {logData && (
                        <span className="rounded bg-shweta px-1.5 py-0.5 text-[10px] text-rudraksha">
                          {logData.status} • {logData.lineCount} lines
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={loadingLogs}
                        onClick={() => handleViewBuildLogs(activeLogBuild)}
                        className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2.5 py-1 font-telemetry text-[10px] font-bold text-masi hover:border-sage disabled:opacity-50"
                      >
                        <RefreshCw className={`h-3 w-3 ${loadingLogs ? 'animate-spin' : ''}`} />
                        Refresh Log
                      </button>
                      <button
                        type="button"
                        disabled={!logData?.logs}
                        onClick={handleCopyLogs}
                        className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2.5 py-1 font-telemetry text-[10px] font-bold text-masi hover:border-sage disabled:opacity-50"
                      >
                        {copiedLog ? <Check className="h-3 w-3 text-sage" /> : <Copy className="h-3 w-3" />}
                        {copiedLog ? 'Copied!' : 'Copy Log'}
                      </button>
                      <button
                        type="button"
                        disabled={!logData?.logs || diagnosing || killSwitchActive}
                        onClick={handleDiagnoseLog}
                        className="inline-flex items-center gap-1 rounded bg-terracotta px-2.5 py-1 font-telemetry text-[10px] font-bold uppercase text-shweta hover:opacity-90 disabled:opacity-50"
                      >
                        {diagnosing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Wrench className="h-3 w-3" />}
                        {diagnosing ? 'Diagnosing...' : 'Diagnose & Propose Fix'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveLogBuild(null);
                          setLogData(null);
                          setDiagnosis(null);
                        }}
                        className="rounded border border-rudraksha/25 bg-shweta p-1 text-masi hover:border-terracotta"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {loadingLogs ? (
                    <div className="flex items-center gap-2 py-4 font-telemetry text-xs text-rudraksha">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Fetching live status and logs from Google Cloud Build...
                    </div>
                  ) : (
                    <pre className="max-h-60 overflow-auto whitespace-pre-wrap rounded border border-rudraksha/20 bg-masi p-3 font-telemetry text-[11px] text-shweta">
                      {logData?.logs ||
                        (logData?.stepSummary
                          ? `[Build ${logData.status} — streaming logs not yet flushed to GCS]\n\n${logData.stepSummary}\n\nTap "Refresh Log" in 10–15 seconds for full output.`
                          : `Build status: ${logData?.status || activeLogBuild.status}. No log lines returned yet—tap "Refresh Log" in a few seconds.`)}
                    </pre>
                  )}

                  {diagnosis && (
                    <div className="rounded border border-sage/40 bg-shweta p-3 text-xs space-y-2">
                      <div className="font-telemetry text-[11px] font-bold uppercase text-sage">
                        Diagnosis &amp; Proposed Fix
                      </div>
                      <div className="text-masi">
                        <strong>Summary:</strong> {diagnosis.summary}
                      </div>
                      <div className="text-rudraksha">
                        <strong>Root Cause:</strong> {diagnosis.rootCause}
                      </div>
                      {diagnosis.manualSteps && (
                        <div className="text-rudraksha">
                          <strong>Steps:</strong> {diagnosis.manualSteps}
                        </div>
                      )}
                      {diagnosis.suggestedFix && (
                        <div className="rounded border border-rudraksha/20 bg-vibhuti/50 p-2.5 space-y-2">
                          <div className="font-telemetry text-[10px] text-masi">
                            <strong>Patch Target:</strong> {diagnosis.suggestedFix.repo} →{' '}
                            <code>{diagnosis.suggestedFix.branch}</code> ({diagnosis.suggestedFix.path})
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={applyingFix || killSwitchActive}
                              onClick={() => handleApplyFix(diagnosis, true)}
                              className="inline-flex items-center gap-1 rounded bg-masi px-3 py-1.5 font-telemetry text-[10px] font-bold uppercase text-shweta hover:bg-terracotta disabled:opacity-50"
                            >
                              {applyingFix ? <Loader2 className="h-3 w-3 animate-spin" /> : <Rocket className="h-3 w-3" />}
                              Approve, Commit to {diagnosis.suggestedFix.branch} &amp; Rerun
                            </button>
                            <button
                              type="button"
                              disabled={applyingFix || killSwitchActive}
                              onClick={() => handleApplyFix(diagnosis, false)}
                              className="inline-flex items-center gap-1 rounded border border-rudraksha/30 bg-shweta px-3 py-1.5 font-telemetry text-[10px] font-bold uppercase text-masi hover:border-sage disabled:opacity-50"
                            >
                              Commit to Branch Only
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-telemetry text-xs font-bold uppercase text-rudraksha">
                    Recent Cloud Build Deployments ({deploys.length})
                  </div>
                  {deploys.length > 0 && (
                    <div className="flex items-center gap-2">
                      {deploys.length > 5 && (
                        <button
                          type="button"
                          onClick={() => setShowAllDeploys((v) => !v)}
                          className="font-telemetry text-[10px] font-bold text-sage hover:underline"
                        >
                          {showAllDeploys ? 'Show latest 5' : `Show all (${deploys.length})`}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={pruningDeploys}
                        onClick={() => handlePruneDeploys('finished')}
                        className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2 py-0.5 font-telemetry text-[10px] font-bold text-rudraksha hover:border-terracotta hover:text-terracotta disabled:opacity-50"
                      >
                        <Trash2 className="h-3 w-3" />
                        Prune Finished
                      </button>
                    </div>
                  )}
                </div>
                {deploys.length === 0 ? (
                  <p className="py-4 text-center font-telemetry text-xs text-rudraksha">
                    No Cloud Build deploys triggered yet.
                  </p>
                ) : (
                  (showAllDeploys ? deploys : deploys.slice(0, 5)).map((d) => {
                    const isActive = ['QUEUED', 'WORKING'].includes(String(d.status || '').toUpperCase());
                    return (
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
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleViewBuildLogs(d)}
                            className="inline-flex items-center gap-1 rounded bg-masi px-2 py-0.5 text-[10px] font-bold text-shweta hover:bg-terracotta"
                          >
                            <Terminal className="h-3 w-3" />
                            View Log
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRefreshBuildStatus(d.buildId)}
                            className="rounded border border-rudraksha/25 px-2 py-0.5 text-[10px] text-masi hover:border-sage"
                          >
                            Status
                          </button>
                          {d.logUrl && (
                            <a
                              href={d.logUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-sage hover:underline"
                              title="Open in GCP Console"
                            >
                              GCP <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                          {isActive ? (
                            <button
                              type="button"
                              disabled={cancellingBuildId === d.buildId}
                              onClick={() => handleCancelBuild(d.buildId)}
                              className="inline-flex items-center gap-1 rounded border border-terracotta/50 bg-terracotta/10 px-2 py-0.5 text-[10px] font-bold text-terracotta hover:bg-terracotta hover:text-shweta disabled:opacity-50"
                            >
                              {cancellingBuildId === d.buildId ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />}
                              Cancel
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handlePruneDeploys('single', d.buildId)}
                              title="Archive / dismiss this deploy"
                              className="rounded p-0.5 text-rudraksha/70 hover:bg-vibhuti hover:text-terracotta"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
