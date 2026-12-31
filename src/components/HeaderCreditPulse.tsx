import React from 'react';
import { MudraState } from '../types/command';
import { APP_VERSION } from '../data/seedData';
import { Info, Coins, HelpCircle, Activity } from 'lucide-react';

interface HeaderCreditPulseProps {
  mudra: MudraState;
  activeJobCount: number;
  onGoHome: () => void;
  onOpenAbout: () => void;
  onOpenGuide: () => void;
  onToggleMudraBanner: () => void;
}

export const HeaderCreditPulse: React.FC<HeaderCreditPulseProps> = ({
  mudra,
  activeJobCount,
  onGoHome,
  onOpenAbout,
  onOpenGuide,
  onToggleMudraBanner,
}) => {
  const remaining = Math.max(
    0,
    mudra.monthlyUltraCreditUsd - mudra.opsSpentUsd - mudra.runtimeSpentUsd
  );

  return (
    <header className="sticky top-0 z-30 border-b border-rudraksha/25 bg-shweta/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-5">
        <button
          onClick={onGoHome}
          className="flex items-center gap-2.5 text-left hover:opacity-85"
          title="Command Center Dashboard"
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
              <span className="rounded border border-sage/35 bg-sage/10 px-1.5 py-0.5 font-telemetry text-[10px] font-bold text-sage">
                {APP_VERSION} • STAGE 1
              </span>
            </div>
            <div className="flex items-center gap-2 font-telemetry text-[10px] uppercase tracking-wider text-rudraksha">
              <span>AGENTIC CONTROL PLANE</span>
              <span className="hidden items-center gap-1 text-sage sm:inline-flex">
                <Activity className="h-3 w-3" />
                {activeJobCount > 0 ? `${activeJobCount} QUEUED` : 'ALL AGENTS READY'}
              </span>
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            onClick={onToggleMudraBanner}
            className="flex items-center gap-2 rounded border border-sage/35 bg-sage/10 px-2.5 py-1.5 text-left transition hover:border-sage"
            title="Command-Level Mudra FinOps Aggregator"
          >
            <Coins className="h-4 w-4 text-sage" />
            <div className="font-telemetry text-[10px] leading-tight">
              <div className="font-bold text-masi">
                ${remaining.toFixed(2)} / ${mudra.monthlyUltraCreditUsd.toFixed(2)}
              </div>
              <div className="text-sage">
                OPS ${mudra.opsSpentUsd.toFixed(2)}/${mudra.opsCapUsd.toFixed(0)} • {(mudra.tokensSavedTotal / 1000).toFixed(0)}k SAVED
              </div>
            </div>
          </button>

          <button
            onClick={onOpenGuide}
            className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2 py-1.5 font-telemetry text-[11px] text-masi hover:bg-vibhuti"
            title="Quick Guide"
          >
            <HelpCircle className="h-3.5 w-3.5 text-sage" />
            <span className="hidden md:inline">Guide</span>
          </button>

          <button
            onClick={onOpenAbout}
            className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2 py-1.5 font-telemetry text-[11px] text-rudraksha hover:bg-vibhuti"
            title="About Yantra Command"
          >
            <Info className="h-3.5 w-3.5" />
            <span className="hidden md:inline">About</span>
          </button>
        </div>
      </div>
    </header>
  );
};
