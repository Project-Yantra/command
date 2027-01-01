import React, { useState } from 'react';
import {
  ChatAttachment,
  DiscussionThread,
  Project,
  ThreadLane,
} from '../types/command';
import { RamblerBar } from './RamblerBar';
import { Plus, Paperclip, ArrowRightCircle, BookOpen, Link2 } from 'lucide-react';

interface DiscussionsTabProps {
  project: Project;
  discussions: DiscussionThread[];
  activeThreadId: string | null;
  onSelectThread: (id: string) => void;
  onCreateThread: (lane: ThreadLane, title: string, linkedParentCode?: string) => void;
  onSendMessage: (threadId: string, text: string, attachments: ChatAttachment[]) => void;
  onLogToRegister: (thread: DiscussionThread, text: string) => void;
  onAppendToSummary: (text: string) => void;
}

const LANES: Array<{ id: ThreadLane; label: string; hint: string }> = [
  { id: 'REQ', label: 'Requirements (REQ)', hint: 'Core product rules & architecture' },
  { id: 'FEAT', label: 'Features (FEAT)', hint: 'New capabilities & workflows' },
  { id: 'BUG', label: 'Bugs (BUG)', hint: 'Defects linked to REQ / FEAT' },
];

export const DiscussionsTab: React.FC<DiscussionsTabProps> = ({
  project,
  discussions,
  activeThreadId,
  onSelectThread,
  onCreateThread,
  onSendMessage,
  onLogToRegister,
  onAppendToSummary,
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
                    <span className="font-bold">
                      {m.sender === 'USER' ? 'YOU' : 'YANTRA COMMAND'}
                    </span>
                    <span>{m.createdAt}</span>
                  </div>
                  <p className="text-masi">{m.text}</p>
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
