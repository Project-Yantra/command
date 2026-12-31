import React, { useRef, useState } from 'react';
import { LibraryDoc, MemoryBlockType, Project } from '../types/command';
import { MemoryVaultPanel } from './MemoryVaultPanel';
import { BookOpen, FileText, Upload, Edit3, Check } from 'lucide-react';

interface BriefLibraryTabProps {
  project: Project;
  onUpdateSummary: (summaryMd: string) => void;
  onAddLibraryDoc: (doc: LibraryDoc) => void;
  onApprovePromotion: (promoId: string) => void;
  onDismissPromotion: (promoId: string) => void;
  onProposeDecision: (targetBlock: MemoryBlockType, text: string) => void;
}

export const BriefLibraryTab: React.FC<BriefLibraryTabProps> = ({
  project,
  onUpdateSummary,
  onAddLibraryDoc,
  onApprovePromotion,
  onDismissPromotion,
  onProposeDecision,
}) => {
  const [editingSummary, setEditingSummary] = useState(false);
  const [summaryDraft, setSummaryDraft] = useState(project.summaryMd);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleSaveSummary = () => {
    onUpdateSummary(summaryDraft);
    setEditingSummary(false);
  };

  const handleUploadDoc = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    onAddLibraryDoc({
      id: `lib-${Date.now()}`,
      name: file.name,
      kind: file.name.toLowerCase().includes('prd') ? 'PRD' : 'SPEC',
      sizeLabel: sizeKb > 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`,
      uploadedAt: new Date().toISOString().slice(0, 10),
      excerpt: 'Externally uploaded reference document cached locally in IndexedDB.',
    });
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      {/* Living SUMMARY.md */}
      <section className="rounded-lg border border-rudraksha/25 bg-shweta p-4 shadow-sm">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-rudraksha/15 pb-2">
          <div>
            <p className="font-telemetry text-[10px] uppercase tracking-widest text-sage">
              PROJECT FULCRUM • SYNTHESIS OF ALL THREADS SO FAR
            </p>
            <h3 className="flex items-center gap-2 font-serif text-xl font-semibold text-masi">
              <BookOpen className="h-4 w-4 text-sage" />
              Living SUMMARY.md
            </h3>
          </div>
          {editingSummary ? (
            <button
              onClick={handleSaveSummary}
              className="inline-flex items-center gap-1 rounded bg-sage px-3 py-1 font-telemetry text-xs font-bold text-shweta hover:opacity-90"
            >
              <Check className="h-3.5 w-3.5" />
              Save SUMMARY.md
            </button>
          ) : (
            <button
              onClick={() => {
                setSummaryDraft(project.summaryMd);
                setEditingSummary(true);
              }}
              className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-vibhuti px-2.5 py-1 font-telemetry text-xs text-masi hover:border-sage"
            >
              <Edit3 className="h-3.5 w-3.5 text-rudraksha" />
              Edit Summary
            </button>
          )}
        </div>

        {editingSummary ? (
          <textarea
            rows={6}
            value={summaryDraft}
            onChange={(e) => setSummaryDraft(e.target.value)}
            className="w-full rounded border border-sage/40 bg-vibhuti/40 p-3 font-telemetry text-xs text-masi focus:border-sage focus:bg-shweta focus:outline-none"
          />
        ) : (
          <div className="whitespace-pre-wrap rounded border border-rudraksha/15 bg-vibhuti/40 p-3 text-sm leading-relaxed text-masi">
            {project.summaryMd}
          </div>
        )}
      </section>

      {/* Reference Library */}
      <section className="rounded-lg border border-rudraksha/25 bg-shweta p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-rudraksha/15 pb-2">
          <div>
            <p className="font-telemetry text-[10px] uppercase tracking-widest text-rudraksha">
              EXTERNAL REQUIREMENTS &amp; SPECS • CACHED OFFLINE
            </p>
            <h3 className="font-serif text-xl font-semibold text-masi">Reference Library</h3>
          </div>
          <div>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.docx,.md,.txt,.xlsx"
              onChange={handleUploadDoc}
              className="hidden"
            />
            <button
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded border border-sage bg-sage/10 px-3 py-1.5 font-telemetry text-xs font-bold text-sage hover:bg-sage hover:text-shweta"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Requirement Doc
            </button>
          </div>
        </div>

        {project.library.length === 0 ? (
          <p className="py-3 text-center font-telemetry text-xs text-rudraksha">
            No external documents uploaded yet. Upload PRDs, blueprints, or specs to keep them with this project.
          </p>
        ) : (
          <div className="space-y-2">
            {project.library.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded border border-rudraksha/20 bg-vibhuti/40 p-3"
              >
                <div className="flex items-start gap-2.5">
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 text-sage" />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded border border-rudraksha/20 bg-shweta px-1.5 py-0.5 font-telemetry text-[10px] font-bold text-rudraksha">
                        {doc.kind}
                      </span>
                      <span className="font-serif text-base font-semibold text-masi">
                        {doc.name}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-masi/80">{doc.excerpt}</p>
                  </div>
                </div>
                <span className="font-telemetry text-[10px] text-rudraksha">
                  {doc.sizeLabel} • {doc.uploadedAt}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Project Brain (<4k Memory Vault) */}
      <MemoryVaultPanel
        project={project}
        pendingPromotions={project.pendingPromotions}
        onApprovePromotion={onApprovePromotion}
        onDismissPromotion={onDismissPromotion}
        onProposeDecision={onProposeDecision}
      />
    </div>
  );
};
