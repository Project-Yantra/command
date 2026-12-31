import React, { useState } from 'react';
import { ArtifactItem, ArtifactKind } from '../types/command';
import { Pin, Download, ExternalLink, CheckCircle2 } from 'lucide-react';

interface ArtifactsShelfProps {
  artifacts: ArtifactItem[];
  onTogglePin: (artifactId: string) => void;
}

const FILTERS: Array<'ALL' | ArtifactKind> = ['ALL', 'PR', 'PDF', 'DOCX', 'XLSX', 'ZIP', 'URL'];

export const ArtifactsShelf: React.FC<ArtifactsShelfProps> = ({ artifacts, onTogglePin }) => {
  const [filter, setFilter] = useState<'ALL' | ArtifactKind>('ALL');

  const visible = artifacts
    .filter((a) => filter === 'ALL' || a.kind === filter)
    .sort((a, b) => Number(b.isPinned) - Number(a.isPinned));

  const handleOpen = (item: ArtifactItem) => {
    if (item.url.startsWith('http')) {
      window.open(item.url, '_blank', 'noopener,noreferrer');
      return;
    }
    const blob = new Blob(
      [
        `Yantra Command Stage 1 Placeholder Artifact\nFile: ${item.filename}\nVersion: ${item.version}\nLinter: PASS`,
      ],
      { type: 'text/plain;charset=utf-8' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = item.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="rounded-lg border border-rudraksha/25 bg-shweta p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-rudraksha/15 pb-2">
        <div>
          <p className="font-telemetry text-[10px] uppercase tracking-widest text-rudraksha">
            1-TAP DOWNLOADS • SUTRA INTRANET MIRROR (STAGE 2)
          </p>
          <h3 className="font-serif text-xl font-semibold text-masi">Shared Artifacts Shelf</h3>
        </div>
        <div className="flex flex-wrap gap-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded border px-2 py-0.5 font-telemetry text-[10px] ${
                filter === f
                  ? 'border-masi bg-masi text-shweta'
                  : 'border-rudraksha/25 bg-vibhuti/60 text-rudraksha hover:border-sage'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="py-4 text-center font-telemetry text-xs text-rudraksha">
          No artifacts match filter [{filter}].
        </p>
      ) : (
        <div className="space-y-2">
          {visible.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded border border-rudraksha/20 bg-vibhuti/40 p-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-shweta px-1.5 py-0.5 font-telemetry text-[10px] font-bold text-rudraksha border border-rudraksha/20">
                    {item.kind}
                  </span>
                  <span className="break-all font-serif text-base font-semibold text-masi">
                    {item.filename}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-3 font-telemetry text-[10px] text-rudraksha">
                  <span>{item.version}</span>
                  <span>• {item.createdAt}</span>
                  {item.linterPassed && (
                    <span className="inline-flex items-center gap-1 font-bold text-sage">
                      <CheckCircle2 className="h-3 w-3" />
                      0 drift PASS
                    </span>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  onClick={() => onTogglePin(item.id)}
                  className={`rounded p-1.5 ${
                    item.isPinned ? 'text-agni' : 'text-rudraksha/50 hover:text-masi'
                  }`}
                  title={item.isPinned ? 'Unpin artifact' : 'Pin artifact'}
                >
                  <Pin className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleOpen(item)}
                  className="inline-flex items-center gap-1 rounded border border-sage/40 bg-sage/10 px-2.5 py-1 font-telemetry text-[11px] font-bold text-sage hover:bg-sage hover:text-shweta"
                >
                  {item.url.startsWith('http') ? (
                    <ExternalLink className="h-3.5 w-3.5" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  1-Tap
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
