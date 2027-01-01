import React from 'react';
import { DiscussionThread, JobRecord, MudraState, Project } from '../types/command';
import {
  Wrench,
  ArrowRight,
  Layers,
  CheckCircle2,
  Clock,
  Bug,
  Shield,
  Cpu,
  Plane,
  CloudOff,
  FolderPlus,
  AlertCircle,
  Trash2,
} from 'lucide-react';

interface ProjectHubProps {
  projects: Project[];
  discussions: DiscussionThread[];
  jobs: JobRecord[];
  mudra: MudraState;
  lastFlightCacheAt: string | null;
  onCacheForFlight: () => void;
  onSelectProject: (projectId: string) => void;
  onJumpToRegister: (projectId: string) => void;
  onJumpToResults: (projectId: string) => void;
  onOpenNewProject: () => void;
  onOpenRetrofit: () => void;
  onRemoveProject: (projectId: string) => void;
}

const AGENTS = [
  { name: 'Ultra Queue', role: '$0 API Pull' },
  { name: 'Kosh Flash-Lite', role: 'Triage & Ops' },
  { name: 'Yantra PDF', role: 'Typst Engine' },
  { name: 'Setu Auditor', role: 'Retrofit & Sync' },
];

export const ProjectHub: React.FC<ProjectHubProps> = ({
  projects,
  discussions,
  jobs,
  mudra,
  lastFlightCacheAt,
  onCacheForFlight,
  onSelectProject,
  onJumpToRegister,
  onJumpToResults,
  onOpenNewProject,
  onOpenRetrofit,
  onRemoveProject,
}) => {
  const remaining = Math.max(
    0,
    mudra.monthlyUltraCreditUsd - mudra.opsSpentUsd - mudra.runtimeSpentUsd
  );
  const activeJobs = jobs.filter((j) => j.status === 'QUEUED' || j.status === 'RUNNING');
  const pendingSyncJobs = jobs.filter((j) => j.status === 'PENDING_SYNC');

  // Global Open-Items Rollup (prioritising BUGs first, then FEAT/REQ)
  const globalOpenItems = projects
    .flatMap((p) =>
      p.register
        .filter((r) => r.status !== 'CLOSED')
        .map((r) => ({ projectId: p.id, projectName: p.name, item: r }))
    )
    .sort((a, b) => {
      const rank = (k: string) => (k === 'BUG' ? 0 : k === 'FEAT' ? 1 : 2);
      return rank(a.item.kind) - rank(b.item.kind);
    });

  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 py-5">
      {/* Command-Level C2 Aggregator HUD */}
      <section className="rounded-lg border border-rudraksha/25 bg-shweta p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-rudraksha/15 pb-2.5">
          <div>
            <p className="font-telemetry text-[10px] uppercase tracking-[0.18em] text-rudraksha">
              COMMAND &amp; CONTROL • GLOBAL AGGREGATOR
            </p>
            <h1 className="font-serif text-2xl font-semibold text-masi">
              Portfolio Operations Dashboard
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onCacheForFlight}
              className="inline-flex items-center gap-1.5 rounded border border-sage bg-sage/10 px-3 py-2 font-telemetry text-xs font-bold uppercase tracking-wider text-sage transition hover:bg-sage hover:text-shweta"
              title="Precache all projects, SUMMARY.md, Library, and Register into IndexedDB for offline flight work"
            >
              <Plane className="h-3.5 w-3.5" />
              Cache for Flight
            </button>
            <button
              onClick={onOpenNewProject}
              className="inline-flex items-center gap-1.5 rounded bg-sage px-3.5 py-2 font-telemetry text-xs font-bold uppercase tracking-wider text-shweta shadow-sm transition hover:opacity-90"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              + New Project
            </button>
            <button
              onClick={onOpenRetrofit}
              className="inline-flex items-center gap-1.5 rounded bg-agni px-3.5 py-2 font-telemetry text-xs font-bold uppercase tracking-wider text-shweta shadow-sm transition hover:opacity-90"
            >
              <Wrench className="h-3.5 w-3.5" />
              + Retrofit Existing Repo
            </button>
          </div>
        </div>

        {/* 4 Global Metric Tiles */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded border border-sage/30 bg-sage/10 p-3">
            <div className="font-telemetry text-[10px] uppercase text-sage">Ultra Credit Left</div>
            <div className="mt-0.5 font-telemetry text-lg font-bold text-masi">
              ${remaining.toFixed(2)}
            </div>
            <div className="font-telemetry text-[10px] text-sage">of $40.00 / mo</div>
          </div>

          <div className="rounded border border-rudraksha/20 bg-vibhuti/60 p-3">
            <div className="font-telemetry text-[10px] uppercase text-rudraksha">Command Ops Cap</div>
            <div className="mt-0.5 font-telemetry text-lg font-bold text-masi">
              ${mudra.opsSpentUsd.toFixed(2)} / ${mudra.opsCapUsd.toFixed(0)}
            </div>
            <div className="font-telemetry text-[10px] text-rudraksha">All projects combined</div>
          </div>

          <div className="rounded border border-rudraksha/20 bg-vibhuti/60 p-3">
            <div className="flex items-center gap-1 font-telemetry text-[10px] uppercase text-rudraksha">
              <Shield className="h-3 w-3 text-sage" />
              Runtime Ring-Fence
            </div>
            <div className="mt-0.5 font-telemetry text-lg font-bold text-masi">
              ${mudra.runtimeSpentUsd.toFixed(2)} / ${mudra.runtimeRingFenceUsd.toFixed(0)}
            </div>
            <div className="font-telemetry text-[10px] text-rudraksha">Protected live keys</div>
          </div>

          <div className="rounded border border-gold/40 bg-gold/10 p-3">
            <div className="font-telemetry text-[10px] uppercase text-rudraksha">Tokens Saved</div>
            <div className="mt-0.5 font-telemetry text-lg font-bold text-masi">
              {(mudra.tokensSavedTotal / 1000).toFixed(0)}k
            </div>
            <div className="font-telemetry text-[10px] text-rudraksha">
              {activeJobs.length} queued
              {pendingSyncJobs.length > 0 ? ` • ${pendingSyncJobs.length} offline` : ''}
            </div>
          </div>
        </div>

        {/* Active Agents & Flight Cache Strip */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-rudraksha/15 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 font-telemetry text-[10px] uppercase text-rudraksha">
              <Cpu className="h-3.5 w-3.5 text-sage" />
              Agents:
            </span>
            {AGENTS.map((a) => (
              <span
                key={a.name}
                className="inline-flex items-center gap-1.5 rounded-full border border-rudraksha/20 bg-vibhuti/70 px-2.5 py-0.5 font-telemetry text-[10px] text-masi"
              >
                <span className="h-2 w-2 rounded-full bg-sage" />
                <strong>{a.name}</strong>
                <span className="text-rudraksha">({a.role})</span>
              </span>
            ))}
          </div>
          {lastFlightCacheAt && (
            <span className="font-telemetry text-[10px] text-sage">
              Offline Cache Ready: {lastFlightCacheAt}
            </span>
          )}
        </div>
      </section>

      {/* Global Open-Items & Pending Sync Rollup Strip */}
      {(globalOpenItems.length > 0 || pendingSyncJobs.length > 0) && (
        <section className="rounded-lg border border-gold/50 bg-shweta p-3.5 shadow-sm">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-telemetry text-[10px] font-bold uppercase tracking-widest text-rudraksha">
              <AlertCircle className="h-3.5 w-3.5 text-agni" />
              Attention Across Portfolio ({globalOpenItems.length} Open Register • {pendingSyncJobs.length} Pending Sync)
            </span>
          </div>

          <div className="space-y-1.5">
            {pendingSyncJobs.map((j) => (
              <div
                key={j.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-agni/35 bg-agni/5 px-3 py-1.5 text-xs"
              >
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="rounded bg-agni px-1.5 py-0.5 font-telemetry text-[9px] font-bold text-shweta">
                    PENDING SYNC
                  </span>
                  <span className="font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                    {j.projectId}
                  </span>
                  <span className="truncate font-medium text-masi">{j.title}</span>
                </div>
                <button
                  onClick={() => onJumpToResults(j.projectId)}
                  className="shrink-0 font-telemetry text-[10px] font-bold text-agni hover:underline"
                >
                  Open Results →
                </button>
              </div>
            ))}

            {globalOpenItems.slice(0, 4).map(({ projectId, projectName, item }) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-rudraksha/15 bg-vibhuti/45 px-3 py-1.5 text-xs"
              >
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span
                    className={`rounded px-1.5 py-0.5 font-telemetry text-[9px] font-bold ${
                      item.kind === 'BUG'
                        ? 'bg-agni/15 text-agni'
                        : 'bg-gold/25 text-masi'
                    }`}
                  >
                    {item.code}
                  </span>
                  <span className="font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                    {projectName}
                  </span>
                  <span className="truncate text-masi">{item.title}</span>
                </div>
                <button
                  onClick={() => onJumpToRegister(projectId)}
                  className="shrink-0 font-telemetry text-[10px] font-bold text-sage hover:underline"
                >
                  Open Register →
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Portfolio Project Grid */}
      <section>
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="font-serif text-xl font-semibold text-masi">
            Select a Project to Open Cockpit
          </h2>
          <span className="font-telemetry text-[11px] text-rudraksha">
            {projects.length} PROJECTS
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => {
            const pDisc = discussions.filter((d) => d.projectId === p.id);
            const openRegister = p.register.filter((r) => r.status !== 'CLOSED').length;
            const pJobs = jobs.filter((j) => j.projectId === p.id);
            const pQueued = pJobs.filter((j) => j.status === 'QUEUED' || j.status === 'RUNNING').length;
            const pPendingSync = pJobs.filter((j) => j.status === 'PENDING_SYNC').length;

            return (
              <div
                key={p.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectProject(p.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectProject(p.id);
                  }
                }}
                className="group relative flex cursor-pointer flex-col justify-between rounded-lg border border-rudraksha/25 bg-shweta p-4 text-left shadow-sm transition hover:border-agni hover:shadow"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-serif text-2xl font-semibold text-masi group-hover:text-agni">
                      {p.name}
                    </h3>
                    <div className="flex flex-wrap items-center justify-end gap-1">
                      {pPendingSync > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded bg-agni px-2 py-0.5 font-telemetry text-[9px] font-bold uppercase text-shweta">
                          <CloudOff className="h-3 w-3" />
                          {pPendingSync} PENDING SYNC
                        </span>
                      ) : pQueued > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded border border-gold/50 bg-gold/25 px-2 py-0.5 font-telemetry text-[9px] font-bold uppercase text-masi">
                          <Clock className="h-3 w-3 text-agni" />
                          {pQueued} IN QUEUE
                        </span>
                      ) : (
                        <span className="rounded border border-sage/35 bg-sage/10 px-2 py-0.5 font-telemetry text-[9px] uppercase text-sage">
                          IDLE
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 text-sm text-masi/80">{p.tagline}</p>
                  <p className="mt-1.5 font-telemetry text-[11px] text-rudraksha">{p.githubRepo}</p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rudraksha/15 pt-3 font-telemetry text-[10px] text-masi/85">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1">
                      <Layers className="h-3.5 w-3.5 text-rudraksha" />
                      {pDisc.length} threads
                    </span>
                    {openRegister > 0 ? (
                      <span className="inline-flex items-center gap-1 font-bold text-agni">
                        <Bug className="h-3.5 w-3.5" />
                        {openRegister} open
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-sage">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Register clear
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-rudraksha">${p.spentUsd.toFixed(2)}</span>
                    <ArrowRight className="h-4 w-4 text-rudraksha transition group-hover:translate-x-0.5 group-hover:text-agni" />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (window.confirm(`Remove "${p.name}" from your dashboard?`)) {
                      onRemoveProject(p.id);
                    }
                  }}
                  className="mt-3 inline-flex items-center gap-1 self-end rounded border border-rudraksha/20 bg-vibhuti/60 px-2 py-0.5 font-telemetry text-[10px] text-rudraksha transition hover:border-agni hover:bg-agni/10 hover:text-agni"
                  title="Remove project from dashboard"
                >
                  <Trash2 className="h-3 w-3" />
                  Remove
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Global Execution Queue */}
      <section className="rounded-lg border border-rudraksha/25 bg-shweta p-4 shadow-sm">
        <div className="mb-2 flex items-center justify-between">
          <p className="font-telemetry text-[10px] uppercase tracking-widest text-rudraksha">
            GLOBAL EXECUTION QUEUE (ALL PROJECTS)
          </p>
          <span className="font-telemetry text-[10px] text-sage">{jobs.length} TOTAL RUNS</span>
        </div>
        <div className="space-y-1.5">
          {jobs.slice(0, 5).map((job) => (
            <div
              key={job.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded border border-rudraksha/15 bg-vibhuti/50 px-3 py-2 text-xs"
            >
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="font-telemetry text-[10px] font-bold text-masi">{job.id}</span>
                <span className="rounded border border-rudraksha/20 bg-shweta px-1.5 py-0.5 font-telemetry text-[10px] uppercase text-rudraksha">
                  {job.projectId}
                </span>
                <span className="truncate text-masi">{job.title}</span>
              </div>
              <div className="flex items-center gap-2 font-telemetry text-[10px]">
                <span
                  className={`rounded px-2 py-0.5 font-bold ${
                    job.status === 'COMPLETED'
                      ? 'bg-sage/15 text-sage'
                      : job.status === 'PENDING_SYNC'
                      ? 'bg-agni text-shweta'
                      : 'bg-gold/25 text-masi'
                  }`}
                >
                  {job.status === 'PENDING_SYNC'
                    ? 'PENDING SYNC (OFFLINE)'
                    : job.queueNote
                    ? `${job.status} (${job.queueNote})`
                    : job.status}
                </span>
                <span className="text-rudraksha">${job.estimatedCostUsd.toFixed(2)}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
};
