import React, { useEffect, useState } from 'react';
import {
  CloudDeployRecord,
  createFactoryTicket,
  DeployTarget,
  dispatchHermesRun,
  FactoryTicket,
  generateMorningReport,
  getCloudDeployStatus,
  HermesRunSummary,
  listCloudDeploys,
  listFactoryTickets,
  listHermesRuns,
  listRegisteredAgents,
  MorningReportResponse,
  registerAgent,
  RegisteredAgent,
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
  const [savingTicket, setSavingTicket] = useState(false);

  // Runs & Morning Report
  const [hermesRuns, setHermesRuns] = useState<HermesRunSummary[]>([]);
  const [hermesJobName, setHermesJobName] = useState('yantra-hermes-runner');
  const [mcpConfigured, setMcpConfigured] = useState(false);
  const [dispatchingTicketId, setDispatchingTicketId] = useState<string | null>(null);
  const [morningReport, setMorningReport] = useState<MorningReportResponse | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);

  // 1-Tap Deploy
  const [deploys, setDeploys] = useState<CloudDeployRecord[]>([]);
  const [deployingTarget, setDeployingTarget] = useState<DeployTarget | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [aRes, tRes, hRes, dRes] = await Promise.all([
        listRegisteredAgents(),
        listFactoryTickets(),
        listHermesRuns(),
        listCloudDeploys(),
      ]);
      setAgents(aRes.agents || []);
      setTickets(tRes.tickets || []);
      setHermesRuns(hRes.runs || []);
      setHermesJobName(hRes.hermesJobName || 'yantra-hermes-runner');
      setMcpConfigured(Boolean(hRes.mcpConfigured));
      setDeploys(dRes.deploys || []);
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
      const res = await triggerCloudDeploy({ target, branch: 'main' });
      setNotice(res.notice || `Cloud Build started (${res.deploy.buildId}) for ${target}.`);
      const dRes = await listCloudDeploys();
      setDeploys(dRes.deploys || []);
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
                    No tickets queued yet.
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

              <div className="space-y-2">
                <div className="font-telemetry text-xs font-bold uppercase text-rudraksha">
                  Recent Agent Runs
                </div>
                {hermesRuns.length === 0 ? (
                  <p className="py-4 text-center font-telemetry text-xs text-rudraksha">
                    No runs yet. Queue a ticket and tap &ldquo;Dispatch to Hermes&rdquo;.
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

          {tab === 'DEPLOY' && (
            <div className="space-y-4">
              <div className="rounded border border-sage/35 bg-sage/5 p-3 text-xs text-masi">
                <div className="flex items-center gap-1.5 font-bold">
                  <Rocket className="h-4 w-4 text-sage" />
                  1-Tap Cloud Build Deployments (Zero Cloud Shell)
                </div>
                <p className="mt-1 text-rudraksha">
                  Triggers Google Cloud Build directly from Yantra Command with a clean-build gate before deploying to Cloud Run.
                </p>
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
                    disabled={deployingTarget !== null || killSwitchActive}
                    onClick={() => handleTriggerDeploy('command')}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded bg-masi px-3 py-2 font-telemetry text-[11px] font-bold uppercase text-shweta hover:bg-terracotta disabled:opacity-50"
                  >
                    {deployingTarget === 'command' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Rocket className="h-3.5 w-3.5" />}
                    Deploy Command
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
                    disabled={deployingTarget !== null || killSwitchActive}
                    onClick={() => handleTriggerDeploy('hermes')}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded bg-masi px-3 py-2 font-telemetry text-[11px] font-bold uppercase text-shweta hover:bg-terracotta disabled:opacity-50"
                  >
                    {deployingTarget === 'hermes' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bot className="h-3.5 w-3.5" />}
                    Deploy Hermes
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
                    disabled={deployingTarget !== null || killSwitchActive}
                    onClick={() => handleTriggerDeploy('python-worker')}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded border border-rudraksha/30 bg-vibhuti px-3 py-2 font-telemetry text-[11px] font-bold uppercase text-masi hover:border-terracotta disabled:opacity-50"
                  >
                    {deployingTarget === 'python-worker' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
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
                    No Cloud Build deploys triggered yet.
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
        </div>
      </div>
    </div>
  );
};
