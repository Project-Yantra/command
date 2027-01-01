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
            C2 / PSAP LIFECYCLE GUIDE • v1.5
          </span>
        </div>
        <h2 className="mt-1 font-serif text-2xl font-semibold text-masi">
          5-Stage Project Flow &amp; Flight Mode
        </h2>

        <div className="mt-4 space-y-3 text-sm leading-relaxed text-masi/90">
          <div className="rounded border border-rudraksha/20 bg-vibhuti/60 p-3">
            <p className="font-telemetry text-[10px] font-bold uppercase text-rudraksha">
              Left-to-Right Project Cockpit
            </p>
            <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-xs">
              <li><strong>Brief &amp; Library:</strong> Living <code>SUMMARY.md</code>, uploaded PRDs/specs, and Project Brain.</li>
              <li><strong>Discussions:</strong> 3 async lanes (<code>REQ</code>, <code>FEAT</code>, <code>BUG</code> linked to parent) with 1-tap Log to Register.</li>
              <li><strong>Register:</strong> Traceable ledger showing <em>Last Handled By</em> &amp; <em>Closed By</em>. Select items and push to Job Sheet.</li>
              <li><strong>Job Sheet:</strong> Editable task instructions, auto-matched Yantra SDKs, 3-Axis Task Profiler, and Dispatch.</li>
              <li><strong>Results &amp; Telemetry:</strong> Job status, Mudra spend, and 1-tap Artifacts Shelf.</li>
            </ol>
          </div>

          <div className="rounded border border-sage/30 bg-sage/10 p-3">
            <p className="font-telemetry text-[10px] font-bold uppercase text-sage">
              Flight Mode (Offline-First PWA)
            </p>
            <p className="mt-1 text-xs">
              Tap <strong>Cache for Flight</strong> on the Dashboard before boarding. Toggle <strong>ONLINE / FLIGHT MODE</strong> in
              the header to work offline—jobs save to your local IndexedDB Outbox as <code>PENDING SYNC</code> and flush via{' '}
              <strong>Sync Now</strong> when you land.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
