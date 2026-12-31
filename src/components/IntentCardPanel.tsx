import React, { useState } from 'react';
import { Project, ThreadState, WorkerRoute } from '../types/command';
import { compileIntentCard, downloadTextFile, WORKER_META } from '../utils/intentCompiler';
import { GLOBAL_SDK_TILES } from '../data/seedData';
import { AlertTriangle, Download, FileCode2, Play, Wrench, Package, Bug } from 'lucide-react';

interface IntentCardPanelProps {
  project: Project;
  thread: ThreadState;
  onChangeWorker: (worker: WorkerRoute) => void;
  onToggleRetrofitBundle: (ticketId: string | null) => void;
  onToggleBacklogBundle: (backlogId: string) => void;
  onOpenSdkDrawer: () => void;
  onDispatchJob: (approvedCostGate: boolean) => void;
}

export const IntentCardPanel: React.FC<IntentCardPanelProps> = ({
  project,
  thread,
  onChangeWorker,
  onToggleRetrofitBundle,
  onToggleBacklogBundle,
  onOpenSdkDrawer,
  onDispatchJob,
}) => {
  const [showPacket, setShowPacket] = useState(false);
  const [costGateConfirmed, setCostGateConfirmed] = useState(false);

  const compiled = compileIntentCard(project, thread);
  const queuedTickets = project.retrofitBacklog.filter((t) => t.status === 'QUEUED');
  const openBacklog = project.backlog.filter((b) => b.status === 'OPEN');

  return (
    <section className="overflow-hidden rounded-lg border border-rudraksha/30 bg-shweta shadow-sm">
      {/* Clear Project > Thread Context Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rudraksha/20 bg-masi px-4 py-2 text-shweta">
        <div className="flex items-center gap-2 font-telemetry text-xs">
          <span className="font-bold tracking-wider uppercase">{project.name}</span>
          <span className="text-shweta/50">›</span>
          <span className="text-gold font-bold">{thread.title}</span>
          <span className="rounded bg-shweta/15 px-1.5 py-0.5 text-[9px] uppercase">
            {thread.kind}
          </span>
        </div>
        <span
          className={`rounded px-2 py-0.5 font-telemetry text-[11px] font-bold ${
            compiled.estimatedCostUsd === 0
              ? 'bg-sage text-shweta'
              : compiled.requiresCostGate
              ? 'bg-agni text-shweta'
              : 'bg-gold text-masi'
          }`}
        >
          EST: ${compiled.estimatedCostUsd.toFixed(2)}
        </span>
      </div>

      <div className="space-y-3 p-4 text-sm">
        <div>
          <p className="font-telemetry text-[10px] uppercase text-rudraksha">Active Task Objective</p>
          <p className="mt-0.5 text-base font-medium text-masi">{compiled.objective}</p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <p className="font-telemetry text-[10px] uppercase text-rudraksha">Target Branch</p>
            <p className="mt-0.5 font-telemetry text-xs text-masi">{compiled.targetScope}</p>
          </div>
          <div>
            <label className="block font-telemetry text-[10px] uppercase text-rudraksha">
              Chosen Worker Route
            </label>
            <select
              value={thread.selectedWorker}
              onChange={(e) => {
                setCostGateConfirmed(false);
                onChangeWorker(e.target.value as WorkerRoute);
              }}
              className="mt-0.5 w-full rounded border border-rudraksha/30 bg-vibhuti px-2 py-1.5 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
            >
              {(Object.keys(WORKER_META) as WorkerRoute[]).map((key) => (
                <option key={key} value={key}>
                  {WORKER_META[key].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Included SDKs */}
        <div>
          <div className="flex items-center justify-between">
            <p className="font-telemetry text-[10px] uppercase text-rudraksha">
              Included Yantra OS SDKs ({thread.attachedTiles.length}/9)
            </p>
            <button
              onClick={onOpenSdkDrawer}
              className="inline-flex items-center gap-1 font-telemetry text-[10px] font-bold text-sage hover:underline"
            >
              <Package className="h-3 w-3" />
              Edit SDK Toolbox
            </button>
          </div>
          {thread.attachedTiles.length === 0 ? (
            <p className="mt-1 rounded border border-dashed border-rudraksha/30 bg-vibhuti/40 p-2 font-telemetry text-[11px] text-rudraksha">
              No SDKs included yet. Tap <strong>Edit SDK Toolbox</strong> to attach contracts.
            </p>
          ) : (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {thread.attachedTiles.map((att) => {
                const def = GLOBAL_SDK_TILES.find((t) => t.id === att.tileId);
                return (
                  <span
                    key={att.tileId}
                    className="rounded-full bg-sage px-2.5 py-0.5 font-telemetry text-[10px] font-bold text-shweta"
                  >
                    ✓ {def?.shortLabel ?? att.tileId}
                    {att.commentOverride ? ' • +note' : ''}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* Open Known Bugs / Features Bundler */}
        {openBacklog.length > 0 && (
          <div className="rounded border border-rudraksha/20 bg-vibhuti/50 p-2.5">
            <p className="mb-1.5 inline-flex items-center gap-1 font-telemetry text-[10px] font-bold uppercase text-rudraksha">
              <Bug className="h-3 w-3 text-agni" />
              Evaluate &amp; Bundle Open Bugs / Features into Next Build
            </p>
            <div className="space-y-1">
              {openBacklog.map((b) => (
                <label key={b.id} className="flex cursor-pointer items-start gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={thread.bundledBacklogIds.includes(b.id)}
                    onChange={() => onToggleBacklogBundle(b.id)}
                    className="mt-0.5 accent-sage"
                  />
                  <span>
                    <strong className="font-telemetry text-[10px] uppercase text-rudraksha">
                      [{b.kind}]
                    </strong>{' '}
                    {b.title}
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Phase B Retrofit Bundler */}
        {queuedTickets.length > 0 && (
          <div className="rounded border border-gold/50 bg-gold/10 p-2.5">
            <label className="flex cursor-pointer items-start gap-2">
              <input
                type="checkbox"
                checked={Boolean(thread.bundleRetrofitTicketId)}
                onChange={(e) =>
                  onToggleRetrofitBundle(e.target.checked ? queuedTickets[0].id : null)
                }
                className="mt-1 accent-gold"
              />
              <div className="text-xs">
                <span className="inline-flex items-center gap-1 font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                  <Wrench className="h-3 w-3 text-gold" />
                  Phase B Opportunistic Anvaya Swap
                </span>
                <p className="text-masi">
                  Bundle <strong>{queuedTickets[0].seam}</strong> (
                  <code className="font-telemetry text-[11px]">{queuedTickets[0].legacyFile}</code>) into this branch?
                </p>
              </div>
            </label>
          </div>
        )}

        {/* >$1.00 Mudra Pre-Flight Cost Gate */}
        {compiled.requiresCostGate && (
          <div className="rounded border border-agni bg-agni/10 p-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-agni" />
              <div className="text-xs">
                <p className="font-telemetry font-bold uppercase text-agni">
                  Mudra Pre-Flight Cost Gate (&gt;$1.00 Override)
                </p>
                <p className="mt-0.5 text-masi">
                  Estimated run cost (${compiled.estimatedCostUsd.toFixed(2)}) exceeds the $1.00 automatic threshold.
                </p>
                <label className="mt-2 flex cursor-pointer items-center gap-2 font-telemetry text-[11px] text-masi">
                  <input
                    type="checkbox"
                    checked={costGateConfirmed}
                    onChange={(e) => setCostGateConfirmed(e.target.checked)}
                    className="accent-agni"
                  />
                  Approve paid override from Command Ops / BYOK budget
                </label>
              </div>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rudraksha/15 pt-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowPacket((v) => !v)}
              className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-vibhuti px-2.5 py-1.5 font-telemetry text-[11px] text-masi hover:border-sage"
            >
              <FileCode2 className="h-3.5 w-3.5 text-rudraksha" />
              {showPacket ? 'Hide Packet' : 'Run Packet (.md)'}
            </button>
            <button
              onClick={() =>
                downloadTextFile(
                  `run-packet-${project.slug}-${thread.title.replace('#', '')}.md`,
                  compiled.runPacketMd
                )
              }
              className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-[11px] text-rudraksha hover:border-sage"
            >
              <Download className="h-3.5 w-3.5" />
              Export .md
            </button>
          </div>

          <button
            disabled={compiled.requiresCostGate && !costGateConfirmed}
            onClick={() => onDispatchJob(costGateConfirmed)}
            className="inline-flex items-center gap-1.5 rounded bg-agni px-4 py-1.5 font-telemetry text-xs font-bold uppercase tracking-wider text-shweta transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Play className="h-3.5 w-3.5" />
            {thread.selectedWorker === 'ULTRA_QUEUE' ? 'Queue for Ultra ($0)' : 'Dispatch Job'}
          </button>
        </div>

        {showPacket && (
          <pre className="max-h-64 overflow-auto rounded border border-rudraksha/20 bg-vibhuti/70 p-3 font-telemetry text-[11px] leading-relaxed text-masi">
            {compiled.runPacketMd}
          </pre>
        )}
      </div>
    </section>
  );
};
