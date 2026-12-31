import React, { useState } from 'react';
import { MemoryBlockType, MemoryPromotion, Project } from '../types/command';
import { ShieldCheck, Check, X, Sparkles } from 'lucide-react';

interface MemoryVaultPanelProps {
  project: Project;
  pendingPromotions: MemoryPromotion[];
  onApprovePromotion: (promoId: string) => void;
  onDismissPromotion: (promoId: string) => void;
  onProposeDecision: (targetBlock: MemoryBlockType, text: string) => void;
}

const BLOCKS: MemoryBlockType[] = ['VISION', 'DECISIONS', 'AGENTS_MD', 'BRAND_RULES', 'CHANGELOG'];

export const MemoryVaultPanel: React.FC<MemoryVaultPanelProps> = ({
  project,
  pendingPromotions,
  onApprovePromotion,
  onDismissPromotion,
  onProposeDecision,
}) => {
  const [activeBlock, setActiveBlock] = useState<MemoryBlockType>('DECISIONS');
  const [draftDecision, setDraftDecision] = useState('');

  const activePromos = pendingPromotions.filter((p) => p.status === 'PENDING');
  const totalChars = Object.values(project.memory).join('').length;
  const estTokens = Math.round(totalChars / 4);

  const handlePropose = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftDecision.trim()) return;
    onProposeDecision(activeBlock, draftDecision.trim());
    setDraftDecision('');
  };

  return (
    <section className="rounded-lg border border-rudraksha/25 bg-shweta p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-rudraksha/15 pb-2">
        <div>
          <p className="font-telemetry text-[10px] uppercase tracking-widest text-rudraksha">
            PROJECT BRAIN • SHARED ACROSS ALL {project.name.toUpperCase()} THREADS
          </p>
          <h3 className="font-serif text-xl font-semibold text-masi">
            Living Memory Vault (&lt;4k Tokens)
          </h3>
        </div>
        <span className="inline-flex items-center gap-1 rounded border border-sage/35 bg-sage/10 px-2 py-0.5 font-telemetry text-[11px] font-bold text-sage">
          <ShieldCheck className="h-3.5 w-3.5" />
          ~{estTokens} / 4,000 TOKENS
        </span>
      </div>

      {activePromos.length > 0 && (
        <div className="mb-3 space-y-2">
          {activePromos.map((promo) => (
            <div
              key={promo.id}
              className="rounded border-l-4 border-gold bg-gold/10 p-3 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                  <Sparkles className="h-3.5 w-3.5 text-gold" />
                  Pending Promotion Gate → {promo.targetBlock}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => onApprovePromotion(promo.id)}
                    className="inline-flex items-center gap-1 rounded bg-sage px-2.5 py-1 font-telemetry text-[10px] font-bold text-shweta hover:opacity-90"
                  >
                    <Check className="h-3 w-3" />
                    Approve
                  </button>
                  <button
                    onClick={() => onDismissPromotion(promo.id)}
                    className="inline-flex items-center gap-1 rounded border border-rudraksha/30 bg-shweta px-2 py-1 font-telemetry text-[10px] text-rudraksha hover:bg-vibhuti"
                  >
                    <X className="h-3 w-3" />
                    Dismiss
                  </button>
                </div>
              </div>
              <p className="mt-1.5 font-serif text-sm font-semibold text-masi">{promo.summary}</p>
              <p className="mt-1 rounded bg-shweta p-2 font-telemetry text-[11px] text-masi/85">
                {promo.proposedAddition}
              </p>
            </div>
          ))}
        </div>
      )}

      <div className="mb-2 flex flex-wrap gap-1.5">
        {BLOCKS.map((b) => (
          <button
            key={b}
            onClick={() => setActiveBlock(b)}
            className={`rounded border px-2.5 py-1 font-telemetry text-[11px] transition ${
              activeBlock === b
                ? 'border-masi bg-masi text-shweta'
                : 'border-rudraksha/25 bg-vibhuti/60 text-rudraksha hover:border-sage'
            }`}
          >
            {b}
          </button>
        ))}
      </div>

      <div className="whitespace-pre-wrap rounded border border-rudraksha/20 bg-vibhuti/40 p-3 text-sm leading-relaxed text-masi">
        {project.memory[activeBlock]}
      </div>

      <form onSubmit={handlePropose} className="mt-2.5 flex gap-2">
        <input
          type="text"
          value={draftDecision}
          onChange={(e) => setDraftDecision(e.target.value)}
          placeholder={`Propose addition to ${activeBlock} (routes through Promotion Gate)...`}
          className="flex-1 rounded border border-rudraksha/25 bg-vibhuti/40 px-3 py-1.5 text-sm text-masi placeholder:text-rudraksha/55 focus:border-sage focus:bg-shweta focus:outline-none"
        />
        <button
          type="submit"
          className="rounded border border-sage bg-sage px-3 py-1.5 font-telemetry text-[11px] font-bold text-shweta hover:opacity-90"
        >
          Propose
        </button>
      </form>
    </section>
  );
};
