import React, { useState } from 'react';
import { useEffect } from 'react';
import {
  ChatAttachment,
  ChatModelOption,
  DiscussionThread,
  Project,
  RecommendedRunner,
  ThreadLane,
  TicketDraft,
} from '../types/command';
import { RamblerBar } from './RamblerBar';
import { getPythonWorkerJob, WorkerJobDetail } from '../lib/workerBridge';
import { approveTicketDraft } from '../lib/chatOrchestratorBridge';
import {
  Plus,
  Paperclip,
  ArrowRightCircle,
  BookOpen,
  Link2,
  Download,
  Cpu,
  Loader2,
  CheckCircle2,
  ClipboardCheck,
  AlertTriangle,
} from 'lucide-react';

interface DiscussionsTabProps {
  project: Project;
  discussions: DiscussionThread[];
  activeThreadId: string | null;
  availableModels: ChatModelOption[];
  selectedModelId: string;
  onSelectModel: (modelId: string) => void;
  onSelectThread: (id: string) => void;
  onCreateThread: (lane: ThreadLane, title: string, linkedParentCode?: string) => void;
  onSendMessage: (threadId: string, text: string, attachments: ChatAttachment[]) => void;
  onLogToRegister: (thread: DiscussionThread, text: string) => void;
  onAppendToSummary: (text: string) => void;
  onLoadDraftToJobSheet: (draft: TicketDraft) => void;
}

