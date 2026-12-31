import React, { useMemo } from 'react';
import { JobRecord, Project } from '../types/command';
import {
  FlightPhaseStatus,
  FlightTelemetry,
  formatEta,
} from '../utils/flightSimulator';
import {
  ArrowLeft,
  CheckCircle2,
  FastForward,
  Lock,
  Pause,
  Play,
  Radar,
  Rocket,
  Square,
  Terminal,
} from 'lucide-react';

interface LiveOpsFloorProps {
  projects: Project[];
  jobs: JobRecord[];
  flights: Record<string, FlightTelemetry>;
  selectedJobId: string | null;
  simSpeed: 1 | 2;
  onSelectJob: (jobId: string) => void;
  onToggleSpeed: () => void;
  onRunParallelDrill: () => void;
  onLaunchJob: (jobId: string) => void;
  onPauseResumeJob: (jobId: string) => void;
  onAbortJob: (jobId: string) => void;
  onBackToDashboard: () => void;
  onOpenProject: (projectId: string) => void;
}

function statusPillClass(status: FlightPhaseStatus): string {
  switch (status) {
    case 'IN_FLIGHT':
      return 'bg-agni text-shweta';
    case 'HOLDING':
      return 'bg-gold/30 text-masi border border-gold';
    case 'PAUSED':
      return 'bg-vibhuti text-rudraksha border border-rudraksha/30';
    case 'LANDED':
      return 'bg-sage text-shweta';
    case 'ABORTED':
      return 'bg-masi/80 text-shweta';
    default:
      return 'bg-gold/15 text-rudraksha border border-gold/40';
  }
}

function statusLabel(status: FlightPhaseStatus): string {
  switch (status) {
    case 'IN_FLIGHT':
      return 'IN-FLIGHT';
    case 'HOLDING':
      return 'HOLDING (LOCK)';
    case 'PAUSED':
      return 'PAUSED';
    case 'LANDED':
      return 'LANDED';
    case 'ABORTED':
      return 'ABORTED';
    default:
      return 'PENDING';
  }
}

