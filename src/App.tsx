import React, { useEffect, useState } from 'react';
import {
  ChatAttachment,
  CommandWorkspaceState,
  MemoryBlockType,
  Project,
  ThreadKind,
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
import { BacklogPanel } from './components/BacklogPanel';
import { ArtifactsShelf } from './components/ArtifactsShelf';
import { IntentCardPanel } from './components/IntentCardPanel';
import { RamblerBar } from './components/RamblerBar';
import { RetrofitWizardModal } from './components/RetrofitWizardModal';
import { QueueAndLedgerPane } from './components/QueueAndLedgerPane';
import { AboutModal } from './components/AboutModal';
import { QuickGuideModal } from './components/QuickGuideModal';
import {
  ArrowLeft,
  Lock,
  Package,
  Plus,
  RotateCcw,
  MessageSquare,
  Paperclip,
} from 'lucide-react';

type ActivityTab = 'BRAIN' | 'BACKLOG' | 'ARTIFACTS' | 'QUEUE';

export default function App() {
  const [state, setState] = useState<CommandWorkspaceState>(INITIAL_WORKSPACE_STATE);
  const [loaded, setLoaded] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [activityTab, setActivityTab] = useState<ActivityTab>('BRAIN');
  const [sdkDrawerOpen, setSdkDrawerOpen] = useState(false);
  const [showRetrofit, setShowRetrofit] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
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
  const projectJobs = activeProject
    ? state.jobs.filter((j) => j.projectId === activeProject.id)
    : [];
  const activeGlobalQueueCount = state.jobs.filter((j) => j.status === 'QUEUED').length;

  const selectProject = (projectId: string) => {
    setActiveProjectId(projectId);
    setActivityTab('BRAIN');
    const first = state.threads.find((t) => t.projectId === projectId);
    if (first) {
      setActiveThreadId(first.id);
    } else {
      const newThread: ThreadState = {
        id: `th-${projectId}-${Date.now()}`,
        projectId,
        title: '#general',
        kind: 'CODE',
        status: 'ACTIVE',
        transcript: '',
        messages: [],
        attachedTiles: [],
        selectedWorker: 'ULTRA_QUEUE',
        bundleRetrofitTicketId: null,
        bundledBacklogIds: [],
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
    const raw = window.prompt('New thread name (e.g., #pricing-deck or #fix-login):', '#new-task');
    if (!raw || !raw.trim()) return;
    const isDocs = window.confirm('Is this a DOCS / PDF thread? (OK = DOCS, Cancel = CODE)');
    const kind: ThreadKind = isDocs ? 'DOCS' : 'CODE';
    const title = raw.trim().startsWith('#') ? raw.trim() : `#${raw.trim()}`;
    const newThread: ThreadState = {
      id: `th-${activeProject.id}-${Date.now()}`,
      projectId: activeProject.id,
      title,
      kind,
      status: 'ACTIVE',
      transcript: '',
      messages: [],
      attachedTiles: [],
      selectedWorker: 'ULTRA_QUEUE',
      bundleRetrofitTicketId: null,
      bundledBacklogIds: [],
      pendingPromotions: [],
      updatedAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, threads: [newThread, ...prev.threads] }));
    setActiveThreadId(newThread.id);
  };

  const handleToggleRepoLock = () => {
    if (!activeProject) return;
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === activeProject.id
          ? {
              ...p,
              repoLockMode:
                p.repoLockMode === 'SAFE_SEQUENTIAL' ? 'PARALLEL_AUTO_REBASE' : 'SAFE_SEQUENTIAL',
            }
          : p
      ),
    }));
  };

  const handleSendMessage = (text: string, attachments: ChatAttachment[]) => {
    if (!activeThread) return;
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    updateActiveThread((t) => ({
      ...t,
      transcript: text || t.transcript,
      messages: [
        ...t.messages,
        {
          id: `msg-${Date.now()}`,
          sender: 'USER',
          text: text || '(Attached files)',
          attachments,
          createdAt: now,
        },
        {
          id: `msg-${Date.now() + 1}`,
          sender: 'COMMAND',
          text: `Updated Active Task Card for ${t.title}. Ready to queue or attach SDK tiles.`,
          createdAt: now,
        },
      ],
    }));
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

  const handleUpdateSdkComment = (tileId: string, comment: string) => {
    updateActiveThread((t) => ({
      ...t,
      attachedTiles: t.attachedTiles.map((a) =>
        a.tileId === tileId ? { ...a, commentOverride: comment } : a
      ),
    }));
  };

  const handleToggleBacklogBundle = (backlogId: string) => {
    updateActiveThread((t) => {
      const exists = t.bundledBacklogIds.includes(backlogId);
      return {
        ...t,
        bundledBacklogIds: exists
          ? t.bundledBacklogIds.filter((id) => id !== backlogId)
          : [...t.bundledBacklogIds, backlogId],
      };
    });
  };

  const handleDispatchJob = () => {
    if (!activeProject || !activeThread) return;
    const compiled = compileIntentCard(activeProject, activeThread);
    const jobNum = 43 + state.jobs.length;
    const existingQueuedCode = projectJobs.find(
      (j) => j.status === 'QUEUED' && j.threadId !== activeThread.id
    );
    const queueNote =
      activeThread.kind === 'CODE' &&
      activeProject.repoLockMode === 'SAFE_SEQUENTIAL' &&
      existingQueuedCode
        ? `AFTER ${existingQueuedCode.threadTitle}`
        : undefined;

    const newJob = {
      id: `JOB-0${jobNum}`,
      projectId: activeProject.id,
      threadId: activeThread.id,
      threadTitle: activeThread.title,
      objective: compiled.objective,
      worker: activeThread.selectedWorker,
      status: 'QUEUED' as const,
      queueNote,
      estimatedCostUsd: compiled.estimatedCostUsd,
      tokensSaved: compiled.tokensSaved,
      attachedTileIds: activeThread.attachedTiles.map((a) => a.tileId),
      bundledRetrofitSeam: compiled.bundledRetrofitLabel ?? undefined,
      runPacketMd: compiled.runPacketMd,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setState((prev) => ({
      ...prev,
      jobs: [newJob, ...prev.jobs],
      projects: prev.projects.map((p) =>
        p.id === activeProject.id
          ? { ...p, spentUsd: Number((p.spentUsd + compiled.estimatedCostUsd).toFixed(2)) }
          : p
      ),
      mudra: {
        ...prev.mudra,
        opsSpentUsd: Number((prev.mudra.opsSpentUsd + compiled.estimatedCostUsd).toFixed(2)),
        tokensSavedTotal: prev.mudra.tokensSavedTotal + compiled.tokensSaved,
      },
    }));
    setActivityTab('QUEUE');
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
                [promo.targetBlock]: `${p.memory[promo.targetBlock]}\n${promo.proposedAddition}`,
                CHANGELOG: `- ${new Date().toISOString().slice(0, 10)}: Promoted to ${promo.targetBlock}: ${promo.summary}\n${p.memory.CHANGELOG}`,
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

  const handleAddBacklogItem = (kind: 'BUG' | 'FEATURE', title: string) => {
    if (!activeProject) return;
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === activeProject.id
          ? {
              ...p,
              backlog: [
                {
                  id: `bg-${Date.now()}`,
                  kind,
                  title,
                  status: 'OPEN',
                  createdAt: new Date().toISOString().slice(0, 10),
                },
                ...p.backlog,
              ],
            }
          : p
      ),
    }));
  };

  const handleToggleBacklogDone = (id: string) => {
    if (!activeProject) return;
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === activeProject.id
          ? {
              ...p,
              backlog: p.backlog.map((b) =>
                b.id === id ? { ...b, status: b.status === 'DONE' ? 'OPEN' : 'DONE' } : b
              ),
            }
          : p
      ),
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

  const pendingPromoCount = activeThread
    ? activeThread.pendingPromotions.filter((p) => p.status === 'PENDING').length
    : 0;
  const openBacklogCount = activeProject
    ? activeProject.backlog.filter((b) => b.status === 'OPEN').length
    : 0;

  return (
    <div className="flex min-h-screen flex-col bg-vibhuti text-masi">
      <HeaderCreditPulse
        mudra={state.mudra}
        activeJobCount={activeGlobalQueueCount}
        onGoHome={() => setActiveProjectId(null)}
        onOpenAbout={() => setShowAbout(true)}
        onOpenGuide={() => setShowGuide(true)}
        onToggleMudraBanner={() => setShowMudraAlert((v) => !v)}
      />

      {showMudraAlert && (
        <div className="border-b border-sage/30 bg-shweta px-4 py-2 text-center font-telemetry text-xs text-masi">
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
            jobs={state.jobs}
            mudra={state.mudra}
            onSelectProject={selectProject}
            onOpenRetrofit={() => setShowRetrofit(true)}
          />
        </div>
      ) : (
        <>
          {/* LEVEL 2: TOP PROJECT HUD */}
          <div className="border-b border-rudraksha/25 bg-shweta px-3 py-2.5 shadow-xs sm:px-5">
            <div className="mx-auto max-w-5xl space-y-2.5">
              {/* Row 1: Return to Dashboard + Project Telemetry + SDK Toolbox Trigger */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setActiveProjectId(null)}
                    className="inline-flex items-center gap-1.5 rounded bg-masi px-3 py-1.5 font-telemetry text-[11px] font-bold uppercase text-shweta transition hover:bg-agni"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Dashboard
                  </button>
                  <h2 className="font-serif text-2xl font-semibold text-masi">
                    {activeProject.name}
                  </h2>
                  <button
                    onClick={handleToggleRepoLock}
                    className="inline-flex items-center gap-1 rounded border border-sage/40 bg-sage/10 px-2 py-0.5 font-telemetry text-[10px] font-bold text-sage hover:bg-sage hover:text-shweta"
                    title="Click to toggle Repo Sync Mode"
                  >
                    <Lock className="h-3 w-3" />
                    {activeProject.repoLockMode === 'SAFE_SEQUENTIAL'
                      ? 'Safe Sequential'
                      : 'Parallel + Auto-Rebase'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded border border-rudraksha/20 bg-vibhuti px-2.5 py-1 font-telemetry text-[10px] text-masi">
                    PROJECT SPEND: <strong>${activeProject.spentUsd.toFixed(2)}</strong> / $
                    {activeProject.monthlyBudgetCapUsd.toFixed(0)}
                  </span>
                  <button
                    onClick={() => setSdkDrawerOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded border border-sage bg-sage px-3 py-1.5 font-telemetry text-[11px] font-bold uppercase text-shweta shadow-xs hover:opacity-90"
                  >
                    <Package className="h-3.5 w-3.5" />
                    SDK Toolbox ({activeThread.attachedTiles.length}/9)
                  </button>
                </div>
              </div>

              {/* Row 2: Multi-Thread Switcher */}
              <div className="flex flex-wrap items-center gap-1.5">
                {projectThreads.map((th) => (
                  <button
                    key={th.id}
                    onClick={() => setActiveThreadId(th.id)}
                    className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 font-telemetry text-xs transition ${
                      th.id === activeThread.id
                        ? 'border-agni bg-agni text-shweta font-bold'
                        : 'border-rudraksha/25 bg-vibhuti/60 text-masi hover:border-agni'
                    }`}
                  >
                    <span>{th.title}</span>
                    <span
                      className={`rounded px-1 py-0.2 text-[9px] ${
                        th.id === activeThread.id
                          ? 'bg-shweta/20 text-shweta'
                          : 'bg-shweta text-rudraksha'
                      }`}
                    >
                      {th.kind}
                    </span>
                  </button>
                ))}
                <button
                  onClick={handleNewThread}
                  className="inline-flex items-center gap-1 rounded border border-dashed border-rudraksha/40 px-2.5 py-1 font-telemetry text-xs text-rudraksha hover:border-sage hover:text-sage"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Thread
                </button>
              </div>
            </div>
          </div>

          {/* MAIN WORKSPACE (Full-Width, Calm & Uncluttered) */}
          <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 px-3 py-4 sm:px-5">
            {/* Thread Chat Feed */}
            <section className="rounded-lg border border-rudraksha/25 bg-shweta p-3.5 shadow-sm">
              <div className="mb-2 flex items-center justify-between border-b border-rudraksha/15 pb-1.5">
                <span className="inline-flex items-center gap-1.5 font-telemetry text-[10px] uppercase tracking-widest text-rudraksha">
                  <MessageSquare className="h-3.5 w-3.5 text-sage" />
                  Thread Conversation ({activeThread.title})
                </span>
                <span className="font-telemetry text-[10px] text-rudraksha">
                  {activeThread.messages.length} messages
                </span>
              </div>

              {activeThread.messages.length === 0 ? (
                <p className="py-2 text-center font-telemetry text-xs text-rudraksha">
                  No messages in {activeThread.title} yet. Ramble, type, or attach files below.
                </p>
              ) : (
                <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                  {activeThread.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded border p-2.5 text-sm ${
                        m.sender === 'USER'
                          ? 'border-rudraksha/20 bg-vibhuti/60'
                          : 'border-sage/25 bg-sage/5'
                      }`}
                    >
                      <div className="mb-0.5 flex items-center justify-between font-telemetry text-[10px] text-rudraksha">
                        <span className="font-bold">
                          {m.sender === 'USER' ? 'YOU' : 'YANTRA COMMAND'}
                        </span>
                        <span>{m.createdAt}</span>
                      </div>
                      <p className="text-masi">{m.text}</p>
                      {m.attachments && m.attachments.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {m.attachments.map((att) => (
                            <span
                              key={att.id}
                              className="inline-flex items-center gap-1 rounded border border-sage/30 bg-shweta px-2 py-0.5 font-telemetry text-[10px] text-masi"
                            >
                              <Paperclip className="h-3 w-3 text-sage" />
                              {att.name} ({att.sizeLabel})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Active Task Card */}
            <IntentCardPanel
              project={activeProject}
              thread={activeThread}
              onChangeWorker={(w: WorkerRoute) =>
                updateActiveThread((t) => ({ ...t, selectedWorker: w }))
              }
              onToggleRetrofitBundle={(ticketId) =>
                updateActiveThread((t) => ({ ...t, bundleRetrofitTicketId: ticketId }))
              }
              onToggleBacklogBundle={handleToggleBacklogBundle}
              onOpenSdkDrawer={() => setSdkDrawerOpen(true)}
              onDispatchJob={handleDispatchJob}
            />

            {/* Bottom Activity Tabs */}
            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap gap-1.5 border-b border-rudraksha/20 pb-2">
                <button
                  onClick={() => setActivityTab('BRAIN')}
                  className={`rounded px-3 py-1.5 font-telemetry text-xs transition ${
                    activityTab === 'BRAIN'
                      ? 'bg-masi text-shweta font-bold'
                      : 'bg-shweta text-rudraksha border border-rudraksha/20 hover:border-sage'
                  }`}
                >
                  Project Brain
                  {pendingPromoCount > 0 && (
                    <span className="ml-1.5 rounded-full bg-gold px-1.5 py-0.5 text-[9px] text-masi">
                      {pendingPromoCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setActivityTab('BACKLOG')}
                  className={`rounded px-3 py-1.5 font-telemetry text-xs transition ${
                    activityTab === 'BACKLOG'
                      ? 'bg-masi text-shweta font-bold'
                      : 'bg-shweta text-rudraksha border border-rudraksha/20 hover:border-sage'
                  }`}
                >
                  Bugs &amp; Features
                  {openBacklogCount > 0 && (
                    <span className="ml-1.5 rounded-full bg-agni px-1.5 py-0.5 text-[9px] text-shweta">
                      {openBacklogCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setActivityTab('ARTIFACTS')}
                  className={`rounded px-3 py-1.5 font-telemetry text-xs transition ${
                    activityTab === 'ARTIFACTS'
                      ? 'bg-masi text-shweta font-bold'
                      : 'bg-shweta text-rudraksha border border-rudraksha/20 hover:border-sage'
                  }`}
                >
                  Artifacts ({state.artifacts.filter((a) => a.projectId === activeProject.id).length})
                </button>
                <button
                  onClick={() => setActivityTab('QUEUE')}
                  className={`rounded px-3 py-1.5 font-telemetry text-xs transition ${
                    activityTab === 'QUEUE'
                      ? 'bg-masi text-shweta font-bold'
                      : 'bg-shweta text-rudraksha border border-rudraksha/20 hover:border-sage'
                  }`}
                >
                  Queue &amp; Runs ({projectJobs.length})
                </button>
              </div>

              {activityTab === 'BRAIN' && (
                <MemoryVaultPanel
                  project={activeProject}
                  pendingPromotions={activeThread.pendingPromotions}
                  onApprovePromotion={handleApprovePromotion}
                  onDismissPromotion={handleDismissPromotion}
                  onProposeDecision={handleProposeDecision}
                />
              )}

              {activityTab === 'BACKLOG' && (
                <BacklogPanel
                  items={activeProject.backlog}
                  onAddItem={handleAddBacklogItem}
                  onToggleDone={handleToggleBacklogDone}
                />
              )}

              {activityTab === 'ARTIFACTS' && (
                <ArtifactsShelf
                  artifacts={state.artifacts.filter((a) => a.projectId === activeProject.id)}
                  onTogglePin={handleTogglePin}
                />
              )}

              {activityTab === 'QUEUE' && (
                <QueueAndLedgerPane jobs={projectJobs} projectName={activeProject.name} />
              )}
            </div>
          </main>

          {/* Persistent Bottom Rambler Composer */}
          <RamblerBar onSendMessage={handleSendMessage} />

          {/* Pullable Right-Side SDK Toolbox Drawer */}
          <SdkPalette
            isOpen={sdkDrawerOpen}
            onClose={() => setSdkDrawerOpen(false)}
            attachedTiles={activeThread.attachedTiles}
            onToggleTile={handleToggleSdkTile}
            onUpdateComment={handleUpdateSdkComment}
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
      {showGuide && <QuickGuideModal onClose={() => setShowGuide(false)} />}
    </div>
  );
}
