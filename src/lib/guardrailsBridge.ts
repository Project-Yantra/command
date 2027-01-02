/**
 * Yantra Command — Guardrails, Cascading Policies, Agents & Cloud Deploy Client
 */

export interface ToolPolicyConfig {
  readMemoryAndRepo: 'ALLOW' | 'ASK' | 'DENY';
  dispatchWorker: 'ALLOW' | 'ASK' | 'DENY';
  commitAgentBranch: 'ALLOW' | 'ASK' | 'DENY';
  pushMainBranch: 'DENY';
}

export interface GuardrailsStatus {
  ok: boolean;
  stopAll: boolean;
  stopReason: string;
  updatedAt: string | null;
  policy: ToolPolicyConfig;
  agentOverrides: Record<string, Partial<ToolPolicyConfig>>;
  projectOverrides: Record<string, Partial<ToolPolicyConfig>>;
  autoHealOnFailure: boolean;
  autoHealMaxRetries: number;
  secretScannerEnabled: boolean;
  branchOnlyEnforced: boolean;
}

export interface RegisteredAgent {
  id: string;
  name: string;
  runtime: 'cloud-run-job' | 'mcp-external' | 'builtin';
  description: string;
  jobName?: string;
  enabled: boolean;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  status: 'ALLOWED' | 'BLOCKED' | 'INFO';
  detail: string;
  createdAt: string;
}

export interface FactoryTicket {
  ticketId: string;
  project: string;
  title: string;
  outcome: string;
  constraints: string;
  verify: string;
  budget: string;
  providerBucket?: 'ultra' | 'openrouter';
  status: 'queued' | 'running' | 'passed' | 'parked';
  archived?: boolean;
  archivedAt?: string;
  createdAt: string;
}

export interface FreshReviewResult {
  ok: boolean;
  verdict: 'PASS' | 'FAIL';
  model: string;
  findings: string;
}

export interface HermesRunSummary {
  runId: string;
  ticketId: string;
  project: string;
  title: string;
  status: 'queued' | 'running' | 'completed' | 'parked' | 'failed';
  notes: string;
  executionName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MorningReportResponse {
  ok: boolean;
  generatedAt: string;
  reportText: string;
  stats: {
    ticketsTotal: number;
    parkedCount: number;
    hermesRuns: number;
    workerJobs: number;
    blockedEvents: number;
  };
}

export type DeployTarget = 'command' | 'hermes' | 'python-worker' | 'claude-runner' | 'goose-runner';

export interface CloudDeployRecord {
  buildId: string;
  target: DeployTarget;
  branch: string;
  status: string;
  logUrl: string;
  autoHeal?: boolean;
  retryAttempt?: number;
  createdAt: string;
}

export interface DeployLogsResponse {
  ok: boolean;
  buildId: string;
  status: string;
  logUrl: string;
  source: 'cloud-logging' | 'gcs-bucket' | 'empty';
  lineCount: number;
  logs: string;
  stepSummary?: string;
}

export interface DeploySuggestedFix {
  repo: string;
  branch: string;
  path: string;
  content: string;
  message: string;
}

export interface DeployDiagnosisResult {
  ok: boolean;
  buildId: string;
  summary: string;
  rootCause: string;
  manualSteps: string;
  suggestedFix: DeploySuggestedFix | null;
}

async function controlFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  headers.set('X-Requested-With', 'XMLHttpRequest');

  const res = await fetch(url, {
    ...init,
    credentials: 'include',
    redirect: 'manual',
    headers,
  });

  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      detail = errBody?.detail || errBody?.error || detail;
    } catch {
      // ignore
    }
    throw new Error(`Control Plane error: ${detail}`);
  }

  return res.json();
}

export function getGuardrailsStatus(): Promise<GuardrailsStatus> {
  return controlFetch('/api/guardrails/status', { method: 'GET' });
}

export function toggleKillSwitch(stopAll: boolean, reason = ''): Promise<GuardrailsStatus> {
  return controlFetch('/api/guardrails/stop', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ stopAll, reason }),
  });
}

