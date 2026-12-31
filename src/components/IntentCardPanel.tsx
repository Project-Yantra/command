import React, { useState } from 'react';
import {
  AgentOption,
  ModelOption,
  Project,
  RouteOption,
  ThreadState,
  UrgencyMode,
} from '../types/command';
import {
  AGENT_META,
  downloadTextFile,
  MODEL_META,
  profileTask,
  ROUTE_META,
} from '../utils/taskProfiler';
import { GLOBAL_SDK_TILES } from '../data/seedData';
import {
  AlertTriangle,
  Bug,
  Download,
  FileCode2,
  Package,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';

interface IntentCardPanelProps {
  project: Project;
  thread: ThreadState;
  onChangeUrgency: (urgency: UrgencyMode) => void;
  onOverrideRoute: (route: RouteOption | null) => void;
  onOverrideAgent: (agent: AgentOption | null) => void;
  onOverrideModel: (model: ModelOption | null) => void;
  onResetProfile: () => void;
  onToggleRetrofitBundle: (ticketId: string | null) => void;
  onToggleBacklogBundle: (backlogId: string) => void;
  onOpenSdkDrawer: () => void;
  onDispatchJob: (approvedCostGate: boolean) => void;
}

export const IntentCardPanel: React.FC<IntentCardPanelProps> = ({
  project,
  thread,
  onChangeUrgency,
  onOverrideRoute,
  onOverrideAgent,
  onOverrideModel,
  onResetProfile,
  onToggleRetrofitBundle,
  onToggleBacklogBundle,
  onOpenSdkDrawer,
  onDispatchJob,
}) => {
  const [showPacket, setShowPacket] = useState(false);
  const [costGateConfirmed, setCostGateConfirmed] = useState(false);

  const profile = profileTask(project, thread);
  const queuedTickets = project.retrofitBacklog.filter((t) => t.status === 'QUEUED');
  const openBacklog = project.backlog.filter((b) => b.status === 'OPEN');

  return (
    <section className="overflow-hidden rounded-lg border border-rudraksha/30 bg-shweta shadow-sm">
      {/* Project > Thread Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rudraksha/20 bg-masi px-4 py-2 text-shweta">
        <div className="flex flex-wrap items-center gap-2 font-telemetry text-xs">
          <span className="font-bold uppercase tracking-wider">{project.name}</span>
          <span className="text-shweta/50">›</span>
          <span className="font-bold text-gold">{thread.title}</span>
          <span className="rounded bg-shweta/15 px-1.5 py-0.5 text-[9px] uppercase">
            {thread.kind}
          </span>
          {project.zdrRequired && (
            <span className="inline-flex items-center gap-1 rounded bg-sage/80 px-1.5 py-0.5 text-[9px] font-bold uppercase text-shweta">
              <ShieldCheck className="h-3 w-3" />
              B2B ZDR
            </span>
          )}
        </div>
        <span
          className={`rounded px-2 py-0.5 font-telemetry text-[11px] font-bold ${
            profile.estimatedCostUsd === 0
              ? 'bg-sage text-shweta'
              : profile.requiresCostGate
              ? 'bg-agni text-shweta'
              : 'bg-gold text-masi'
          }`}
        >
          EST: ${profile.estimatedCostUsd.toFixed(2)}
        </span>
      </div>

      <div className="space-y-3.5 p-4 text-sm">
        <div>
          <p className="font-telemetry text-[10px] uppercase text-rudraksha">Active Task Objective</p>
          <p className="mt-0.5 text-base font-medium text-masi">{profile.objective}</p>
          <p className="mt-0.5 font-telemetry text-[11px] text-rudraksha">{profile.targetScope}</p>
        </div>

        {/* 3-AXIS TASK PROFILER & OPENROUTER FALLBACK PANEL */}
        <div className="rounded-lg border border-sage/35 bg-sage/5 p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-sage/20 pb-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded bg-sage px-2 py-0.5 font-telemetry text-[10px] font-bold text-shweta">
                <Sparkles className="h-3 w-3" />
                {profile.complexityLabel}
              </span>
              {profile.savingsVsFrontierUsd > 0 && (
                <span className="rounded border border-sage/40 bg-shweta px-2 py-0.5 font-telemetry text-[10px] font-bold text-sage">
                  SAVES ~${profile.savingsVsFrontierUsd.toFixed(2)} vs. FRONTIER
                </span>
              )}
              {profile.zdrEnforced && (
                <span className="rounded border border-rudraksha/30 bg-vibhuti px-2 py-0.5 font-telemetry text-[10px] text-masi">
                  OpenRouter ZDR: ON
                </span>
              )}
            </div>

            {/* Urgency Mode Toggle */}
            <div className="flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta p-0.5 font-telemetry text-[10px]">
              <button
                type="button"
                onClick={() => {
                  setCostGateConfirmed(false);
                  onChangeUrgency('ASYNC_ZERO_COST');
                }}
                className={`rounded px-2 py-0.5 transition ${
                  thread.urgency === 'ASYNC_ZERO_COST'
                    ? 'bg-sage font-bold text-shweta'
                    : 'text-rudraksha hover:text-masi'
                }`}
              >
                Async ($0 Pref)
              </button>
              <button
                type="button"
                onClick={() => {
                  setCostGateConfirmed(false);
                  onChangeUrgency('INSTANT');
                }}
                className={`rounded px-2 py-0.5 transition ${
                  thread.urgency === 'INSTANT'
                    ? 'bg-masi font-bold text-shweta'
                    : 'text-rudraksha hover:text-masi'
                }`}
              >
                Instant (API)
              </button>
            </div>
          </div>

          <p className="mb-2.5 text-xs text-masi/85">{profile.rationale}</p>

          {/* 3 Independent On-Demand Override Dropdowns */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div>
              <label className="block font-telemetry text-[10px] uppercase text-rudraksha">
                1. Route
              </label>
              <select
                value={profile.activeRoute}
                onChange={(e) => {
                  setCostGateConfirmed(false);
                  onOverrideRoute(e.target.value as RouteOption);
                }}
                className="mt-0.5 w-full rounded border border-rudraksha/30 bg-shweta px-2 py-1.5 font-telemetry text-[11px] text-masi focus:border-sage focus:outline-none"
              >
                {(Object.keys(ROUTE_META) as RouteOption[]).map((key) => (
                  <option key={key} value={key}>
                    {ROUTE_META[key].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-telemetry text-[10px] uppercase text-rudraksha">
                2. Agent / Harness
              </label>
              <select
                value={profile.activeAgent}
                onChange={(e) => onOverrideAgent(e.target.value as AgentOption)}
                className="mt-0.5 w-full rounded border border-rudraksha/30 bg-shweta px-2 py-1.5 font-telemetry text-[11px] text-masi focus:border-sage focus:outline-none"
              >
                {(Object.keys(AGENT_META) as AgentOption[]).map((key) => (
                  <option key={key} value={key}>
                    {AGENT_META[key].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-telemetry text-[10px] uppercase text-rudraksha">
                3. Cheapest-Capable Model
              </label>
              <select
                value={profile.activeModel}
                onChange={(e) => {
                  setCostGateConfirmed(false);
                  onOverrideModel(e.target.value as ModelOption);
                }}
                className="mt-0.5 w-full rounded border border-rudraksha/30 bg-shweta px-2 py-1.5 font-telemetry text-[11px] text-masi focus:border-sage focus:outline-none"
              >
                {(Object.keys(MODEL_META) as ModelOption[]).map((key) => {
                  const disabled = Boolean(project.zdrRequired && MODEL_META[key].isOpenRouterFree);
                  return (
                    <option key={key} value={key} disabled={disabled}>
                      {MODEL_META[key].label}
                      {disabled ? ' (Blocked: B2B ZDR)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-telemetry text-[10px] text-rudraksha">
            <span>
              Fallback Ladder: Zero-Cost → Google $40 Credit → OpenRouter{' '}
              {project.zdrRequired ? '(ZDR Only)' : '(:free / Low-Cost / Frontier)'}
            </span>
            {profile.isOverridden && (
              <button
                type="button"
                onClick={() => {
                  setCostGateConfirmed(false);
                  onResetProfile();
                }}
                className="inline-flex items-center gap-1 font-bold text-agni hover:underline"
              >
                <RotateCcw className="h-3 w-3" />
                Revert to Recommended
              </button>
            )}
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
        {profile.requiresCostGate && (
          <div className="rounded border border-agni bg-agni/10 p-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-agni" />
              <div className="text-xs">
                <p className="font-telemetry font-bold uppercase text-agni">
                  Mudra Pre-Flight Cost Gate (&gt;$1.00 Override)
                </p>
                <p className="mt-0.5 text-masi">
                  Estimated run cost (${profile.estimatedCostUsd.toFixed(2)}) exceeds the $1.00 automatic threshold.
                </p>
                <label className="mt-2 flex cursor-pointer items-center gap-2 font-telemetry text-[11px] text-masi">
                  <input
                    type="checkbox"
                    checked={costGateConfirmed}
                    onChange={(e) => setCostGateConfirmed(e.target.checked)}
                    className="accent-agni"
                  />
                  Approve paid override from Command Ops / OpenRouter BYOK budget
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
                  profile.runPacketMd
                )
              }
              className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-[11px] text-rudraksha hover:border-sage"
            >
              <Download className="h-3.5 w-3.5" />
              Export .md
            </button>
          </div>

          <button
            disabled={profile.requiresCostGate && !costGateConfirmed}
            onClick={() => onDispatchJob(costGateConfirmed)}
            className="inline-flex items-center gap-1.5 rounded bg-agni px-4 py-1.5 font-telemetry text-xs font-bold uppercase tracking-wider text-shweta transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Play className="h-3.5 w-3.5" />
            {profile.activeRoute === 'ULTRA_QUEUE'
              ? 'Queue for Ultra ($0)'
              : profile.activeRoute === 'GH_ACTIONS'
              ? 'Run on GH Actions ($0)'
              : 'Dispatch Job'}
          </button>
        </div>

        {showPacket && (
          <pre className="max-h-64 overflow-auto rounded border border-rudraksha/20 bg-vibhuti/70 p-3 font-telemetry text-[11px] leading-relaxed text-masi">
            {profile.runPacketMd}
          </pre>
        )}
      </div>
    </section>
  );
};