const InlineWorkerJobCard: React.FC<{ jobId: string }> = ({ jobId }) => {
  const [job, setJob] = useState<WorkerJobDetail | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const poll = async () => {
      try {
        const res = await getPythonWorkerJob(jobId);
        if (!active) return;
        setJob(res.job);
        if (res.job.status === 'queued' || res.job.status === 'running') {
          timer = setTimeout(poll, 3500);
        }
      } catch (e: unknown) {
        if (active) setErr(e instanceof Error ? e.message : 'Unable to check job');
      }
    };

    poll();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [jobId]);

  const downloadArtifact = (art: WorkerJobDetail['artifacts'][number]) => {
    if (!art.base64) return;
    const bin = atob(art.base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blob = new Blob([bytes], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = art.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (err) {
    return (
      <div className="mt-2 inline-flex items-center gap-1.5 rounded border border-terracotta/30 bg-terracotta/5 px-2.5 py-1 font-telemetry text-[10px] text-terracotta">
        <AlertTriangle className="h-3 w-3" />
        Worker {jobId}: {err}
      </div>
    );
  }

  const status = job?.status || 'queued';
  const artifacts = job?.artifacts || [];

  return (
    <div className="mt-2 rounded border border-rudraksha/25 bg-shweta p-2 font-telemetry text-[11px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-bold text-masi">
          {status === 'completed' ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-sage" />
          ) : status === 'failed' ? (
            <AlertTriangle className="h-3.5 w-3.5 text-terracotta" />
          ) : (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-terracotta" />
          )}
          <Cpu className="h-3 w-3 text-rudraksha" />
          {job?.title || `Worker ${jobId}`}
        </span>
        <span className="uppercase text-[10px] text-rudraksha">{status}</span>
      </div>
      {artifacts.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {artifacts.map((art, i) => (
            <button
              key={`${art.name}-${i}`}
              type="button"
              disabled={!art.base64}
              onClick={() => downloadArtifact(art)}
              className="inline-flex items-center gap-1 rounded bg-masi px-2.5 py-1 text-[10px] font-bold text-shweta hover:bg-terracotta disabled:opacity-50"
            >
              <Download className="h-3 w-3" />
              {art.name} ({Math.max(1, Math.round(art.sizeBytes / 1024))} KB)
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const LANES: Array<{ id: ThreadLane; label: string; hint: string }> = [
  { id: 'REQ', label: 'Requirements (REQ)', hint: 'Core product rules & architecture' },
  { id: 'FEAT', label: 'Features (FEAT)', hint: 'New capabilities & workflows' },
  { id: 'BUG', label: 'Bugs (BUG)', hint: 'Defects linked to REQ / FEAT' },
];

const RUNNER_BADGES: Record<RecommendedRunner, { label: string; style: string }> = {
  HERMES_AUTONOMOUS: {
    label: 'Hermes Autonomous Runner',
    style: 'border-terracotta/40 bg-terracotta/10 text-terracotta',
  },
  DIRECT_KOSH_LLM: {
    label: 'Direct Kosh LLM (Instant)',
    style: 'border-sage/40 bg-sage/10 text-sage',
  },
  PYTHON_WORKER: {
    label: 'Python Worker (Cloud Run)',
    style: 'border-masi/30 bg-masi/10 text-masi',
  },
  YANTRA_PDF: {
    label: 'Yantra PDF Publisher',
    style: 'border-rudraksha/40 bg-vibhuti text-rudraksha',
  },
};

const InlineTicketDraftCard: React.FC<{
  initialDraft: TicketDraft;
  onLoadToJobSheet: (draft: TicketDraft) => void;
}> = ({ initialDraft, onLoadToJobSheet }) => {
  const [title, setTitle] = useState(initialDraft.title);
  const [outcome, setOutcome] = useState(initialDraft.outcome);
  const [constraints, setConstraints] = useState(initialDraft.constraints);
  const [verify, setVerify] = useState(initialDraft.verify);
  const [budget, setBudget] = useState(initialDraft.budget);
  const [providerBucket, setProviderBucket] = useState<'ultra' | 'openrouter'>(
    initialDraft.providerBucket || 'ultra'
  );
  const [status, setStatus] = useState<'DRAFT' | 'QUEUED' | 'DISMISSED'>(
    initialDraft.status || 'DRAFT'
  );
  const [queuedTicketId, setQueuedTicketId] = useState<string>(initialDraft.queuedTicketId || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const badge = RUNNER_BADGES[initialDraft.recommendedAgent] || RUNNER_BADGES.HERMES_AUTONOMOUS;

  const handleApprove = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await approveTicketDraft({
        project: initialDraft.project || 'general',
        title,
        outcome,
        constraints,
        verify,
        budget,
        providerBucket,
      });
      setQueuedTicketId(res.ticket.ticketId);
      setStatus('QUEUED');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to queue ticket');
    } finally {
      setSubmitting(false);
    }
  };

  if (status === 'DISMISSED') {
    return (
      <div className="mt-2 rounded border border-dashed border-rudraksha/25 bg-vibhuti/40 px-3 py-1.5 font-telemetry text-[10px] text-rudraksha">
        Draft dismissed: <span className="line-through">{title}</span>
      </div>
    );
  }

  return (
    <div className="mt-2.5 space-y-2.5 rounded-lg border border-terracotta/35 bg-shweta p-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rudraksha/15 pb-2">
        <div className="flex items-center gap-1.5">
          <ClipboardCheck className="h-4 w-4 text-terracotta" />
          <span className="font-telemetry text-[10px] font-bold uppercase tracking-wider text-masi">
            4-Field Ticket Draft (Inspect &amp; Edit)
          </span>
        </div>
        <span className={`rounded border px-2 py-0.5 font-telemetry text-[10px] font-bold ${badge.style}`}>
          Recommended: {badge.label}
        </span>
      </div>

      <p className="rounded bg-vibhuti/55 px-2.5 py-1.5 font-telemetry text-[11px] text-masi">
        <strong className="text-rudraksha">Why this agent:</strong> {initialDraft.agentRationale}
      </p>

      {error && (
        <div className="rounded border border-terracotta/40 bg-terracotta/10 px-2.5 py-1.5 font-telemetry text-[11px] text-terracotta">
          {error}
        </div>
      )}

      {status === 'QUEUED' ? (
        <div className="flex items-center justify-between gap-2 rounded border border-sage/40 bg-sage/10 px-3 py-2 font-telemetry text-xs text-sage">
          <span className="flex items-center gap-1.5 font-bold">
            <CheckCircle2 className="h-4 w-4" />
            Approved &amp; Queued as {queuedTicketId}
          </span>
          <span className="text-[10px] text-masi">Open Agents to run or monitor</span>
        </div>
      ) : (
        <div className="space-y-2">
          <div>
            <label className="mb-0.5 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
              Title
            </label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-0.5 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
              1. Outcome
            </label>
            <textarea
              rows={2}
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
              className="w-full rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-0.5 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
              2. Constraints
            </label>
            <textarea
              rows={2}
              value={constraints}
              onChange={(e) => setConstraints(e.target.value)}
              className="w-full rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-0.5 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
              3. Verify
            </label>
            <textarea
              rows={2}
              value={verify}
              onChange={(e) => setVerify(e.target.value)}
              className="w-full rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-0.5 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                4. Budget
              </label>
              <input
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="w-full rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-0.5 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                Provider Bucket
              </label>
              <select
                value={providerBucket}
                onChange={(e) => setProviderBucket(e.target.value === 'openrouter' ? 'openrouter' : 'ultra')}
                className="w-full rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
              >
                <option value="ultra">Ultra Bucket (Gemini)</option>
                <option value="openrouter">OpenRouter</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setStatus('DISMISSED')}
              className="rounded border border-rudraksha/25 px-2.5 py-1 font-telemetry text-[11px] text-rudraksha hover:text-masi"
            >
              Dismiss
            </button>
            <button
              type="button"
              onClick={() =>
                onLoadToJobSheet({
                  ...initialDraft,
                  title,
                  outcome,
                  constraints,
                  verify,
                  budget,
                  providerBucket,
                })
              }
              className="inline-flex items-center gap-1.5 rounded border border-sage/50 bg-sage/10 px-3 py-1 font-telemetry text-[11px] font-bold uppercase text-sage hover:bg-sage hover:text-shweta"
              title="Open in Job Sheet to review Task Profiler (T0-T3), SDK tiles, and Mudra Cost Gate"
            >
              <ArrowRightCircle className="h-3.5 w-3.5" />
              Review in Job Sheet
            </button>
            <button
              type="button"
              onClick={handleApprove}
              disabled={submitting || !title.trim() || !outcome.trim()}
              className="inline-flex items-center gap-1.5 rounded bg-masi px-3 py-1 font-telemetry text-[11px] font-bold uppercase text-shweta hover:bg-terracotta disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              {submitting ? 'Queuing...' : 'Quick Approve & Queue'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const DiscussionsTab: React.FC<DiscussionsTabProps> = ({
  project,
  discussions,
  activeThreadId,
  availableModels,
  selectedModelId,
  onSelectModel,
  onSelectThread,
  onCreateThread,
  onSendMessage,
  onLogToRegister,
  onAppendToSummary,
  onLoadDraftToJobSheet,
}) => {
  const [selectedLane, setSelectedLane] = useState<ThreadLane>('BUG');

  const laneThreads = discussions.filter((d) => d.lane === selectedLane);
  const activeThread =
    laneThreads.find((d) => d.id === activeThreadId) || laneThreads[0] || null;

  const parentCodes = project.register
    .filter((r) => r.kind === 'REQ' || r.kind === 'FEAT')
    .map((r) => r.code);

  const handleNewThread = () => {
    const raw = window.prompt(`New ${selectedLane} thread title (e.g., #fix-export):`, '#new-topic');
    if (!raw || !raw.trim()) return;
    let linkedParent: string | undefined;
    if (selectedLane !== 'REQ' && parentCodes.length > 0) {
      const pick = window.prompt(
        `Link to parent REQ/FEAT code? (${parentCodes.join(', ')}) — leave blank if none:`,
        parentCodes[0]
      );
      if (pick && pick.trim()) linkedParent = pick.trim().toUpperCase();
    }
    const title = raw.trim().startsWith('#') ? raw.trim() : `#${raw.trim()}`;
    onCreateThread(selectedLane, title, linkedParent);
  };

  const lastUserMsg = activeThread
    ? [...activeThread.messages].reverse().find((m) => m.sender === 'USER')?.text ||
      activeThread.title
    : '';

  return (
    <div className="space-y-4">
      {/* 3 Async Lane Switcher */}
      <div className="grid grid-cols-3 gap-2">
        {LANES.map((lane) => {
          const count = discussions.filter((d) => d.lane === lane.id).length;
          const active = selectedLane === lane.id;
          return (
            <button
              key={lane.id}
              onClick={() => setSelectedLane(lane.id)}
              className={`rounded-lg border p-2.5 text-left transition ${
                active
                  ? 'border-masi bg-masi text-shweta shadow-sm'
                  : 'border-rudraksha/25 bg-shweta text-masi hover:border-sage'
              }`}
            >
              <div className="flex items-center justify-between font-telemetry text-xs font-bold">
                <span>{lane.label}</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] ${
                    active ? 'bg-shweta/20 text-shweta' : 'bg-vibhuti text-rudraksha'
                  }`}
                >
                  {count}
                </span>
              </div>
              <p className={`mt-0.5 text-[11px] ${active ? 'text-shweta/75' : 'text-rudraksha'}`}>
                {lane.hint}
              </p>
            </button>
          );
        })}
      </div>

      {/* Threads in Active Lane */}
      <div className="flex flex-wrap items-center gap-1.5">
        {laneThreads.map((th) => (
          <button
            key={th.id}
            onClick={() => onSelectThread(th.id)}
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 font-telemetry text-xs transition ${
              activeThread?.id === th.id
                ? 'border-agni bg-agni font-bold text-shweta'
                : 'border-rudraksha/25 bg-shweta text-masi hover:border-agni'
            }`}
          >
            <span>{th.title}</span>
            {th.linkedParentCode && (
              <span
                className={`inline-flex items-center gap-0.5 rounded px-1 text-[9px] ${
                  activeThread?.id === th.id
                    ? 'bg-shweta/20 text-shweta'
                    : 'bg-vibhuti text-rudraksha'
                }`}
              >
                <Link2 className="h-2.5 w-2.5" />
                {th.linkedParentCode}
              </span>
            )}
          </button>
        ))}
        <button
          onClick={handleNewThread}
          className="inline-flex items-center gap-1 rounded border border-dashed border-rudraksha/40 bg-shweta px-2.5 py-1 font-telemetry text-xs text-rudraksha hover:border-sage hover:text-sage"
        >
          <Plus className="h-3.5 w-3.5" />
          New {selectedLane} Thread
        </button>
      </div>

      {/* Active Thread Conversation */}
      {activeThread ? (
        <section className="overflow-hidden rounded-lg border border-rudraksha/25 bg-shweta shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rudraksha/15 bg-vibhuti/60 px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2 font-telemetry text-xs">
              <span className="rounded bg-masi px-1.5 py-0.5 text-[10px] font-bold text-shweta">
                {activeThread.lane}
              </span>
              <span className="font-bold text-masi">{activeThread.title}</span>
              {activeThread.linkedParentCode && (
                <span className="rounded border border-sage/35 bg-sage/10 px-2 py-0.5 text-[10px] font-bold text-sage">
                  Linked to {activeThread.linkedParentCode}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => onLogToRegister(activeThread, lastUserMsg)}
                className="inline-flex items-center gap-1 rounded bg-sage px-2.5 py-1 font-telemetry text-[10px] font-bold uppercase text-shweta hover:opacity-90"
              >
                <ArrowRightCircle className="h-3 w-3" />
                Log to Register
              </button>
              <button
                onClick={() => onAppendToSummary(`- [${activeThread.lane} ${activeThread.title}] ${lastUserMsg}`)}
                className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2.5 py-1 font-telemetry text-[10px] text-masi hover:border-sage"
              >
                <BookOpen className="h-3 w-3 text-sage" />
                + SUMMARY.md
              </button>
            </div>
          </div>

          <div className="max-h-72 space-y-2.5 overflow-y-auto p-4">
            {activeThread.messages.length === 0 ? (
              <p className="py-4 text-center font-telemetry text-xs text-rudraksha">
                Start discussing this {activeThread.lane} below. Voice, text, and screenshots work offline too.
              </p>
            ) : (
              activeThread.messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded border p-3 text-sm ${
                    m.sender === 'USER'
                      ? 'border-rudraksha/20 bg-vibhuti/60'
                      : 'border-sage/25 bg-sage/5'
                  }`}
                >
                  <div className="mb-0.5 flex items-center justify-between font-telemetry text-[10px] text-rudraksha">
                    <span className="flex items-center gap-1.5 font-bold">
                      {m.sender === 'USER' ? 'YOU' : 'YANTRA COMMAND'}
                      {m.modelUsed && (
                        <span className="rounded bg-vibhuti px-1.5 py-0.5 text-[9px] font-normal text-rudraksha">
                          {m.modelUsed}
                        </span>
                      )}
                    </span>
                    <span>{m.createdAt}</span>
                  </div>
                  <p className="whitespace-pre-wrap text-masi">{m.text}</p>
                  {m.workerJobIds && m.workerJobIds.length > 0 && (
                    <div className="space-y-1.5">
                      {m.workerJobIds.map((jid) => (
                        <InlineWorkerJobCard key={jid} jobId={jid} />
                      ))}
                    </div>
                  )}
                  {m.ticketDrafts && m.ticketDrafts.length > 0 && (
                    <div className="space-y-2">
                      {m.ticketDrafts.map((draft) => (
                        <InlineTicketDraftCard key={draft.id} initialDraft={draft} onLoadToJobSheet={onLoadDraftToJobSheet} />
                      ))}
                    </div>
                  )}
                  {m.attachments && m.attachments.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {m.attachments.map((att) => (
                        <span
                          key={att.id}
                          className="inline-flex items-center gap-1 rounded border border-sage/30 bg-shweta px-2 py-0.5 font-telemetry text-[10px] text-masi"
                        >
                          <Paperclip className="h-3 w-3 text-sage" />
                          {att.name} ({att.sizeLabel})
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <RamblerBar
            onSendMessage={(text, atts) => onSendMessage(activeThread.id, text, atts)}
            availableModels={availableModels}
            selectedModelId={selectedModelId}
            onSelectModel={onSelectModel}
            zdrRequired={project.zdrRequired}
          />
        </section>
      ) : (
        <div className="rounded-lg border border-dashed border-rudraksha/30 bg-shweta p-6 text-center font-telemetry text-xs text-rudraksha">
          No {selectedLane} threads yet. Click <strong>+ New {selectedLane} Thread</strong> above.
        </div>
      )}
    </div>
  );
};
