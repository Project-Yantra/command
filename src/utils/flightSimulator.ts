import { JobRecord, RouteOption } from '../types/command';

export interface RouteWaypoint {
  key: string;
  label: string;
  shortLabel: string;
  durationSec: number;
  logMessage: (job: JobRecord) => string;
}

export type FlightPhaseStatus = 'PENDING' | 'HOLDING' | 'IN_FLIGHT' | 'PAUSED' | 'LANDED' | 'ABORTED';

export interface FlightTelemetry {
  jobId: string;
  projectId: string;
  callsign: string;
  route: RouteOption;
  status: FlightPhaseStatus;
  holdingReason?: string;
  waypoints: RouteWaypoint[];
  currentStepIndex: number;
  stepProgressPct: number;
  elapsedSec: number;
  etaSec: number;
  completedStepDurations: Record<number, number>;
  logs: Array<{ ts: string; step: string; text: string }>;
  radarAngleDeg: number;
  radarRadiusPct: number;
}

export function getWaypointsForRoute(route: RouteOption): RouteWaypoint[] {
  if (route === 'GH_ACTIONS') {
    return [
      {
        key: 'packet',
        label: 'Run Packet',
        shortLabel: 'Packet',
        durationSec: 2,
        logMessage: (j) => `Compiled deterministic Run Packet for ${j.id} (${j.title}).`,
      },
      {
        key: 'webhook',
        label: 'GH Webhook',
        shortLabel: 'Webhook',
        durationSec: 2,
        logMessage: (j) => `Dispatched repository_dispatch to GitHub Actions (7 GB RAM, $0).`,
      },
      {
        key: 'runner',
        label: 'Typst / CI Runner',
        shortLabel: 'CI Runner',
        durationSec: 4,
        logMessage: (j) => `Building artifact & running typecheck inside clean Ubuntu runner.`,
      },
      {
        key: 'lint',
        label: '0-Drift Lint',
        shortLabel: '0-Drift',
        durationSec: 2,
        logMessage: () => `Sutra Dhyan typography & mineral token linter: 0 drift PASS.`,
      },
      {
        key: 'landed',
        label: 'Landed',
        shortLabel: 'Landed',
        durationSec: 1,
        logMessage: (j) => `Published verified artifact to Shelf & updated ${j.projectId} CHANGELOG.`,
      },
    ];
  }

  if (route === 'GOOGLE_DIRECT' || route === 'OPENROUTER_FALLBACK') {
    const apiName = route === 'GOOGLE_DIRECT' ? 'Google AI Studio Ops Key' : 'OpenRouter Fallback';
    return [
      {
        key: 'packet',
        label: 'Run Packet',
        shortLabel: 'Packet',
        durationSec: 2,
        logMessage: (j) => `Packed <4k Project Brain + SDK contracts for ${j.id}.`,
      },
      {
        key: 'api',
        label: route === 'GOOGLE_DIRECT' ? 'Kosh API' : 'OpenRouter API',
        shortLabel: route === 'GOOGLE_DIRECT' ? 'Kosh API' : 'OR API',
        durationSec: 2,
        logMessage: (j) =>
          `Connected via ${apiName}${j.zdrEnforced ? ' (ZDR provider.zdr: true enforced)' : ''}.`,
      },
      {
        key: 'inference',
        label: 'Model Inference',
        shortLabel: 'Inference',
        durationSec: 4,
        logMessage: (j) => `Executing ${j.modelLabel} — streaming structured diff & output.`,
      },
      {
        key: 'verify',
        label: 'Verify Output',
        shortLabel: 'Verify',
        durationSec: 2,
        logMessage: (j) => `Mudra meter verified ($${j.estimatedCostUsd.toFixed(2)}); schema check PASS.`,
      },
      {
        key: 'landed',
        label: 'Landed',
        shortLabel: 'Landed',
        durationSec: 1,
        logMessage: (j) => `Output archived & linked Register items ready for closure.`,
      },
    ];
  }

  // Default: ULTRA_QUEUE (Antigravity Drive Queue)
  return [
    {
      key: 'packet',
      label: 'Run Packet',
      shortLabel: 'Packet',
      durationSec: 2,
      logMessage: (j) => `Compiled Run Packet (.md) with ${j.attachedTileIds.length} Yantra SDK contracts.`,
    },
    {
      key: 'drive',
      label: 'Drive Queue',
      shortLabel: 'Drive Q',
      durationSec: 2,
      logMessage: (j) => `Dropped packet to /Yantra_Command/Queue/${j.projectId}/${j.id}.md.`,
    },
    {
      key: 'pickup',
      label: 'AGY Pickup',
      shortLabel: 'AGY Pick',
      durationSec: 3,
      logMessage: (j) => `Antigravity Ultra agent acquired lock ($0 API) & spun up Linux sandbox.`,
    },
    {
      key: 'edit',
      label: 'Repo & Edit',
      shortLabel: 'Repo Edit',
      durationSec: 5,
      logMessage: (j) =>
        `Calling MCP github.create_branch -> wiring ${
          j.bundledRetrofitSeam ? j.bundledRetrofitSeam : 'task implementation'
        }.`,
    },
    {
      key: 'verify',
      label: 'Verify & PR',
      shortLabel: 'PR & Lint',
      durationSec: 3,
      logMessage: () => `npm run typecheck PASS • opened agent/* PR with 0-drift verification.`,
    },
    {
      key: 'landed',
      label: 'Landed',
      shortLabel: 'Landed',
      durationSec: 1,
      logMessage: (j) => `Moved packet to /Done/, attached PR artifact & updated CHANGELOG.`,
    },
  ];
}