export const LiveOpsFloor: React.FC<LiveOpsFloorProps> = ({
  projects,
  jobs,
  flights,
  selectedJobId,
  simSpeed,
  onSelectJob,
  onToggleSpeed,
  onRunParallelDrill,
  onLaunchJob,
  onPauseResumeJob,
  onAbortJob,
  onBackToDashboard,
  onOpenProject,
}) => {
  const flightList = useMemo(() => {
    return jobs
      .map((j) => ({ job: j, flight: flights[j.id] }))
      .filter((x): x is { job: JobRecord; flight: FlightTelemetry } => Boolean(x.flight));
  }, [jobs, flights]);

  const counts = useMemo(() => {
    let pending = 0;
    let inFlight = 0;
    let holding = 0;
    let landed = 0;
    flightList.forEach(({ flight }) => {
      if (flight.status === 'IN_FLIGHT') inFlight += 1;
      else if (flight.status === 'HOLDING') holding += 1;
      else if (flight.status === 'LANDED') landed += 1;
      else if (flight.status === 'PENDING' || flight.status === 'PAUSED') pending += 1;
    });
    return { pending, inFlight, holding, landed };
  }, [flightList]);

  const selectedEntry =
    flightList.find((x) => x.job.id === selectedJobId) || flightList[0] || null;

  return (
    <main className="mx-auto w-full max-w-6xl space-y-4 px-3 py-4 sm:px-5">
      {/* Top ATC / Live Ops Header */}
      <section className="rounded-lg border border-rudraksha/25 bg-shweta p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={onBackToDashboard}
              className="inline-flex items-center gap-1.5 rounded bg-masi px-3 py-1.5 font-telemetry text-[11px] font-bold uppercase text-shweta transition hover:bg-agni"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Dashboard
            </button>
            <div>
              <p className="font-telemetry text-[10px] uppercase tracking-[0.18em] text-sage">
                LIVE OPERATIONS FLOOR • AGENT RADAR &amp; FLIGHT TRACKER
              </p>
              <h1 className="font-serif text-2xl font-semibold text-masi">
                Multi-Agent Flight Board
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onToggleSpeed}
              className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-vibhuti px-2.5 py-1.5 font-telemetry text-xs font-bold text-masi hover:border-sage"
              title="Toggle simulation playback speed"
            >
              <FastForward className="h-3.5 w-3.5 text-sage" />
              {simSpeed}x Speed
            </button>
            <button
              onClick={onRunParallelDrill}
              className="inline-flex items-center gap-1.5 rounded bg-agni px-3.5 py-1.5 font-telemetry text-xs font-bold uppercase tracking-wider text-shweta shadow-sm transition hover:opacity-90"
            >
              <Rocket className="h-3.5 w-3.5" />
              Run 3-Agent Parallel Drill
            </button>
          </div>
        </div>

        {/* Status Summary Counters */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded border border-gold/40 bg-gold/10 px-3 py-2 font-telemetry">
            <div className="text-[10px] uppercase text-rudraksha">Pending / Standby</div>
            <div className="text-lg font-bold text-masi">{counts.pending}</div>
          </div>
          <div className="rounded border border-agni/40 bg-agni/10 px-3 py-2 font-telemetry">
            <div className="text-[10px] uppercase text-agni">In-Flight (Active)</div>
            <div className="text-lg font-bold text-agni">{counts.inFlight}</div>
          </div>
          <div className="rounded border border-rudraksha/25 bg-vibhuti/60 px-3 py-2 font-telemetry">
            <div className="text-[10px] uppercase text-rudraksha">Holding (Repo Lock)</div>
            <div className="text-lg font-bold text-masi">{counts.holding}</div>
          </div>
          <div className="rounded border border-sage/35 bg-sage/10 px-3 py-2 font-telemetry">
            <div className="text-[10px] uppercase text-sage">Landed (Closed)</div>
            <div className="text-lg font-bold text-sage">{counts.landed}</div>
          </div>
        </div>
      </section>

      {/* Radar + Selected Flight Focus Split */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* LEFT: Sutra Yantra Azimuth Radar */}
        <section className="flex flex-col items-center justify-between rounded-lg border border-rudraksha/25 bg-shweta p-4 shadow-sm lg:col-span-5">
          <div className="mb-2 flex w-full items-center justify-between border-b border-rudraksha/15 pb-2">
            <span className="inline-flex items-center gap-1.5 font-telemetry text-[10px] font-bold uppercase tracking-widest text-rudraksha">
              <Radar className="h-3.5 w-3.5 text-agni" />
              Azimuth Agent Radar
            </span>
            <span className="font-telemetry text-[10px] text-sage">
              Tap any blip to inspect
            </span>
          </div>

          <div className="relative my-2 flex h-64 w-64 items-center justify-center sm:h-72 sm:w-72">
            <svg viewBox="0 0 260 260" className="h-full w-full">
              {/* Outer Bhupura / Telemetry Rings */}
              <circle cx="130" cy="130" r="118" fill="#EFECE4" stroke="#5C4033" strokeWidth="1.2" />
              <circle cx="130" cy="130" r="88" fill="#FAF8F3" stroke="#5C4033" strokeWidth="0.7" strokeDasharray="3 3" />
              <circle cx="130" cy="130" r="56" fill="none" stroke="#5C4033" strokeWidth="0.7" strokeDasharray="2 3" />
              <circle cx="130" cy="130" r="24" fill="#4A6B5D1A" stroke="#4A6B5D" strokeWidth="1" />

              {/* Crosshairs */}
              <line x1="130" y1="12" x2="130" y2="248" stroke="#5C403333" strokeWidth="0.8" />
              <line x1="12" y1="130" x2="248" y2="130" stroke="#5C403333" strokeWidth="0.8" />

              {/* Rotating Sweep Wedge (active when any agent is in-flight) */}
              {counts.inFlight > 0 && (
                <g className="animate-radar-sweep">
                  <path
                    d="M130,130 L130,14 A116,116 0 0,1 205,41 Z"
                    fill="#D8522B18"
                  />
                  <line x1="130" y1="130" x2="130" y2="14" stroke="#D8522B" strokeWidth="1.4" />
                </g>
              )}

              {/* Center Bindu (Landed / Helm) */}
              <circle cx="130" cy="130" r="5" fill="#4A6B5D" />
              <text
                x="130"
                y="148"
                textAnchor="middle"
                fontSize="7"
                fill="#4A6B5D"
                fontFamily="Space Mono, monospace"
                fontWeight="bold"
              >
                LANDED
              </text>

              {/* Agent Blips */}
              {flightList.slice(0, 8).map(({ job, flight }) => {
                const rad = (flight.radarAngleDeg * Math.PI) / 180;
                const rPx = (flight.radarRadiusPct / 100) * 108;
                const cx = 130 + rPx * Math.cos(rad);
                const cy = 130 + rPx * Math.sin(rad);
                const isSelected = selectedEntry?.job.id === job.id;
                const fill =
                  flight.status === 'IN_FLIGHT'
                    ? '#D8522B'
                    : flight.status === 'LANDED'
                    ? '#4A6B5D'
                    : flight.status === 'HOLDING'
                    ? '#C88D28'
                    : '#5C4033';

                return (
                  <g
                    key={job.id}
                    onClick={() => onSelectJob(job.id)}
                    className="cursor-pointer"
                  >
                    {/* Trajectory line to center */}
                    <line
                      x1={cx}
                      y1={cy}
                      x2="130"
                      y2="130"
                      stroke={fill}
                      strokeWidth={isSelected ? '1.2' : '0.6'}
                      strokeDasharray="2 2"
                      opacity={isSelected ? 0.9 : 0.45}
                    />
                    {/* Pulsing halo for IN-FLIGHT */}
                    {flight.status === 'IN_FLIGHT' && (
                      <circle cx={cx} cy={cy} r="13" fill="#D8522B33" className="animate-ping" />
                    )}
                    {/* Selection ring */}
                    {isSelected && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r="11"
                        fill="none"
                        stroke="#1C1E21"
                        strokeWidth="1.5"
                      />
                    )}
                    <circle cx={cx} cy={cy} r="6.5" fill={fill} stroke="#FAF8F3" strokeWidth="1.5" />
                    <text
                      x={cx}
                      y={cy - 10}
                      textAnchor="middle"
                      fontSize="8"
                      fill="#1C1E21"
                      fontFamily="Space Mono, monospace"
                      fontWeight="bold"
                    >
                      {flight.callsign}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex w-full flex-wrap items-center justify-center gap-3 border-t border-rudraksha/15 pt-2 font-telemetry text-[10px] text-rudraksha">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-agni" /> In-Flight
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-gold" /> Holding
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-sage" /> Landed
            </span>
          </div>
        </section>

        {/* RIGHT: Live Flight Tracker of Selected Agent */}
        <section className="flex flex-col justify-between rounded-lg border border-rudraksha/25 bg-shweta p-4 shadow-sm lg:col-span-7">
          {!selectedEntry ? (
            <div className="py-12 text-center font-telemetry text-xs text-rudraksha">
              No flights on the board yet. Click <strong>Run 3-Agent Parallel Drill</strong> above to launch live agents.
            </div>
          ) : (
            (() => {
              const { job, flight } = selectedEntry;
              const proj = projects.find((p) => p.id === job.projectId);
              const activeWp = flight.waypoints[flight.currentStepIndex];

              return (
                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-rudraksha/15 pb-2.5">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 font-telemetry text-[10px]">
                        <span className="rounded bg-masi px-1.5 py-0.5 font-bold text-shweta">
                          {flight.callsign}
                        </span>
                        <span className={`rounded px-2 py-0.5 font-bold ${statusPillClass(flight.status)}`}>
                          {statusLabel(flight.status)}
                        </span>
                        <span className="rounded border border-rudraksha/20 bg-vibhuti px-1.5 py-0.5 text-rudraksha">
                          {job.route}
                        </span>
                        <span className="rounded bg-sage/15 px-1.5 py-0.5 font-bold text-sage">
                          {job.modelLabel}
                        </span>
                      </div>
                      <h2 className="mt-1 font-serif text-xl font-semibold text-masi">
                        {proj?.name ?? job.projectId} — {job.title}
                      </h2>
                    </div>

                    <div className="text-right font-telemetry text-xs">
                      <div className="text-[10px] uppercase text-rudraksha">ETA / Elapsed</div>
                      <div className="font-bold text-masi">
                        {flight.status === 'LANDED' ? 'LANDED' : `ETA ${formatEta(flight.etaSec)}`}{' '}
                        <span className="text-[10px] font-normal text-rudraksha">
                          ({Math.floor(flight.elapsedSec)}s)
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Holding Lock Notice */}
                  {flight.status === 'HOLDING' && flight.holdingReason && (
                    <div className="flex items-center gap-2 rounded border border-gold bg-gold/15 px-3 py-2 font-telemetry text-xs text-masi">
                      <Lock className="h-4 w-4 shrink-0 text-agni" />
                      <span>{flight.holdingReason} — will auto-launch when lock clears.</span>
                    </div>
                  )}

                  {/* Route-Aware Flight Path Stepper */}
                  <div className="rounded-lg border border-rudraksha/20 bg-vibhuti/45 p-3">
                    <div className="mb-2 flex items-center justify-between font-telemetry text-[10px] uppercase text-rudraksha">
                      <span>
                        Flight Path ({flight.currentStepIndex + 1} / {flight.waypoints.length})
                      </span>
                      <span className="font-bold text-masi">
                        Current: {activeWp?.label}
                      </span>
                    </div>

                    <div className="flex items-start justify-between gap-1 overflow-x-auto pb-1">
                      {flight.waypoints.map((wp, idx) => {
                        const isDone =
                          flight.status === 'LANDED' || idx < flight.currentStepIndex;
                        const isCurrent =
                          flight.status !== 'LANDED' && idx === flight.currentStepIndex;
                        const isHolding = isCurrent && flight.status === 'HOLDING';

                        return (
                          <div
                            key={wp.key}
                            className="flex min-w-[68px] flex-1 flex-col items-center text-center"
                          >
                            <div className="flex w-full items-center">
                              <div
                                className={`h-0.5 flex-1 ${
                                  idx === 0
                                    ? 'bg-transparent'
                                    : isDone || isCurrent
                                    ? 'bg-sage'
                                    : 'bg-rudraksha/20'
                                }`}
                              />
                              <div
                                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-telemetry text-[10px] font-bold transition ${
                                  isDone
                                    ? 'border-sage bg-sage text-shweta'
                                    : isHolding
                                    ? 'border-gold bg-gold text-masi'
                                    : isCurrent && flight.status === 'IN_FLIGHT'
                                    ? 'animate-pulse border-agni bg-agni text-shweta'
                                    : isCurrent
                                    ? 'border-masi bg-masi text-shweta'
                                    : 'border-rudraksha/30 bg-shweta text-rudraksha'
                                }`}
                              >
                                {isDone ? (
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                ) : isHolding ? (
                                  <Lock className="h-3 w-3" />
                                ) : (
                                  idx + 1
                                )}
                              </div>
                              <div
                                className={`h-0.5 flex-1 ${
                                  idx === flight.waypoints.length - 1
                                    ? 'bg-transparent'
                                    : isDone
                                    ? 'bg-sage'
                                    : 'bg-rudraksha/20'
                                }`}
                              />
                            </div>
                            <span
                              className={`mt-1 font-telemetry text-[9px] leading-tight ${
                                isCurrent ? 'font-bold text-masi' : 'text-rudraksha'
                              }`}
                            >
                              {wp.shortLabel}
                            </span>
                            {flight.completedStepDurations[idx] !== undefined && (
                              <span className="font-telemetry text-[8px] text-sage">
                                {flight.completedStepDurations[idx]}s
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Live Scrolling Trace Log */}
                  <div className="rounded border border-rudraksha/20 bg-masi p-3 text-shweta">
                    <div className="mb-1.5 flex items-center justify-between border-b border-shweta/15 pb-1 font-telemetry text-[10px] text-gold">
                      <span className="inline-flex items-center gap-1.5">
                        <Terminal className="h-3 w-3" />
                        LIVE EXECUTION TRACE ({job.agentLabel})
                      </span>
                      <span>MUDRA: ${job.estimatedCostUsd.toFixed(2)}</span>
                    </div>
                    <div className="max-h-32 space-y-1 overflow-y-auto font-telemetry text-[10px] leading-relaxed">
                      {flight.logs.map((entry, idx) => (
                        <div key={idx} className="flex gap-2">
                          <span className="shrink-0 text-shweta/50">{entry.ts}</span>
                          <span className="shrink-0 text-gold">[{entry.step}]</span>
                          <span className="text-shweta/90">{entry.text}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      onClick={() => onOpenProject(job.projectId)}
                      className="font-telemetry text-[11px] font-bold text-sage hover:underline"
                    >
                      Open {proj?.name ?? job.projectId} Cockpit →
                    </button>

                    <div className="flex items-center gap-2">
                      {flight.status === 'PENDING' && job.status !== 'PENDING_SYNC' && (
                        <button
                          onClick={() => onLaunchJob(job.id)}
                          className="inline-flex items-center gap-1 rounded bg-sage px-3 py-1 font-telemetry text-xs font-bold uppercase text-shweta hover:opacity-90"
                        >
                          <Play className="h-3 w-3" />
                          Launch Now
                        </button>
                      )}
                      {(flight.status === 'IN_FLIGHT' || flight.status === 'PAUSED') && (
                        <>
                          <button
                            onClick={() => onPauseResumeJob(job.id)}
                            className="inline-flex items-center gap-1 rounded border border-rudraksha/30 bg-vibhuti px-3 py-1 font-telemetry text-xs font-bold text-masi hover:border-sage"
                          >
                            {flight.status === 'PAUSED' ? (
                              <>
                                <Play className="h-3 w-3 text-sage" /> Resume
                              </>
                            ) : (
                              <>
                                <Pause className="h-3 w-3 text-rudraksha" /> Pause
                              </>
                            )}
                          </button>
                          <button
                            onClick={() => onAbortJob(job.id)}
                            className="inline-flex items-center gap-1 rounded border border-agni/40 bg-shweta px-2.5 py-1 font-telemetry text-xs font-bold text-agni hover:bg-agni hover:text-shweta"
                          >
                            <Square className="h-3 w-3" /> Abort
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()
          )}
        </section>
      </div>

      {/* ATC Flight Departure / Arrivals Board (Watch All Agents Simultaneously) */}
      <section className="rounded-lg border border-rudraksha/25 bg-shweta p-4 shadow-sm">
        <div className="mb-2.5 flex items-center justify-between border-b border-rudraksha/15 pb-2">
          <div>
            <p className="font-telemetry text-[10px] uppercase tracking-widest text-rudraksha">
              LIVE AGENT BOARD • ALL ACTIVE &amp; RECENT FLIGHTS
            </p>
            <h3 className="font-serif text-xl font-semibold text-masi">
              Simultaneous Flight Status
            </h3>
          </div>
          <span className="font-telemetry text-[10px] text-sage">
            Click any row to focus on Radar
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-rudraksha/20 bg-vibhuti/60 font-telemetry text-[10px] uppercase text-rudraksha">
                <th className="p-2">Callsign</th>
                <th className="p-2">Project &amp; Mission</th>
                <th className="p-2">Agent / Model</th>
                <th className="p-2">Current Waypoint</th>
                <th className="p-2">Status</th>
                <th className="p-2">ETA</th>
                <th className="p-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rudraksha/15">
              {flightList.map(({ job, flight }) => {
                const isSelected = selectedEntry?.job.id === job.id;
                const wp = flight.waypoints[flight.currentStepIndex];
                return (
                  <tr
                    key={job.id}
                    onClick={() => onSelectJob(job.id)}
                    className={`cursor-pointer transition ${
                      isSelected ? 'bg-sage/10' : 'hover:bg-vibhuti/40'
                    }`}
                  >
                    <td className="whitespace-nowrap p-2 font-telemetry text-[11px] font-bold text-masi">
                      {flight.callsign}
                    </td>
                    <td className="p-2">
                      <div className="font-medium text-masi">{job.title}</div>
                      <div className="font-telemetry text-[10px] uppercase text-rudraksha">
                        {job.projectId} • {job.route}
                      </div>
                    </td>
                    <td className="p-2 font-telemetry text-[10px] text-masi">
                      <div>{job.agentLabel}</div>
                      <div className="text-sage">{job.modelLabel}</div>
                    </td>
                    <td className="whitespace-nowrap p-2 font-telemetry text-[10px] text-masi">
                      {flight.currentStepIndex + 1}/{flight.waypoints.length} •{' '}
                      <strong>{wp?.shortLabel}</strong>
                    </td>
                    <td className="whitespace-nowrap p-2">
                      <span
                        className={`rounded px-2 py-0.5 font-telemetry text-[10px] font-bold ${statusPillClass(
                          flight.status
                        )}`}
                      >
                        {statusLabel(flight.status)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap p-2 font-telemetry text-[11px] font-bold text-masi">
                      {flight.status === 'LANDED' ? '—' : formatEta(flight.etaSec)}
                    </td>
                    <td className="whitespace-nowrap p-2 text-right">
                      {flight.status === 'PENDING' && job.status !== 'PENDING_SYNC' ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onLaunchJob(job.id);
                          }}
                          className="rounded bg-sage px-2 py-0.5 font-telemetry text-[10px] font-bold text-shweta hover:opacity-90"
                        >
                          Launch
                        </button>
                      ) : flight.status === 'IN_FLIGHT' ? (
                        <span className="font-telemetry text-[10px] font-bold text-agni">
                          ● LIVE
                        </span>
                      ) : (
                        <span className="font-telemetry text-[10px] text-rudraksha">Inspect</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
};
