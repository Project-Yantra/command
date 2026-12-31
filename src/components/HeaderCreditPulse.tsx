import React from 'react';
import { MudraState } from '../types/command';
import { Info, Coins, FolderKanban } from 'lucide-react';

interface HeaderCreditPulseProps {
  mudra: MudraState;
  activeProjectName: string | null;
  onBackToHub: () => void;
  onOpenAbout: () => void;
  onOpenMudra: () => void;
}

export const HeaderCreditPulse: React.FC<HeaderCreditPulseProps> = ({
  mudra,
  activeProjectName,
  onBackToHub,
  onOpenAbout,
  onOpenMudra,
}) => {
  const remaining = Math.max(0, mudra.monthlyUltraCreditUsd - mudra.opsSpentUsd - mudra.runtimeSpentUsd);

  return (
    <header className="sticky top-0 z-30 border-b border-rudraksha/25 bg-shweta/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-5">
        <div className="flex items-center gap-2.5">
          <button
            onClick={onBackToHub}
            className="flex items-center gap-2 text-left hover:opacity-85"
            title="Return to Project Hub"
          >
            <img
              src="icons/icon-192.png"
              alt="Yantra Command"
              className="h-9 w-9 rounded border border-rudraksha/25 bg-shweta object-contain p-0.5"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-serif text-lg font-semibold tracking-wide text-masi">
                  YANTRA COMMAND
                </span>
                <span className="hidden rounded border border-rudraksha/30 bg-vibhuti px-1.5 py-0.5 font-telemetry text-[10px] text-rudraksha sm:inline">
                  STAGE 1 • ZERO-GCP
                </span>
              </div>
              <p className="font-telemetry text-[10px] uppercase tracking-widest text-rudraksha">
                {activeProjectName ? `PROJECT: ${activeProjectName}` : 'AGENTIC CONTROL PLANE'}
              </p>
            </div>
          </button>

          {activeProjectName && (
            <button
              onClick={onBackToHub}
              className="ml-1 inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-vibhuti px-2 py-1 font-telemetry text-[11px] text-masi hover:border-agni"
            >
              <FolderKanban className="h-3.5 w-3.5 text-rudraksha" />
              <span className="hidden sm:inline">Hub</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenMudra}
            className="flex items-center gap-2 rounded border border-rudraksha/30 bg-vibhuti px-2.5 py-1.5 text-left transition hover:border-agni"
            title="Mudra FinOps Credit Pulse"
          >
            <Coins className="h-4 w-4 text-agni" />
            <div className="font-telemetry text-[10px] leading-tight">
              <div className="font-bold text-masi">
                ${remaining.toFixed(2)} / ${mudra.monthlyUltraCreditUsd.toFixed(2)}
              </div>
              <div className="text-rudraksha">
                OPS ${mudra.opsSpentUsd.toFixed(2)}/${mudra.opsCapUsd.toFixed(0)} • {(mudra.tokensSavedTotal / 1000).toFixed(0)}k SAVED
              </div>
            </div>
          </button>

          <button
            onClick={onOpenAbout}
            className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2 py-1.5 font-telemetry text-[11px] text-rudraksha hover:bg-vibhuti"
            title="About Yantra Command & Emblem Rationale"
          >
            <Info className="h-3.5 w-3.5" />
            <span className="hidden md:inline">About</span>
          </button>
        </div>
      </div>
    </header>
  );
};