export function totalRouteDuration(waypoints: RouteWaypoint[]): number {
  return waypoints.reduce((sum, w) => sum + w.durationSec, 0);
}

export function createFlightFromJob(job: JobRecord, indexSeed: number): FlightTelemetry {
  const waypoints = getWaypointsForRoute(job.route);
  const totalSec = totalRouteDuration(waypoints);
  const isAlreadyDone = job.status === 'COMPLETED';
  const isOfflinePending = job.status === 'PENDING_SYNC';

  const nowTs = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const angles = [35, 145, 255, 315, 85, 200];
  const angle = angles[indexSeed % angles.length];

  return {
    jobId: job.id,
    projectId: job.projectId,
    callsign: `${job.projectId.slice(0, 3).toUpperCase()}-${job.id.replace('JOB-', '')}`,
    route: job.route,
    status: isAlreadyDone ? 'LANDED' : isOfflinePending ? 'PENDING' : 'PENDING',
    waypoints,
    currentStepIndex: isAlreadyDone ? waypoints.length - 1 : 0,
    stepProgressPct: isAlreadyDone ? 100 : 0,
    elapsedSec: isAlreadyDone ? totalSec : 0,
    etaSec: isAlreadyDone ? 0 : totalSec,
    completedStepDurations: isAlreadyDone
      ? Object.fromEntries(waypoints.map((w, i) => [i, w.durationSec]))
      : {},
    logs: [
      {
        ts: nowTs,
        step: isAlreadyDone ? 'Landed' : 'Standby',
        text: isAlreadyDone
          ? `Flight ${job.id} landed cleanly. Artifacts archived.`
          : isOfflinePending
          ? `Held in Offline Outbox (Flight Mode). Waiting for Sync Now.`
          : `Flight ${job.id} queued on ${job.agentLabel}. Ready for launch.`,
      },
    ],
    radarAngleDeg: angle,
    radarRadiusPct: isAlreadyDone ? 14 : 78,
  };
}

export function formatEta(sec: number): string {
  if (sec <= 0) return '0s';
  if (sec < 60) return `${Math.ceil(sec)}s`;
  const m = Math.floor(sec / 60);
  const s = Math.ceil(sec % 60);
  return `${m}m ${s}s`;
}
