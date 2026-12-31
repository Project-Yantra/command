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
      [`Yantra Command Stage 1 Placeholder Artifact
File: ${item.filename}
Version: ${item.version}
Linter: PASS`],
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
    <section className="rounded-lg border border-rudraksha/25 bg-vibhuti/40 p-4">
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
                  ? 'border-agni bg-agni text-shweta'
                  : 'border-rudraksha/25 bg-shweta text-rudraksha hover:border-agni'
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
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {visible.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 rounded border border-rudraksha/20 bg-shweta p-2.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-vibhuti px-1.5 py-0.5 font-telemetry text-[9px] font-bold text-rudraksha">
                    {item.kind}
                  </span>
                  <span className="truncate font-serif text-sm font-semibold text-masi">
                    {item.filename}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2 font-telemetry text-[10px] text-rudraksha">
                  <span>{item.version}</span>
                  <span>• {item.createdAt}</span>
                  {item.linterPassed && (
                    <span className="inline-flex items-center gap-0.5 text-masi">
                      <CheckCircle2 className="h-3 w-3 text-agni" />
                      0 drift
                    </span>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  onClick={() => onTogglePin(item.id)}
                  className={`rounded p-1.5 ${
                    item.isPinned ? 'text-agni' : 'text-rudraksha/50 hover:text-masi'
                  }`}
                  title={item.isPinned ? 'Unpin artifact' : 'Pin artifact'}
                >
                  <Pin className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => handleOpen(item)}
                  className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-vibhuti px-2 py-1 font-telemetry text-[10px] text-masi hover:border-agni"
                >
                  {item.url.startsWith('http') ? (
                    <ExternalLink className="h-3 w-3" />
                  ) : (
                    <Download className="h-3 w-3" />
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
