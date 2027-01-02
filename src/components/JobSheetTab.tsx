import React, { useState } from 'react';
import {
  AgentOption,
  JobSheetDraft,
  ModelOption,
  Project,
  RouteOption,
  UrgencyMode,
} from '../types/command';
import {
  AGENT_META,
  downloadTextFile,
  MODEL_META,
  profileJobSheet,
  ROUTE_META,
} from '../utils/taskProfiler';
import { GLOBAL_SDK_TILES } from '../data/seedData';
import {
  AlertTriangle,
  CloudOff,
  Download,
  FileCode2,
  Package,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';

interface JobSheetTabProps {
  project: Project;
  isOffline: boolean;
  onUpdateJobSheet: (updater: (sheet: JobSheetDraft) => JobSheetDraft) => void;
  onOpenSdkDrawer: () => void;
  onAutoMatchSdks: () => void;
  onDispatchJob: () => void;
  lastQueuedTicketId?: string | null;
}

export const JobSheetTab: React.FC<JobSheetTabProps> = ({
  project,
  isOffline,
  onUpdateJobSheet,
  onOpenSdkDrawer,
  onAutoMatchSdks,
  onDispatchJob,
  lastQueuedTicketId,
}) => {
  const [showPacket, setShowPacket] = useState(false);
  const [costGateConfirmed, setCostGateConfirmed] = useState(false);

  const sheet = project.activeJobSheet;
  const profile = profileJobSheet(project);
  const assignedItems = project.register.filter((r) => sheet.assignedRegisterIds.includes(r.id));
  const queuedTickets = project.retrofitBacklog.filter((t) => t.status === 'QUEUED');

  return (
    <section className="overflow-hidden rounded-lg border border-rudraksha/30 bg-shweta shadow-sm">
      {/* Dark Context Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rudraksha/20 bg-masi px-4 py-2.5 text-shweta">
        <div className="flex flex-wrap items-center gap-2 font-telemetry text-xs">
          <span className="font-bold uppercase tracking-wider">{project.name}</span>
          <span className="text-shweta/50">›</span>
          <span className="font-bold text-gold">ACTIVE JOB SHEET</span>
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

      <div className="space-y-4 p-4 text-sm">
        {/* Assigned Register Items */}
        <div>
          <p className="font-telemetry text-[10px] uppercase text-rudraksha">
            Assigned from Register ({assignedItems.length})
          </p>
          {assignedItems.length === 0 ? (
            <p className="mt-1 rounded border border-dashed border-rudraksha/30 bg-vibhuti/40 p-2 font-telemetry text-[11px] text-rudraksha">
              No Register items linked yet. Push bugs/features from the <strong>Register</strong> tab, or type a standalone task below.
            </p>
          ) : (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {assignedItems.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1.5 rounded border border-rudraksha/25 bg-vibhuti px-2.5 py-1 font-telemetry text-[11px] text-masi"
                >
                  <strong>{item.code}</strong>
                  <span className="max-w-[240px] truncate">{item.title}</span>
                  <button
                    onClick={() =>
                      onUpdateJobSheet((s) => ({
                        ...s,
                        assignedRegisterIds: s.assignedRegisterIds.filter((id) => id !== item.id),
                      }))
                    }
                    className="text-rudraksha hover:text-agni"
                    title="Unlink from Job Sheet"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Directly Editable Task Assignment Fields */}
        <div className="space-y-2.5">
          <div>
            <label className="block font-telemetry text-[10px] uppercase text-rudraksha">
              Task Title (Editable)
            </label>
            <input
              type="text"
              value={sheet.title}
              onChange={(e) => onUpdateJobSheet((s) => ({ ...s, title: e.target.value }))}
              placeholder="Enter a clear, concise job title..."
              className="mt-0.5 w-full rounded border border-rudraksha/30 bg-vibhuti/40 px-3 py-2 font-serif text-base font-semibold text-masi focus:border-sage focus:bg-shweta focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-telemetry text-[10px] uppercase text-rudraksha">
              Task Instructions (Sent to Agent)
            </label>
            <textarea
              rows={3}
              value={sheet.instructions}
              onChange={(e) => onUpdateJobSheet((s) => ({ ...s, instructions: e.target.value }))}
              placeholder="Describe exactly what the agent should build, fix, or compile..."
              className="mt-0.5 w-full rounded border border-rudraksha/30 bg-vibhuti/40 px-3 py-2 text-sm text-masi focus:border-sage focus:bg-shweta focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-telemetry text-[10px] uppercase text-rudraksha">
              Acceptance Criteria (Optional)
            </label>
            <textarea
              rows={2}
              value={sheet.acceptanceCriteria}
              onChange={(e) =>
                onUpdateJobSheet((s) => ({ ...s, acceptanceCriteria: e.target.value }))
              }
              placeholder="- How will you verify this job closed the bug/feature?"
              className="mt-0.5 w-full rounded border border-rudraksha/25 bg-vibhuti/35 px-3 py-1.5 font-telemetry text-xs text-masi focus:border-sage focus:bg-shweta focus:outline-none"
            />
          </div>
        </div>

        {/* Unified 4-Field Contract: Constraints & Budget */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="block font-telemetry text-[10px] uppercase text-rudraksha">
              Constraints &amp; Guardrails (Read/Write Paths, Brand Rules, Repo Hints)
            </label>
            <textarea
              value={sheet.constraints || ''}
              onChange={(e) =>
                onUpdateJobSheet((s) => ({ ...s, constraints: e.target.value }))
              }
              rows={2}
              placeholder="e.g. Never push to main; read-only GitHub crawl; write outputs to Sutra_Workspace/02_Sutra_CMS/yantra/"
              className="mt-1 w-full rounded border border-rudraksha/25 bg-shweta px-3 py-2 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-telemetry text-[10px] uppercase text-rudraksha">
              Budget / Try Cap
            </label>
            <input
              value={sheet.budget || '15 min, 1 try'}
              onChange={(e) =>
                onUpdateJobSheet((s) => ({ ...s, budget: e.target.value }))
              }
              placeholder="e.g. 15 min, 1 try"
              className="mt-1 w-full rounded border border-rudraksha/25 bg-shweta px-3 py-2 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
            />
            {sheet.recommendedRunner && (
              <p className="mt-1 font-telemetry text-[10px] text-sage">
                Chat suggested: <strong>{sheet.recommendedRunner}</strong>
              </p>
            )}
          </div>
        </div>

        {lastQueuedTicketId && (
          <div className="rounded border border-sage/40 bg-sage/10 px-3 py-2 font-telemetry text-xs text-sage">
            Live Ticket queued in Firestore as <strong>{lastQueuedTicketId}</strong> — open <strong>Agents</strong> to run or monitor.
          </div>
        )}

        {/* Included Yantra OS SDKs (Auto-Matched + Optional Overrides) */}
        <div className="rounded border border-rudraksha/20 bg-vibhuti/40 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-telemetry text-[10px] uppercase text-rudraksha">
                Included Yantra OS SDKs ({sheet.attachedTiles.length}/9)
              </p>
              <p className="text-[11px] text-masi/75">
                Agent auto-wires enabled SDKs into the right files unless you add a constraint in the SDK Drawer.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onAutoMatchSdks}
                className="inline-flex items-center gap-1 rounded border border-sage/40 bg-shweta px-2 py-1 font-telemetry text-[10px] font-bold text-sage hover:bg-sage hover:text-shweta"
              >
                <Sparkles className="h-3 w-3" />
                Auto-Match SDKs
              </button>
              <button
                type="button"
                onClick={onOpenSdkDrawer}
                className="inline-flex items-center gap-1 rounded bg-sage px-2.5 py-1 font-telemetry text-[10px] font-bold text-shweta hover:opacity-90"
              >
                <Package className="h-3 w-3" />
                SDK Drawer
              </button>
            </div>
          </div>

          {sheet.attachedTiles.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {sheet.attachedTiles.map((att) => {
                const def = GLOBAL_SDK_TILES.find((t) => t.id === att.tileId);
                return (
                  <span
                    key={att.tileId}
                    className="rounded-full bg-sage px-2.5 py-0.5 font-telemetry text-[10px] font-bold text-shweta"
                  >
                    ✓ {def?.shortLabel ?? att.tileId}
                    {att.commentOverride ? ' • +constraint' : ' • auto-wire'}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* 3-AXIS TASK PROFILER & OPENROUTER FALLBACK */}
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

            <div className="flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta p-0.5 font-telemetry text-[10px]">
              <button
                type="button"
                onClick={() => {
                  setCostGateConfirmed(false);
                  onUpdateJobSheet((s) => ({
                    ...s,
                    urgency: 'ASYNC_ZERO_COST' as UrgencyMode,
                    routeOverride: null,
                    agentOverride: null,
                    modelOverride: null,
                  }));
                }}
                className={`rounded px-2 py-0.5 transition ${
                  sheet.urgency === 'ASYNC_ZERO_COST'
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
                  onUpdateJobSheet((s) => ({
                    ...s,
                    urgency: 'INSTANT' as UrgencyMode,
                    routeOverride: null,
                    agentOverride: null,
                    modelOverride: null,
                  }));
                }}
                className={`rounded px-2 py-0.5 transition ${
                  sheet.urgency === 'INSTANT'
                    ? 'bg-masi font-bold text-shweta'
                    : 'text-rudraksha hover:text-masi'
                }`}
              >
                Instant (API)
              </button>
            </div>
          </div>

          <p className="mb-2.5 text-xs text-masi/85">{profile.rationale}</p>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div>
              <label className="block font-telemetry text-[10px] uppercase text-rudraksha">
                1. Route
              </label>
              <select
                value={profile.activeRoute}
                onChange={(e) => {
                  setCostGateConfirmed(false);
                  onUpdateJobSheet((s) => ({ ...s, routeOverride: e.target.value as RouteOption }));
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
                onChange={(e) =>
                  onUpdateJobSheet((s) => ({ ...s, agentOverride: e.target.value as AgentOption }))
                }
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
                  onUpdateJobSheet((s) => ({ ...s, modelOverride: e.target.value as ModelOption }));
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
              Target Branch: <code className="text-masi">{profile.targetScope}</code>
            </span>
            {profile.isOverridden && (
              <button
                type="button"
                onClick={() => {
                  setCostGateConfirmed(false);
                  onUpdateJobSheet((s) => ({
                    ...s,
                    routeOverride: null,
                    agentOverride: null,
                    modelOverride: null,
                  }));
                }}
                className="inline-flex items-center gap-1 font-bold text-agni hover:underline"
              >
                <RotateCcw className="h-3 w-3" />
                Revert to Recommended
              </button>
            )}
          </div>
        </div>

        {/* Phase B Retrofit Bundler */}
        {queuedTickets.length > 0 && (
          <div className="rounded border border-gold/50 bg-gold/10 p-2.5">
            <label className="flex cursor-pointer items-start gap-2">
              <input
                type="checkbox"
                checked={Boolean(sheet.bundleRetrofitTicketId)}
                onChange={(e) =>
                  onUpdateJobSheet((s) => ({
                    ...s,
                    bundleRetrofitTicketId: e.target.checked ? queuedTickets[0].id : null,
                  }))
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

        {/* Dispatch Actions */}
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
                downloadTextFile(`run-packet-${project.slug}.md`, profile.runPacketMd)
              }
              className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-[11px] text-rudraksha hover:border-sage"
            >
              <Download className="h-3.5 w-3.5" />
              Export .md
            </button>
          </div>

          <button
            disabled={profile.requiresCostGate && !costGateConfirmed}
            onClick={onDispatchJob}
            className="inline-flex items-center gap-1.5 rounded bg-agni px-4 py-2 font-telemetry text-xs font-bold uppercase tracking-wider text-shweta transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isOffline ? (
              <>
                <CloudOff className="h-3.5 w-3.5" />
                Save to Offline Outbox
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                {profile.activeRoute === 'ULTRA_QUEUE'
                  ? 'Queue for Ultra ($0)'
                  : profile.activeRoute === 'GH_ACTIONS'
                  ? 'Run on GH Actions ($0)'
                  : 'Dispatch Job'}
              </>
            )}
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
