import React from 'react';
import { X, Compass } from 'lucide-react';

interface QuickGuideModalProps {
  onClose: () => void;
}

export const QuickGuideModal: React.FC<QuickGuideModalProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-masi/50 p-4 backdrop-blur-sm">
      <div className="relative max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-lg border border-rudraksha/30 bg-shweta p-6 shadow-xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded p-1.5 text-rudraksha hover:bg-vibhuti"
          aria-label="Close Quick Guide"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2 text-sage">
          <Compass className="h-5 w-5" />
          <span className="font-telemetry text-[11px] uppercase tracking-widest">
            C2 / PSAP DISPATCH GUIDE • v1.4
          </span>
        </div>
        <h2 className="mt-1 font-serif text-2xl font-semibold text-masi">
          How to Read &amp; Use Yantra Command
        </h2>

        <div className="mt-4 space-y-3 text-sm leading-relaxed text-masi/90">
          <div className="rounded border border-rudraksha/20 bg-vibhuti/60 p-3">
            <p className="font-telemetry text-[10px] font-bold uppercase text-rudraksha">
              Two-Level Command &amp; Dispatch Flow
            </p>
            <p className="mt-1">
              <strong>1. Command Dashboard:</strong> Top-level view of your portfolio, combined Mudra FinOps
              budget, active agents, and global queue. Tap any project to drill down.
            </p>
            <p className="mt-1">
              <strong>2. Project Cockpit:</strong> Shows that project&apos;s own HUD (budget, Repo Lock, threads),
              the thread conversation + 3-Axis Task Profiler in the center, and tabbed activities below.
            </p>
          </div>

          <div className="rounded border border-sage/30 bg-sage/10 p-3">
            <p className="font-telemetry text-[10px] font-bold uppercase text-sage">
              3-Axis Task Profiler &amp; OpenRouter Fallback
            </p>
            <p className="mt-1 text-xs">
              Every task is automatically profiled across <strong>Route</strong>, <strong>Agent</strong>, and{' '}
              <strong>Cheapest-Capable Model</strong> (T0 Deterministic → T1 Focused → T2 Standard → T3 Frontier).
              Zero-cost execution and direct Google $40 credits always run ahead of OpenRouter; B2B projects
              (Anchor, Medhava) enforce OpenRouter ZDR automatically. You can override any axis on demand.
            </p>
          </div>

          <div className="rounded border border-rudraksha/20 bg-shweta p-3">
            <p className="font-telemetry text-[10px] font-bold uppercase text-rudraksha">
              Mineral Colour Key
            </p>
            <ul className="mt-1.5 space-y-1 text-xs">
              <li>
                <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-sage" />
                <strong>Prana Sage Green:</strong> Safe, $0 Free, Included SDKs, Approved, 0-drift Pass.
              </li>
              <li>
                <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-gold" />
                <strong>Assay Gold:</strong> Pending Promotion Gate, Queued jobs, Phase B Retrofit items.
              </li>
              <li>
                <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-agni" />
                <strong>Vermilion Agni:</strong> Active thread, &gt;$1.00 Mudra Cost Gate warning, Primary Dispatch.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
