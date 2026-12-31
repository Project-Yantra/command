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
            30-SECOND COCKPIT GUIDE
          </span>
        </div>
        <h2 className="mt-1 font-serif text-2xl font-semibold text-masi">
          How to Read &amp; Use Yantra Command
        </h2>

        <div className="mt-4 space-y-3 text-sm leading-relaxed text-masi/90">
          <div className="rounded border border-rudraksha/20 bg-vibhuti/60 p-3">
            <p className="font-telemetry text-[10px] font-bold uppercase text-rudraksha">
              Two-Level Command Flow
            </p>
            <p className="mt-1">
              <strong>1. Command Dashboard:</strong> Top-level view of your entire portfolio, combined Mudra FinOps
              budget, active agents, and global queue. Tap any project to drill down.
            </p>
            <p className="mt-1">
              <strong>2. Project Cockpit:</strong> Shows that project&apos;s own HUD (budget, Repo Lock, threads) at the
              top, the active conversation + task card in the center, and tabbed activities below.
            </p>
          </div>

          <div className="rounded border border-sage/30 bg-sage/10 p-3">
            <p className="font-telemetry text-[10px] font-bold uppercase text-sage">
              Your 30-Second Daily Loop
            </p>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              <li>Pick a <strong>Project</strong> and select (or create) a <strong>Thread</strong> (CODE or DOCS).</li>
              <li><strong>Ramble</strong> by voice, type, or attach screenshots/files in the bottom bar.</li>
              <li>Tap <strong>SDK Toolbox</strong> (top right) to pull out the drawer and toggle Yantra OS SDKs.</li>
              <li>Review the <strong>Active Task Card</strong> → tap <strong>Queue for Ultra ($0)</strong> → lock your Fold.</li>
            </ol>
          </div>

          <div className="rounded border border-rudraksha/20 bg-shweta p-3">
            <p className="font-telemetry text-[10px] font-bold uppercase text-rudraksha">
              Mineral Colour Key
            </p>
            <ul className="mt-1.5 space-y-1 text-xs">
              <li>
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-sage mr-2" />
                <strong>Prana Sage Green:</strong> Safe, $0 Free, Included SDKs, Approved, 0-drift Pass.
              </li>
              <li>
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-gold mr-2" />
                <strong>Assay Gold:</strong> Pending Promotion Gate, Queued jobs, Phase B Retrofit items.
              </li>
              <li>
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-agni mr-2" />
                <strong>Vermilion Agni:</strong> Active thread, &gt;$1.00 Mudra Cost Gate warning, Primary Dispatch.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