export function updateToolPolicy(params: {
  policy: Partial<ToolPolicyConfig>;
  scope?: 'global' | 'agent' | 'project';
  scopeKey?: string;
}): Promise<GuardrailsStatus> {
  return controlFetch('/api/guardrails/policy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export function listRegisteredAgents(): Promise<{ ok: boolean; agents: RegisteredAgent[] }> {
  return controlFetch('/api/agents', { method: 'GET' });
}

export function registerAgent(params: {
  id: string;
  name: string;
  runtime: 'cloud-run-job' | 'mcp-external' | 'builtin';
  description: string;
  jobName?: string;
}): Promise<{ ok: boolean; agent: RegisteredAgent }> {
  return controlFetch('/api/agents', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export function listAuditLog(): Promise<{ ok: boolean; entries: AuditLogEntry[] }> {
  return controlFetch('/api/guardrails/audit', { method: 'GET' });
}

export function listFactoryTickets(
  project = '',
  includeArchived = false
): Promise<{ ok: boolean; tickets: FactoryTicket[] }> {
  const params = new URLSearchParams();
  if (project) params.set('project', project);
  if (includeArchived) params.set('includeArchived', 'true');
  const qs = params.toString() ? `?${params.toString()}` : '';
  return controlFetch(`/api/factory/tickets${qs}`, { method: 'GET' });
}

export function createFactoryTicket(params: {
  project: string;
  title: string;
  outcome: string;
  constraints: string;
  verify: string;
  budget: string;
  providerBucket?: 'ultra' | 'openrouter';
}): Promise<{ ok: boolean; ticket: FactoryTicket }> {
  return controlFetch('/api/factory/tickets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export function runFreshReviewer(params: {
  ticketSummary: string;
  diffText: string;
}): Promise<FreshReviewResult> {
  return controlFetch('/api/factory/review', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export function dispatchHermesRun(ticketId: string): Promise<{
  ok: boolean;
  run: HermesRunSummary;
  notice?: string;
}> {
  return controlFetch('/api/hermes/run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticketId }),
  });
}

export function listHermesRuns(): Promise<{
  ok: boolean;
  hermesJobName: string;
  mcpConfigured: boolean;
  runs: HermesRunSummary[];
}> {
  return controlFetch('/api/hermes/runs', { method: 'GET' });
}

export function generateMorningReport(): Promise<MorningReportResponse> {
  return controlFetch('/api/factory/morning-report', { method: 'POST' });
}

export function updateAutoHealConfig(params: {
  autoHealOnFailure: boolean;
  autoHealMaxRetries?: number;
}): Promise<GuardrailsStatus> {
  return controlFetch('/api/guardrails/auto-heal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export function triggerCloudDeploy(params: {
  target: DeployTarget;
  branch?: string;
  autoHeal?: boolean;
  retryAttempt?: number;
  pruneOldImages?: boolean;
}): Promise<{
  ok: boolean;
  deploy: CloudDeployRecord;
  notice?: string;
}> {
  return controlFetch('/api/deploy/trigger', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export function listCloudDeploys(): Promise<{
  ok: boolean;
  deploys: CloudDeployRecord[];
}> {
  return controlFetch('/api/deploy/list', { method: 'GET' });
}

export function getCloudDeployStatus(buildId: string): Promise<{
  ok: boolean;
  buildId: string;
  status: string;
  logUrl: string;
}> {
  return controlFetch(`/api/deploy/status/${encodeURIComponent(buildId)}`, {
    method: 'GET',
  });
}

export function fetchCloudDeployLogs(buildId: string): Promise<DeployLogsResponse> {
  return controlFetch(`/api/deploy/logs/${encodeURIComponent(buildId)}`, {
    method: 'GET',
  });
}

export function diagnoseDeployFailure(params: {
  buildId: string;
  target: DeployTarget;
  branch: string;
  logs: string;
}): Promise<DeployDiagnosisResult> {
  return controlFetch('/api/deploy/diagnose', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export function applyDeployFixAndRerun(params: {
  buildId: string;
  target: DeployTarget;
  repo: string;
  branch: string;
  path: string;
  content: string;
  message: string;
  rerun: boolean;
  retryAttempt?: number;
}): Promise<{
  ok: boolean;
  commit?: { branch: string; path: string; commitSha: string; commitUrl: string };
  rerunDeploy?: CloudDeployRecord | null;
  notice?: string;
}> {
  return controlFetch('/api/deploy/apply-fix', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export function pruneCloudDeploys(params: {
  mode: 'finished' | 'single';
  buildId?: string;
}): Promise<{ ok: boolean; prunedCount: number }> {
  return controlFetch('/api/deploy/prune', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export function pruneHermesRuns(params: {
  mode: 'finished' | 'single';
  runId?: string;
}): Promise<{ ok: boolean; prunedCount: number }> {
  return controlFetch('/api/hermes/runs/prune', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export function cancelCloudDeploy(buildId: string): Promise<{ ok: boolean; buildId: string; status: string }> {
  return controlFetch(`/api/deploy/cancel/${encodeURIComponent(buildId)}`, { method: 'POST' });
}

export function pruneFactoryTickets(params: {
  mode: 'finished' | 'single';
  ticketId?: string;
}): Promise<{ ok: boolean; prunedCount: number }> {
  return controlFetch('/api/factory/tickets/prune', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export interface UserProfile {
  profileId: string;
  loginEmail: string;
  displayName: string;
  contactEmail: string;
  gitAuthorName: string;
  gitAuthorEmail: string;
  defaultProject: string;
  defaultBucket: 'ultra' | 'openrouter';
  linkedEmails?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export function getUserProfile(): Promise<{ ok: boolean; profile: UserProfile }> {
  return controlFetch('/api/profile', { method: 'GET' });
}

export function updateUserProfile(
  updates: Partial<Pick<UserProfile, 'displayName' | 'contactEmail' | 'gitAuthorName' | 'gitAuthorEmail' | 'defaultProject' | 'defaultBucket'>>
): Promise<{ ok: boolean; profile: UserProfile }> {
  return controlFetch('/api/profile', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
}

export interface MudraQuotasResponse {
  ok: boolean;
  generatedAt: string;
  subscriptions: {
    googleUltra: { label: string; runs5h: number; runs7d: number; windowNote: string };
    claudePro: { label: string; runs5h: number; runs7d: number; windowNote: string };
  };
  apis: {
    geminiApi: { label: string; configured: boolean; runs7d: number };
    openrouter: { label: string; configured: boolean; runs7d: number };
  };
}

export function getMudraQuotas(): Promise<MudraQuotasResponse> {
  return controlFetch('/api/mudra/quotas', { method: 'GET' });
}
