import React, { useState } from 'react';
import { BacklogItem } from '../types/command';
import { Bug, Sparkles, Plus, CheckCircle2 } from 'lucide-react';

interface BacklogPanelProps {
  items: BacklogItem[];
  onAddItem: (kind: 'BUG' | 'FEATURE', title: string) => void;
  onToggleDone: (id: string) => void;
}

export const BacklogPanel: React.FC<BacklogPanelProps> = ({
  items,
  onAddItem,
  onToggleDone,
}) => {
  const [kind, setKind] = useState<'BUG' | 'FEATURE'>('BUG');
  const [title, setTitle] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddItem(kind, title.trim());
    setTitle('');
  };

  return (
    <section className="rounded-lg border border-rudraksha/25 bg-shweta p-4 shadow-sm">
      <div className="mb-3 border-b border-rudraksha/15 pb-2">
        <p className="font-telemetry text-[10px] uppercase tracking-widest text-rudraksha">
          AGENT-EVALUATED BACKLOG • INJECTED INTO NEXT BUILD
        </p>
        <h3 className="font-serif text-xl font-semibold text-masi">
          Known Bugs &amp; Planned Features
        </h3>
      </div>

      <form onSubmit={handleAdd} className="mb-4 flex flex-wrap gap-2">
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as 'BUG' | 'FEATURE')}
          className="rounded border border-rudraksha/30 bg-vibhuti px-2.5 py-1.5 font-telemetry text-xs text-masi"
        >
          <option value="BUG">BUG</option>
          <option value="FEATURE">FEATURE</option>
        </select>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Log a known bug or feature for agents to evaluate in the next build..."
          className="min-w-[200px] flex-1 rounded border border-rudraksha/25 bg-vibhuti/40 px-3 py-1.5 text-sm text-masi focus:border-sage focus:bg-shweta focus:outline-none"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1 rounded bg-sage px-3 py-1.5 font-telemetry text-xs font-bold uppercase text-shweta hover:opacity-90"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </form>

      {items.length === 0 ? (
        <p className="py-4 text-center font-telemetry text-xs text-rudraksha">
          No open bugs or features logged for this project.
        </p>
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className={`flex items-center justify-between gap-2 rounded border p-2.5 ${
                item.status === 'DONE'
                  ? 'border-sage/30 bg-sage/5 opacity-70'
                  : 'border-rudraksha/20 bg-vibhuti/40'
              }`}
            >
              <div className="flex items-start gap-2">
                {item.kind === 'BUG' ? (
                  <Bug className="mt-0.5 h-4 w-4 shrink-0 text-agni" />
                ) : (
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                      {item.kind}
                    </span>
                    <span className="font-telemetry text-[10px] text-rudraksha/70">
                      {item.createdAt}
                    </span>
                  </div>
                  <p
                    className={`text-sm ${
                      item.status === 'DONE' ? 'line-through text-masi/60' : 'text-masi'
                    }`}
                  >
                    {item.title}
                  </p>
                </div>
              </div>

              <button
                onClick={() => onToggleDone(item.id)}
                className={`inline-flex shrink-0 items-center gap-1 rounded border px-2 py-1 font-telemetry text-[10px] ${
                  item.status === 'DONE'
                    ? 'border-sage bg-sage text-shweta'
                    : 'border-rudraksha/25 bg-shweta text-rudraksha hover:border-sage'
                }`}
              >
                <CheckCircle2 className="h-3 w-3" />
                {item.status === 'DONE' ? 'Done' : 'Mark Done'}
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
