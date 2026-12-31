import React from 'react';
import { Project, ThreadState } from '../types/command';
import { Wrench, ArrowRight, Layers, CheckCircle2, Clock } from 'lucide-react';

interface ProjectHubProps {
  projects: Project[];
  threads: ThreadState[];
  onSelectProject: (projectId: string) => void;
  onOpenRetrofit: () => void;
}

export const ProjectHub: React.FC<ProjectHubProps> = ({
  projects,
  threads,
  onSelectProject,
  onOpenRetrofit,
}) => {
  return (
    <main className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-rudraksha/20 pb-4">
        <div>
          <p className="font-telemetry text-[11px] uppercase tracking-[0.18em] text-rudraksha">
            SUTRA LABS PORTFOLIO • 3-TIER MEMORY GRAPH
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-masi">Project Hub</h1>
          <p className="mt-1 text-base text-masi/80">
            Select a portfolio workspace to open its isolated threads, shared &lt;4k Living Memory Vault, and 9-tile Yantra OS SDK drawer.
          </p>
        </div>

        <button
          onClick={onOpenRetrofit}
          className="inline-flex items-center gap-2 rounded border border-agni bg-agni px-4 py-2 font-telemetry text-xs font-bold uppercase tracking-wider text-shweta shadow-sm transition hover:opacity-90"
        >
          <Wrench className="h-4 w-4" />
          + Retrofit Existing Repo
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((p) => {
          const pThreads = threads.filter((t) => t.projectId === p.id);
          const queuedRetrofit = p.retrofitBacklog.filter((b) => b.status === 'QUEUED').length;

          return (
            <button
              key={p.id}
              onClick={() => onSelectProject(p.id)}
              className="group flex flex-col justify-between rounded-lg border border-rudraksha/25 bg-vibhuti/45 p-4 text-left transition hover:border-agni hover:bg-vibhuti/80"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-serif text-2xl font-semibold text-masi group-hover:text-agni">
                    {p.name}
                  </h2>
                  <span className="rounded border border-rudraksha/25 bg-shweta px-2 py-0.5 font-telemetry text-[10px] uppercase text-rudraksha">
                    {p.retrofitStatus === 'NATIVE'
                      ? 'NATIVE'
                      : p.retrofitStatus === 'PHASE_A_CONTROLLED'
                      ? 'PHASE A'
                      : 'ANVAYA READY'}
                  </span>
                </div>
                <p className="mt-1 text-sm text-masi/80">{p.tagline}</p>
                <p className="mt-2 font-telemetry text-[11px] text-rudraksha">{p.githubRepo}</p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-rudraksha/15 pt-3 font-telemetry text-[11px] text-masi/80">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <Layers className="h-3.5 w-3.5 text-rudraksha" />
                    {pThreads.length} {pThreads.length === 1 ? 'thread' : 'threads'}
                  </span>
                  {queuedRetrofit > 0 ? (
                    <span className="inline-flex items-center gap-1 text-agni">
                      <Clock className="h-3.5 w-3.5" />
                      {queuedRetrofit} retrofit
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-rudraksha">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Clean
                    </span>
                  )}
                </div>
                <ArrowRight className="h-4 w-4 text-rudraksha transition group-hover:translate-x-0.5 group-hover:text-agni" />
              </div>
            </button>
          );
        })}
      </div>
    </main>
  );
};
