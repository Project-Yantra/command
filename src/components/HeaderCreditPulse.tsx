import React, { useRef } from 'react';
import { MudraState } from '../types/command';
import {
  Info,
  Coins,
  HelpCircle,
  Plane,
  Wifi,
  WifiOff,
  RefreshCw,
  Download,
  Upload,
  Radar,
  GitBranch,
  Database,
  Cpu,
  ShieldAlert,
  ShieldCheck,
  Bot,
  UserCircle,
  HardDrive,
} from 'lucide-react';

const PLATFORM_BADGE = 'v3.5.3';

interface HeaderCreditPulseProps {
  mudra: MudraState;
  isOffline: boolean;
  flightModeSimulated: boolean;
  pendingSyncCount: number;
  inFlightCount: number;
  isLiveOpsOpen: boolean;
  onOpenLiveOps: () => void;
  onOpenRepoExplorer: () => void;
  onOpenWarmMemory: () => void;
  onOpenDriveLibrary: () => void;
  onOpenPythonWorker: () => void;
  onOpenAgents: () => void;
  onOpenProfile: () => void;
  onOpenGuardrails: () => void;
  killSwitchActive: boolean;
  onToggleFlightMode: () => void;
  onSyncNow: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onGoHome: () => void;
  onOpenAbout: () => void;
  onOpenGuide: () => void;
  onToggleMudraBanner: () => void;
}

