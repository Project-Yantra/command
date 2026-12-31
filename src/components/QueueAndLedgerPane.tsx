import React from 'react';
import { JobRecord } from '../types/command';
import { Activity } from 'lucide-react';

interface QueueAndLedgerPaneProps {
  jobs: JobRecord[];
  projectName: string;
}

export const QueueAndLedgerPane: React.FC<QueueAndLedgerPaneProps> = ({ jobs, projectName }) => {
  return (
    <section className="rounded-lg border border-rudraksha/25 bg-shweta p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between border-b border-rudraksha/15 pb-2">
        <div>
          <p className="font-telemetry text-[10px] uppercase tracking-widest text-rudraksha">
            PROJECT EXECUTION QUEUE • {projectName.toUpperCase()}
          </p>
          <h3 className="font-serif text-xl font-semibold text-masi">Queued &amp; Completed Runs</h3>
        </div>
        <Activity className="h-4 w-4 text-sage" />
      </div>

      {jobs.length === 0 ? (
        <p className="py-4 text-center font-telemetry text-xs text-rudraksha">
          No jobs dispatched for {projectName} yet.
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
                  <span className="rounded border border-rudraksha/20 bg-shweta px-1.5 py-0.5 text-rudraksha">
                    {job.threadTitle}
                  </span>
                  <span className="rounded bg-sage/15 px-1.5 py-0.5 font-bold text-sage">
                    {job.modelLabel}
                  </span>
                  {job.zdrEnforced && (
                    <span className="rounded border border-rudraksha/25 bg-shweta px-1.5 py-0.5 text-masi">
                      ZDR
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-masi">{job.objective}</p>
                <p className="font-telemetry text-[10px] text-rudraksha">{job.agentLabel}</p>
              </div>
              <div className="shrink-0 text-right font-telemetry text-[10px]">
                <div
                  className={`rounded px-2 py-0.5 font-bold ${
                    job.status === 'COMPLETED'
                      ? 'bg-sage/15 text-sage'
                      : 'bg-gold/25 text-rudraksha'
                  }`}
                >
                  {job.queueNote ? `${job.status} (${job.queueNote})` : job.status}
                </div>
                <div className="mt-1 text-masi/75">${job.estimatedCostUsd.toFixed(2)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
