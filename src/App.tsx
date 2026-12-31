import React, { useEffect, useState } from 'react';
import {
  CommandWorkspaceState,
  MemoryBlockType,
  Project,
  ThreadState,
  WorkerRoute,
} from './types/command';
import { INITIAL_WORKSPACE_STATE } from './data/seedData';
import { storageAdapter } from './storage/storageAdapter';
import { compileIntentCard } from './utils/intentCompiler';
import { HeaderCreditPulse } from './components/HeaderCreditPulse';
import { ProjectHub } from './components/ProjectHub';
import { SdkPalette } from './components/SdkPalette';
import { MemoryVaultPanel } from './components/MemoryVaultPanel';
import { ArtifactsShelf } from './components/ArtifactsShelf';
import { IntentCardPanel } from './components/IntentCardPanel';
import { RamblerBar } from './components/RamblerBar';
import { RetrofitWizardModal } from './components/RetrofitWizardModal';
import { QueueAndLedgerPane } from './components/QueueAndLedgerPane';
import { AboutModal } from './components/AboutModal';
import { Plus, RotateCcw } from 'lucide-react';

type MobileTab = 'RAMBLE' | 'MEMORY' | 'FILES' | 'QUEUE';

export default function App() {
  const [state, setState] = useState<CommandWorkspaceState>(INITIAL_WORKSPACE_STATE);
  const [loaded, setLoaded] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<MobileTab>('RAMBLE');
  const [showRetrofit, setShowRetrofit] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showMudraAlert, setShowMudraAlert] = useState(false);

  useEffect(() => {
    storageAdapter.loadWorkspace().then((data) => {
      setState(data);
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (loaded) {
      storageAdapter.saveWorkspace(state);
    }
  }, [state, loaded]);

  const activeProject = state.projects.find((p) => p.id === activeProjectId) || null;
  const projectThreads = activeProject
    ? state.threads.filter((t) => t.projectId === activeProject.id)
    : [];
  const activeThread =
    projectThreads.find((t) => t.id === activeThreadId) || projectThreads[0] || null;

  const selectProject = (projectId: string) => {
    setActiveProjectId(projectId);
    const first = state.threads.find((t) => t.projectId === projectId);
    if (first) {
      setActiveThreadId(first.id);
    } else {
      const newThread: ThreadState = {
        id: `th-${projectId}-${Date.now()}`,
        projectId,
        title: '#general',
        status: 'ACTIVE',
        transcript: '',
        attachedTiles: [],
        selectedWorker: 'ULTRA_QUEUE',
        bundleRetrofitTicketId: null,
        pendingPromotions: [],
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, threads: [newThread, ...prev.threads] }));
      setActiveThreadId(newThread.id);
    }
  };

  const updateActiveThread = (updater: (t: ThreadState) => ThreadState) => {
    if (!activeThread) return;
    setState((prev) => ({
      ...prev,
      threads: prev.threads.map((t) => (t.id === activeThread.id ? updater(t) : t)),
    }));
  };

  const handleNewThread = () => {
    if (!activeProject) return;
    const raw = window.prompt('New thread name (e.g., #pricing-deck):', '#new-workstream');
    if (!raw || !raw.trim()) return;
    const title = raw.trim().startsWith('#') ? raw.trim() : `#${raw.trim()}`;
    const newThread: ThreadState = {
      id: `th-${activeProject.id}-${Date.now()}`,
      projectId: activeProject.id,
      title,
      status: 'ACTIVE',
      transcript: '',
      attachedTiles: [],
      selectedWorker: 'ULTRA_QUEUE',
      bundleRetrofitTicketId: null,
      pendingPromotions: [],
      updatedAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, threads: [newThread, ...prev.threads] }));
    setActiveThreadId(newThread.id);
  };

  const handleToggleSdkTile = (tileId: string) => {
    updateActiveThread((t) => {
      const exists = t.attachedTiles.some((a) => a.tileId === tileId);
      return {
        ...t,
        attachedTiles: exists
          ? t.attachedTiles.filter((a) => a.tileId !== tileId)
          : [...t.attachedTiles, { tileId, commentOverride: '' }],
      };
    });
  };

  const handleDropSdkTile = (tileId: string) => {
    updateActiveThread((t) => {
      if (t.attachedTiles.some((a) => a.tileId === tileId)) return t;
      return { ...t, attachedTiles: [...t.attachedTiles, { tileId, commentOverride: '' }] };
    });
  };

  const handleUpdateSdkComment = (tileId: string, comment: string) => {
    updateActiveThread((t) => ({
      ...t,
      attachedTiles: t.attachedTiles.map((a) =>
        a.tileId === tileId ? { ...a, commentOverride: comment } : a
      ),
    }));
  };

  const handleDispatchJob = () => {
    if (!activeProject || !activeThread) return;
    const compiled = compileIntentCard(activeProject, activeThread);
    const jobNum = 43 + state.jobs.length;
    const newJob = {
      id: `JOB-0${jobNum}`,
      projectId: activeProject.id,
      threadId: activeThread.id,
      objective: compiled.objective,
      worker: activeThread.selectedWorker,
      status: 'QUEUED' as const,
      estimatedCostUsd: compiled.estimatedCostUsd,
      tokensSaved: compiled.tokensSaved,
      attachedTileIds: activeThread.attachedTiles.map((a) => a.tileId),
      bundledRetrofitSeam: compiled.bundledRetrofitLabel ?? undefined,
      runPacketMd: compiled.runPacketMd,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      jobs: [newJob, ...prev.jobs],
      mudra: {
        ...prev.mudra,
        opsSpentUsd: Number((prev.mudra.opsSpentUsd + compiled.estimatedCostUsd).toFixed(2)),
        tokensSavedTotal: prev.mudra.tokensSavedTotal + compiled.tokensSaved,
      },
    }));
  };

  const handleApprovePromotion = (promoId: string) => {
    if (!activeProject || !activeThread) return;
    const promo = activeThread.pendingPromotions.find((p) => p.id === promoId);
    if (!promo) return;
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === activeProject.id
          ? {
              ...p,
              memory: {
                ...p.memory,
                [promo.targetBlock]: `${p.memory[promo.targetBlock]}
${promo.proposedAddition}`,
                CHANGELOG: `- ${new Date().toISOString().slice(0, 10)}: Promoted to ${promo.targetBlock}: ${promo.summary}
${p.memory.CHANGELOG}`,
              },
            }
          : p
      ),
      threads: prev.threads.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              pendingPromotions: t.pendingPromotions.map((pr) =>
                pr.id === promoId ? { ...pr, status: 'APPROVED' } : pr
              ),
            }
          : t
      ),
    }));
  };

  const handleDismissPromotion = (promoId: string) => {
    updateActiveThread((t) => ({
      ...t,
      pendingPromotions: t.pendingPromotions.map((pr) =>
        pr.id === promoId ? { ...pr, status: 'DISMISSED' } : pr
      ),
    }));
  };

  const handleProposeDecision = (targetBlock: MemoryBlockType, text: string) => {
    updateActiveThread((t) => ({
      ...t,
      pendingPromotions: [
        {
          id: `promo-${Date.now()}`,
          targetBlock,
          summary: text.slice(0, 80),
          proposedAddition: `- ${text}`,
          status: 'PENDING',
          createdAt: new Date().toISOString(),
        },
        ...t.pendingPromotions,
      ],
    }));
  };

  const handleTogglePin = (artifactId: string) => {
    setState((prev) => ({
      ...prev,
      artifacts: prev.artifacts.map((a) =>
        a.id === artifactId ? { ...a, isPinned: !a.isPinned } : a
      ),
    }));
  };

  const handleCompleteRetrofit = (newProject: Project) => {
    setState((prev) => ({ ...prev, projects: [newProject, ...prev.projects] }));
    selectProject(newProject.id);
  };

  return (
    <div className="flex min-h-screen flex-col bg-shweta text-masi">
      <HeaderCreditPulse
        mudra={state.mudra}
        activeProjectName={activeProject?.name ?? null}
        onBackToHub={() => setActiveProjectId(null)}
        onOpenAbout={() => setShowAbout(true)}
        onOpenMudra={() => setShowMudraAlert((v) => !v)}
      />

      {showMudraAlert && (
        <div className="border-b border-agni/30 bg-vibhuti px-4 py-2 text-center font-telemetry text-xs text-masi">
          Mudra FinOps Active: $40.00/mo Ultra Credit • $5.00 Command Ops Cap • $35.00 Protected Runtime Key Ring-Fence • &gt;$1.00 Pre-Flight Gate Enabled.
          <button
            onClick={() => storageAdapter.resetWorkspace().then(setState)}
            className="ml-3 inline-flex items-center gap-1 underline text-agni"
          >
            <RotateCcw className="h-3 w-3" /> Reset Demo State
          </button>
        </div>
      )}

      {!activeProject || !activeThread ? (
        <div className="flex-1">
          <ProjectHub
            projects={state.projects}
            threads={state.threads}
            onSelectProject={selectProject}
            onOpenRetrofit={() => setShowRetrofit(true)}
          />
        </div>
      ) : (
        <>
          {/* Multi-Thread Bar */}
          <div className="border-b border-rudraksha/20 bg-vibhuti/60 px-3 py-2 sm:px-5">
            <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {projectThreads.map((th) => (
                  <button
                    key={th.id}
                    onClick={() => setActiveThreadId(th.id)}
                    className={`rounded border px-2.5 py-1 font-telemetry text-xs transition ${
                      th.id === activeThread.id
                        ? 'border-agni bg-agni text-shweta'
                        : 'border-rudraksha/25 bg-shweta text-masi hover:border-agni'
                    }`}
                  >
                    {th.title}
                  </button>
                ))}
                <button
                  onClick={handleNewThread}
                  className="inline-flex items-center gap-1 rounded border border-dashed border-rudraksha/40 px-2 py-1 font-telemetry text-xs text-rudraksha hover:border-agni hover:text-agni"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thread
                </button>
              </div>

              {/* Folded Cover Screen Tab Switcher (hidden on 600dp+ / md+) */}
              <div className="flex gap-1 md:hidden">
                {(['RAMBLE', 'MEMORY', 'FILES', 'QUEUE'] as MobileTab[]).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setMobileTab(tab)}
                    className={`rounded px-2 py-1 font-telemetry text-[10px] ${
                      mobileTab === tab ? 'bg-masi text-shweta' : 'bg-shweta text-rudraksha'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Dual-Pane Cockpit (Unfolded 600dp+ / Desktop) & Single-Pane Folded Cover */}
          <div className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-4 p-3 sm:p-5 md:grid-cols-12">
            {/* LEFT PANE */}
            <div className="space-y-4 md:col-span-7 lg:col-span-8">
              <div className={mobileTab === 'RAMBLE' ? 'block' : 'hidden md:block'}>
                <IntentCardPanel
                  project={activeProject}
                  thread={activeThread}
                  onChangeWorker={(w: WorkerRoute) =>
                    updateActiveThread((t) => ({ ...t, selectedWorker: w }))
                  }
                  onToggleRetrofitBundle={(ticketId) =>
                    updateActiveThread((t) => ({ ...t, bundleRetrofitTicketId: ticketId }))
                  }
                  onDispatchJob={handleDispatchJob}
                  onDropSdkTile={handleDropSdkTile}
                />
              </div>

              <div className={mobileTab === 'MEMORY' ? 'block' : 'hidden md:block'}>
                <MemoryVaultPanel
                  project={activeProject}
                  pendingPromotions={activeThread.pendingPromotions}
                  onApprovePromotion={handleApprovePromotion}
                  onDismissPromotion={handleDismissPromotion}
                  onProposeDecision={handleProposeDecision}
                />
              </div>

              <div className={mobileTab === 'FILES' ? 'block' : 'hidden md:block'}>
                <ArtifactsShelf
                  artifacts={state.artifacts.filter((a) => a.projectId === activeProject.id)}
                  onTogglePin={handleTogglePin}
                />
              </div>
            </div>

            {/* RIGHT PANE (Persistent 9-Tile SDK Drawer + Async Queue & Mudra Ledger) */}
            <div className="space-y-4 md:col-span-5 lg:col-span-4">
              <div className="hidden md:block">
                <SdkPalette
                  attachedTiles={activeThread.attachedTiles}
                  onToggleTile={handleToggleSdkTile}
                  onUpdateComment={handleUpdateSdkComment}
                />
              </div>

              <div className={mobileTab === 'QUEUE' ? 'block' : 'hidden md:block'}>
                <QueueAndLedgerPane jobs={state.jobs} mudra={state.mudra} />
              </div>
            </div>
          </div>

          {/* Compact SDK Pill Tray on Folded Cover Screen */}
          <div className="md:hidden">
            <SdkPalette
              compact
              attachedTiles={activeThread.attachedTiles}
              onToggleTile={handleToggleSdkTile}
              onUpdateComment={handleUpdateSdkComment}
            />
          </div>

          {/* Persistent Bottom Rambler Voice Bar */}
          <RamblerBar
            transcript={activeThread.transcript}
            onChangeTranscript={(text) =>
              updateActiveThread((t) => ({ ...t, transcript: text }))
            }
          />
        </>
      )}

      {showRetrofit && (
        <RetrofitWizardModal
          onClose={() => setShowRetrofit(false)}
          onCompleteRetrofit={handleCompleteRetrofit}
        />
      )}

      {showAbout && <AboutModal onClose={() => setShowAbout(false)} />}
    </div>
  );
}