export const HeaderCreditPulse: React.FC<HeaderCreditPulseProps> = ({
  mudra,
  isOffline,
  flightModeSimulated,
  pendingSyncCount,
  inFlightCount,
  isLiveOpsOpen,
  onOpenLiveOps,
  onOpenRepoExplorer,
  onOpenWarmMemory,
  onOpenDriveLibrary,
  onOpenPythonWorker,
  onOpenAgents,
  onOpenProfile,
  onOpenGuardrails,
  killSwitchActive,
  onToggleFlightMode,
  onSyncNow,
  onExportBackup,
  onImportBackup,
  onGoHome,
  onOpenAbout,
  onOpenGuide,
  onToggleMudraBanner,
}) => {
  const importRef = useRef<HTMLInputElement | null>(null);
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
                {PLATFORM_BADGE}
              </span>
            </div>
            <div className="flex items-center gap-2 font-telemetry text-[10px] uppercase tracking-wider text-rudraksha">
              <span>AGENTIC CONTROL PLANE</span>
            </div>
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            onClick={onOpenLiveOps}
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 font-telemetry text-[10px] font-bold uppercase transition ${
              isLiveOpsOpen
                ? 'border-agni bg-agni text-shweta'
                : inFlightCount > 0
                ? 'border-agni bg-agni/10 text-agni'
                : 'border-rudraksha/25 bg-shweta text-masi hover:border-sage'
            }`}
            title="Open Live Operations Floor (Agent Radar & Flight Tracker)"
          >
            <Radar className={`h-3.5 w-3.5 ${inFlightCount > 0 ? 'animate-pulse' : ''}`} />
            <span>{inFlightCount > 0 ? `Live Ops (${inFlightCount})` : 'Live Ops'}</span>
          </button>

          <button
            onClick={onOpenRepoExplorer}
            className="inline-flex items-center gap-1.5 rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-[10px] font-bold uppercase text-masi transition hover:border-sage hover:text-sage"
            title="Open GitHub Repo Bridge Explorer & Direct Commit"
          >
            <GitBranch className="h-3.5 w-3.5 text-sage" />
            <span>Repo</span>
          </button>

          <button
            onClick={onOpenWarmMemory}
            className="inline-flex items-center gap-1.5 rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-[10px] font-bold uppercase text-masi transition hover:border-sage hover:text-sage"
            title="Open Warm Memory Vector Search (Firestore KNN)"
          >
            <Database className="h-3.5 w-3.5 text-sage" />
            <span>Memory</span>
          </button>
          <button
            onClick={onOpenDriveLibrary}
            className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2 py-1 font-telemetry text-[11px] font-bold text-masi hover:border-sage hover:text-sage"
            title="Google Drive Artifact Library (Sutra_Workspace & Working Files)"
          >
            <HardDrive className="h-3.5 w-3.5 text-sage" />
            <span className="hidden sm:inline">Drive</span>
          </button>

          <button
            onClick={onOpenPythonWorker}
            className="inline-flex items-center gap-1.5 rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 font-telemetry text-[10px] font-bold uppercase text-masi transition hover:border-sage hover:text-sage"
            title="Open Cloud Run Python Worker Console"
          >
            <Cpu className="h-3.5 w-3.5 text-agni" />
            <span>Worker</span>
          </button>
          <button
            onClick={onOpenAgents}
            className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2 py-1 font-telemetry text-[11px] font-bold text-masi hover:border-terracotta"
            title="Agents Roster, 4-Field Tickets, Hermes Runs & 1-Tap Deploy"
          >
            <Bot className="h-3.5 w-3.5 text-terracotta" />
            <span className="hidden sm:inline">Agents</span>
          </button>
          <button
            onClick={onOpenProfile}
            className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2 py-1 font-telemetry text-[11px] font-bold text-masi hover:border-terracotta"
            title="Operator Profile & Unified Identity"
          >
            <UserCircle className="h-3.5 w-3.5 text-sage" />
            <span className="hidden sm:inline">Profile</span>
          </button>
          <button
            onClick={onOpenGuardrails}
            className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-telemetry text-[11px] font-bold transition ${
              killSwitchActive
                ? 'border-terracotta bg-terracotta text-shweta'
                : 'border-sage/40 bg-sage/10 text-sage hover:border-sage'
            }`}
            title="Global, Per-Agent & Per-Project Guardrails, Kill Switch & Audit"
          >
            {killSwitchActive ? (
              <ShieldAlert className="h-3.5 w-3.5" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {killSwitchActive ? 'STOPPED' : 'Guardrails'}
            </span>
          </button>

          <button
            onClick={onToggleFlightMode}
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 font-telemetry text-[10px] font-bold uppercase transition ${
              isOffline
                ? 'border-gold bg-gold/20 text-masi'
                : 'border-sage/35 bg-sage/10 text-sage hover:border-sage'
            }`}
            title="Toggle Flight Mode (Offline Outbox Simulation)"
          >
            {isOffline ? (
              <>
                <Plane className="h-3.5 w-3.5 text-agni" />
                <span>{flightModeSimulated ? 'FLIGHT MODE' : 'OFFLINE'}</span>
                <WifiOff className="h-3 w-3 text-rudraksha" />
              </>
            ) : (
              <>
                <Wifi className="h-3.5 w-3.5" />
                <span>ONLINE</span>
              </>
            )}
          </button>

          {pendingSyncCount > 0 && !isOffline && (
            <button
              onClick={onSyncNow}
              className="inline-flex items-center gap-1 rounded bg-agni px-2.5 py-1.5 font-telemetry text-[10px] font-bold uppercase text-shweta shadow-sm hover:opacity-90"
            >
              <RefreshCw className="h-3 w-3" />
              Sync Now ({pendingSyncCount})
            </button>
          )}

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

          {/* 1-Tap Workspace Backup / Restore (.json) */}
          <button
            onClick={onExportBackup}
            className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2 py-1.5 font-telemetry text-[11px] text-masi hover:bg-vibhuti"
            title="Export full workspace backup (.json)"
          >
            <Download className="h-3.5 w-3.5 text-sage" />
            <span className="hidden lg:inline">Backup</span>
          </button>

          <input
            ref={importRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportBackup(f);
              e.target.value = '';
            }}
            className="hidden"
          />
          <button
            onClick={() => importRef.current?.click()}
            className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2 py-1.5 font-telemetry text-[11px] text-masi hover:bg-vibhuti"
            title="Restore workspace from backup (.json)"
          >
            <Upload className="h-3.5 w-3.5 text-rudraksha" />
            <span className="hidden lg:inline">Restore</span>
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
