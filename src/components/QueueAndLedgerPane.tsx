import React from 'react';
import { JobRecord, MudraState } from '../types/command';
import { Activity, Shield } from 'lucide-react';

interface QueueAndLedgerPaneProps {
  jobs: JobRecord[];
  mudra: MudraState;
}

export const QueueAndLedgerPane: React.FC<QueueAndLedgerPaneProps> = ({ jobs, mudra }) => {
  return (
    <section className="rounded-lg border border-rudraksha/25 bg-vibhuti/40 p-3.5">
      <div className="mb-3 flex items-center justify-between border-b border-rudraksha/15 pb-2">
        <div>
          <p className="font-telemetry text-[10px] uppercase tracking-widest text-rudraksha">
            ASYNC QUEUE &amp; MUDRA BURN LEDGER
          </p>
          <h3 className="font-serif text-lg font-semibold text-masi">Execution Telemetry</h3>
        </div>
        <Activity className="h-4 w-4 text-agni" />
      </div>

      <div className="mb-3 grid grid-cols-2 gap-2 font-telemetry text-[10px]">
        <div className="rounded border border-rudraksha/20 bg-shweta p-2">
          <div className="text-rudraksha">OPS KEY CAP</div>
          <div className="mt-0.5 text-xs font-bold text-masi">
            ${mudra.opsSpentUsd.toFixed(2)} / ${mudra.opsCapUsd.toFixed(2)}
          </div>
        </div>
        <div className="rounded border border-rudraksha/20 bg-shweta p-2">
          <div className="flex items-center gap-1 text-rudraksha">
            <Shield className="h-3 w-3 text-agni" />
            RUNTIME RING-FENCE
          </div>
          <div className="mt-0.5 text-xs font-bold text-masi">
            ${mudra.runtimeSpentUsd.toFixed(2)} / ${mudra.runtimeRingFenceUsd.toFixed(2)}
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        {jobs.slice(0, 6).map((job) => (
          <div
            key={job.id}
            className="flex items-center justify-between gap-2 rounded border border-rudraksha/20 bg-shweta px-2.5 py-2"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-telemetry text-[10px]">
                <span className="font-bold text-masi">{job.id}</span>
                <span className="rounded bg-vibhuti px-1.5 py-0.5 text-rudraksha">
                  {job.worker}
                </span>
              </div>
              <p className="truncate text-xs text-masi/85">{job.objective}</p>
            </div>
            <div className="shrink-0 text-right font-telemetry text-[10px]">
              <div className={job.status === 'QUEUED' ? 'font-bold text-agni' : 'text-rudraksha'}>
                {job.status}
              </div>
              <div className="text-masi/70">${job.estimatedCostUsd.toFixed(2)}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
