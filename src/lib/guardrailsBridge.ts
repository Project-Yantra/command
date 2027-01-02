/**
 * Yantra Command — Stage 5A Agent Guardrails & Software Factory Client (v2.9.0)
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
  secretScannerEnabled: boolean;
  branchOnlyEnforced: boolean;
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
  status: 'queued' | 'running' | 'passed' | 'parked';
  createdAt: string;
}

export interface FreshReviewResult {
  ok: boolean;
  verdict: 'PASS' | 'FAIL';
  model: string;
  findings: string;
}

async function guardrailsFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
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
    throw new Error(`Guardrails error: ${detail}`);
  }

  return res.json();
}

export function getGuardrailsStatus(): Promise<GuardrailsStatus> {
  return guardrailsFetch('/api/guardrails/status', { method: 'GET' });
}

export function toggleKillSwitch(stopAll: boolean, reason = ''): Promise<GuardrailsStatus> {
  return guardrailsFetch('/api/guardrails/stop', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ stopAll, reason }),
  });
}

export function updateToolPolicy(policy: Partial<ToolPolicyConfig>): Promise<GuardrailsStatus> {
  return guardrailsFetch('/api/guardrails/policy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ policy }),
  });
}

export function listAuditLog(): Promise<{ ok: boolean; entries: AuditLogEntry[] }> {
  return guardrailsFetch('/api/guardrails/audit', { method: 'GET' });
}

export function listFactoryTickets(project = ''): Promise<{ ok: boolean; tickets: FactoryTicket[] }> {
  const qs = project ? `?project=${encodeURIComponent(project)}` : '';
  return guardrailsFetch(`/api/factory/tickets${qs}`, { method: 'GET' });
}

export function createFactoryTicket(params: {
  project: string;
  title: string;
  outcome: string;
  constraints: string;
  verify: string;
  budget: string;
}): Promise<{ ok: boolean; ticket: FactoryTicket }> {
  return guardrailsFetch('/api/factory/tickets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export function runFreshReviewer(params: {
  ticketSummary: string;
  diffText: string;
}): Promise<FreshReviewResult> {
  return guardrailsFetch('/api/factory/review', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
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

export function dispatchHermesRun(ticketId: string): Promise<{
  ok: boolean;
  run: HermesRunSummary;
  notice?: string;
}> {
  return guardrailsFetch('/api/hermes/run', {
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
  return guardrailsFetch('/api/hermes/runs', { method: 'GET' });
}

export function generateMorningReport(): Promise<MorningReportResponse> {
  return guardrailsFetch('/api/factory/morning-report', { method: 'POST' });
}

export type DeployTarget = 'command' | 'hermes' | 'python-worker';

export interface CloudDeployRecord {
  buildId: string;
  target: DeployTarget;
  branch: string;
  status: string;
  logUrl: string;
  createdAt: string;
}

export function triggerCloudDeploy(params: {
  target: DeployTarget;
  branch?: string;
}): Promise<{
  ok: boolean;
  deploy: CloudDeployRecord;
  notice?: string;
}> {
  return guardrailsFetch('/api/deploy/trigger', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

export function listCloudDeploys(): Promise<{
  ok: boolean;
  deploys: CloudDeployRecord[];
}> {
  return guardrailsFetch('/api/deploy/list', { method: 'GET' });
}

export function getCloudDeployStatus(buildId: string): Promise<{
  ok: boolean;
  buildId: string;
  status: string;
  logUrl: string;
}> {
  return guardrailsFetch(`/api/deploy/status/${encodeURIComponent(buildId)}`, {
    method: 'GET',
  });
}
