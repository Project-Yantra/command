import React from 'react';
import { JobRecord, MudraState, Project, ThreadState } from '../types/command';
import { Wrench, ArrowRight, Layers, CheckCircle2, Clock, Bug, Shield, Cpu } from 'lucide-react';

interface ProjectHubProps {
  projects: Project[];
  threads: ThreadState[];
  jobs: JobRecord[];
  mudra: MudraState;
  onSelectProject: (projectId: string) => void;
  onOpenRetrofit: () => void;
}

const AGENTS = [
  { name: 'Ultra Queue', role: '$0 API Pull', status: 'READY' },
  { name: 'Kosh Flash-Lite', role: 'Triage & Ops', status: 'STANDBY' },
  { name: 'Yantra PDF', role: 'Typst Engine', status: 'READY' },
  { name: 'Setu Auditor', role: 'Retrofit & Sync', status: 'READY' },
];

export const ProjectHub: React.FC<ProjectHubProps> = ({
  projects,
  threads,
  jobs,
  mudra,
  onSelectProject,
  onOpenRetrofit,
}) => {
  const remaining = Math.max(
    0,
    mudra.monthlyUltraCreditUsd - mudra.opsSpentUsd - mudra.runtimeSpentUsd
  );
  const queuedJobs = jobs.filter((j) => j.status === 'QUEUED');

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

          <button
            onClick={onOpenRetrofit}
            className="inline-flex items-center gap-1.5 rounded bg-agni px-3.5 py-2 font-telemetry text-xs font-bold uppercase tracking-wider text-shweta shadow-sm transition hover:opacity-90"
          >
            <Wrench className="h-3.5 w-3.5" />
            + Retrofit Existing Repo
          </button>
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
              {queuedJobs.length} active in global queue
            </div>
          </div>
        </div>

        {/* Active Agents Roster */}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-rudraksha/15 pt-3">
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
      </section>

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
            const pThreads = threads.filter((t) => t.projectId === p.id);
            const queuedRetrofit = p.retrofitBacklog.filter((b) => b.status === 'QUEUED').length;
            const openBacklog = p.backlog.filter((b) => b.status === 'OPEN').length;

            return (
              <button
                key={p.id}
                onClick={() => onSelectProject(p.id)}
                className="group flex flex-col justify-between rounded-lg border border-rudraksha/25 bg-shweta p-4 text-left shadow-sm transition hover:border-agni hover:shadow"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-serif text-2xl font-semibold text-masi group-hover:text-agni">
                      {p.name}
                    </h3>
                    <span
                      className={`rounded border px-2 py-0.5 font-telemetry text-[10px] uppercase ${
                        p.retrofitStatus === 'NATIVE'
                          ? 'border-sage/40 bg-sage/10 text-sage'
                          : 'border-gold/50 bg-gold/10 text-rudraksha'
                      }`}
                    >
                      {p.retrofitStatus === 'NATIVE' ? 'NATIVE' : 'PHASE A'}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-masi/80">{p.tagline}</p>
                  <p className="mt-1.5 font-telemetry text-[11px] text-rudraksha">{p.githubRepo}</p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rudraksha/15 pt-3 font-telemetry text-[10px] text-masi/85">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1">
                      <Layers className="h-3.5 w-3.5 text-rudraksha" />
                      {pThreads.length} threads
                    </span>
                    {openBacklog > 0 && (
                      <span className="inline-flex items-center gap-1 text-agni">
                        <Bug className="h-3.5 w-3.5" />
                        {openBacklog} backlog
                      </span>
                    )}
                    {queuedRetrofit > 0 ? (
                      <span className="inline-flex items-center gap-1 text-gold font-bold">
                        <Clock className="h-3.5 w-3.5" />
                        {queuedRetrofit} retrofit
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-sage">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Clean
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-rudraksha">${p.spentUsd.toFixed(2)}</span>
                    <ArrowRight className="h-4 w-4 text-rudraksha transition group-hover:translate-x-0.5 group-hover:text-agni" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Global Queue Strip */}
      <section className="rounded-lg border border-rudraksha/25 bg-shweta p-4 shadow-sm">
        <div className="mb-2 flex items-center justify-between">
          <p className="font-telemetry text-[10px] uppercase tracking-widest text-rudraksha">
            GLOBAL EXECUTION QUEUE (ALL PROJECTS)
          </p>
          <span className="font-telemetry text-[10px] text-sage">
            {jobs.length} TOTAL RUNS
          </span>
        </div>
        <div className="space-y-1.5">
          {jobs.slice(0, 4).map((job) => (
            <div
              key={job.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded border border-rudraksha/15 bg-vibhuti/50 px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-telemetry text-[10px] font-bold text-masi">{job.id}</span>
                <span className="rounded bg-shweta px-1.5 py-0.5 font-telemetry text-[10px] uppercase text-rudraksha border border-rudraksha/20">
                  {job.projectId} • {job.threadTitle}
                </span>
                <span className="truncate text-masi">{job.objective}</span>
              </div>
              <div className="flex items-center gap-2 font-telemetry text-[10px]">
                <span
                  className={`rounded px-2 py-0.5 font-bold ${
                    job.status === 'COMPLETED'
                      ? 'bg-sage/15 text-sage'
                      : 'bg-gold/20 text-rudraksha'
                  }`}
                >
                  {job.queueNote ? `${job.status} (${job.queueNote})` : job.status}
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
