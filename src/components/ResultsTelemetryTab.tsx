import React from 'react';
import { ArtifactItem, JobRecord, Project } from '../types/command';
import { ArtifactsShelf } from './ArtifactsShelf';
import { Activity, CheckCircle2 } from 'lucide-react';

interface ResultsTelemetryTabProps {
  project: Project;
  jobs: JobRecord[];
  artifacts: ArtifactItem[];
  onTogglePin: (artifactId: string) => void;
  onMarkJobCompleted: (jobId: string) => void;
}

export const ResultsTelemetryTab: React.FC<ResultsTelemetryTabProps> = ({
  project,
  jobs,
  artifacts,
  onTogglePin,
  onMarkJobCompleted,
}) => {
  const totalSaved = jobs.reduce((acc, j) => acc + j.tokensSaved, 0);

  return (
    <div className="space-y-4">
      {/* Project Mudra Telemetry */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-lg border border-rudraksha/20 bg-shweta p-3 shadow-sm">
          <div className="font-telemetry text-[10px] uppercase text-rudraksha">Project Spend</div>
          <div className="mt-0.5 font-telemetry text-lg font-bold text-masi">
            ${project.spentUsd.toFixed(2)} / ${project.monthlyBudgetCapUsd.toFixed(0)}
          </div>
        </div>
        <div className="rounded-lg border border-sage/30 bg-sage/10 p-3 shadow-sm">
          <div className="font-telemetry text-[10px] uppercase text-sage">Tokens Saved</div>
          <div className="mt-0.5 font-telemetry text-lg font-bold text-masi">
            {(totalSaved / 1000).toFixed(0)}k
          </div>
        </div>
        <div className="rounded-lg border border-rudraksha/20 bg-shweta p-3 shadow-sm">
          <div className="font-telemetry text-[10px] uppercase text-rudraksha">Total Runs</div>
          <div className="mt-0.5 font-telemetry text-lg font-bold text-masi">{jobs.length}</div>
        </div>
      </div>

      {/* Job Execution Ledger */}
      <section className="rounded-lg border border-rudraksha/25 bg-shweta p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between border-b border-rudraksha/15 pb-2">
          <div>
            <p className="font-telemetry text-[10px] uppercase tracking-widest text-rudraksha">
              EXECUTION LOG • {project.name.toUpperCase()}
            </p>
            <h3 className="font-serif text-xl font-semibold text-masi">
              Queued, Offline &amp; Completed Jobs
            </h3>
          </div>
          <Activity className="h-4 w-4 text-sage" />
        </div>

        {jobs.length === 0 ? (
          <p className="py-4 text-center font-telemetry text-xs text-rudraksha">
            No jobs dispatched for {project.name} yet.
          </p>
        ) : (
          <div className="space-y-2">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-rudraksha/20 bg-vibhuti/40 px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 font-telemetry text-[10px]">
                    <span className="font-bold text-masi">{job.id}</span>
                    <span className="rounded bg-masi px-1.5 py-0.5 font-bold text-shweta">
                      {job.complexityTier}
                    </span>
                    <span className="rounded bg-sage/15 px-1.5 py-0.5 font-bold text-sage">
                      {job.modelLabel}
                    </span>
                    {job.assignedRegisterCodes.map((code) => (
                      <span
                        key={code}
                        className="rounded border border-rudraksha/25 bg-shweta px-1.5 py-0.5 text-masi"
                      >
                        {code}
                      </span>
                    ))}
                  </div>
                  <p className="mt-1 font-medium text-masi">{job.title}</p>
                  <p className="font-telemetry text-[10px] text-rudraksha">
                    {job.agentLabel} • {job.createdAt}
                  </p>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1 font-telemetry text-[10px]">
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
                  <div className="flex items-center gap-2">
                    <span className="text-masi/75">${job.estimatedCostUsd.toFixed(2)}</span>
                    {job.status === 'QUEUED' && (
                      <button
                        onClick={() => onMarkJobCompleted(job.id)}
                        className="inline-flex items-center gap-1 rounded border border-sage/40 bg-shweta px-2 py-0.5 text-[10px] font-bold text-sage hover:bg-sage hover:text-shweta"
                        title="Simulate job completion & update Register"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Mark Done
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Shared Artifacts Shelf */}
      <ArtifactsShelf artifacts={artifacts} onTogglePin={onTogglePin} />
    </div>
  );
};
