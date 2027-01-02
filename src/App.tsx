import React, { useEffect, useState } from 'react';
import {
  ChatAttachment,
  ChatModelOption,
  CommandWorkspaceState,
  DiscussionThread,
  JobSheetDraft,
  LibraryDoc,
  MemoryBlockType,
  Project,
  RegisterItemKind,
  RegisterItemStatus,
  ThreadLane,
  TicketDraft,
} from './types/command';
import { INITIAL_WORKSPACE_STATE } from './data/seedData';
import { storageAdapter } from './storage/storageAdapter';
import {
  AGENT_META,
  MODEL_META,
  profileJobSheet,
  suggestSdkIdsFromText,
} from './utils/taskProfiler';
import { HeaderCreditPulse } from './components/HeaderCreditPulse';
import { ProjectHub } from './components/ProjectHub';
import { BriefLibraryTab } from './components/BriefLibraryTab';
import { DiscussionsTab } from './components/DiscussionsTab';
import { RegisterTab } from './components/RegisterTab';
import { JobSheetTab } from './components/JobSheetTab';
import { ResultsTelemetryTab } from './components/ResultsTelemetryTab';
import { SdkPalette } from './components/SdkPalette';
import { RetrofitWizardModal } from './components/RetrofitWizardModal';
import { NewProjectModal } from './components/NewProjectModal';
import { LiveOpsFloor } from './components/LiveOpsFloor';
import { createFlightFromJob, FlightTelemetry, totalRouteDuration } from './utils/flightSimulator';
import { AboutModal } from './components/AboutModal';
import { QuickGuideModal } from './components/QuickGuideModal';
import { RepoExplorerModal } from './components/RepoExplorerModal';
import { approveTicketDraft, fetchAvailableModels, streamOrchestratedChat } from './lib/chatOrchestratorBridge';
import { WarmMemoryModal } from './components/WarmMemoryModal';
import { PythonWorkerModal } from './components/PythonWorkerModal';
import { GuardrailsModal } from './components/GuardrailsModal';
import { AgentsModal } from './components/AgentsModal';
import { ProfileModal } from './components/ProfileModal';
import { DriveLibraryModal } from './components/DriveLibraryModal';
import { getGuardrailsStatus } from './lib/guardrailsBridge';
import { ArrowLeft, Lock, Package, RotateCcw } from 'lucide-react';

type ProjectTab = 'BRIEF' | 'DISCUSSIONS' | 'REGISTER' | 'JOB_SHEET' | 'RESULTS';

export default function App() {
  const [state, setState] = useState<CommandWorkspaceState>(INITIAL_WORKSPACE_STATE);
  const [loaded, setLoaded] = useState(false);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ProjectTab>('BRIEF');
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [availableModels, setAvailableModels] = useState<ChatModelOption[]>([
    { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Fast)', provider: 'google', tier: 'fast', configured: true, zdrSupported: false },
    { id: 'gemini-4-neon', label: 'Gemini 4 Neon (Deep)', provider: 'google', tier: 'deep', configured: true, zdrSupported: false },
  ]);
  const [selectedModelId, setSelectedModelId] = useState<string>('gemini-3.8-flash');
  const [lastQueuedTicketId, setLastQueuedTicketId] = useState<string | null>(null);

  useEffect(() => {
    fetchAvailableModels()
      .then((res) => {
        if (res.ok && res.models.length > 0) {
          setAvailableModels(res.models);
          if (res.defaultModel) setSelectedModelId(res.defaultModel);
        }
      })
      .catch(() => {
        // Offline or unconfigured fallback
      });
  }, []);
  const [sdkDrawerOpen, setSdkDrawerOpen] = useState(false);
  const [showRetrofit, setShowRetrofit] = useState(false);
  const [showNewProject, setShowNewProject] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showRepoExplorer, setShowRepoExplorer] = useState(false);
  const [showWarmMemory, setShowWarmMemory] = useState(false);
  const [showPythonWorker, setShowPythonWorker] = useState(false);
  const [showAgents, setShowAgents] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showDriveLibrary, setShowDriveLibrary] = useState(() => new URLSearchParams(window.location.search).has('drive'));
  const [showGuardrails, setShowGuardrails] = useState(false);
  const [killSwitchActive, setKillSwitchActive] = useState(false);

  useEffect(() => {
    getGuardrailsStatus().then((st) => setKillSwitchActive(Boolean(st.stopAll))).catch(() => {});
  }, []);
  const [showMudraAlert, setShowMudraAlert] = useState(false);
  const [browserOffline, setBrowserOffline] = useState(!navigator.onLine);
  const [flightModeSimulated, setFlightModeSimulated] = useState(false);
  const [showLiveOps, setShowLiveOps] = useState(false);
  const [selectedFlightJobId, setSelectedFlightJobId] = useState<string | null>(null);
  const [simSpeed, setSimSpeed] = useState<1 | 2>(1);
  const [flights, setFlights] = useState<Record<string, FlightTelemetry>>({});

  const isOffline = browserOffline || flightModeSimulated;

  useEffect(() => {
    const onOnline = () => setBrowserOffline(false);
    const onOffline = () => setBrowserOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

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


  // Ensure every JobRecord has a corresponding FlightTelemetry entry
  useEffect(() => {
    setFlights((prev) => {
      let changed = false;
      const next = { ...prev };
      state.jobs.forEach((job, idx) => {
        if (!next[job.id]) {
          next[job.id] = createFlightFromJob(job, idx);
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [state.jobs]);

  // Simulation heartbeat (advances IN_FLIGHT agents, enforces Safe Sequential repo locks, and lands finished jobs)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setFlights((prev) => {
        const entries = Object.values(prev);
        const hasActive = entries.some((f) => f.status === 'IN_FLIGHT' || f.status === 'HOLDING');
        if (!hasActive) return prev;

        const next: Record<string, FlightTelemetry> = { ...prev };
        const newlyLandedIds: string[] = [];
        const tickSec = 0.5 * simSpeed;

        // Track which Safe Sequential projects currently have an IN_FLIGHT job
        const activeByProject = new Map<string, string>();
        Object.values(next).forEach((f) => {
          if (f.status === 'IN_FLIGHT') {
            activeByProject.set(f.projectId, f.jobId);
          }
        });

        // Release HOLDING flights whose project lock is now free
        Object.values(next).forEach((f) => {
          if (f.status === 'HOLDING' && !activeByProject.has(f.projectId)) {
            const job = state.jobs.find((j) => j.id === f.jobId);
            const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            next[f.jobId] = {
              ...f,
              status: 'IN_FLIGHT',
              holdingReason: undefined,
              logs: [
                ...f.logs,
                {
                  ts,
                  step: f.waypoints[f.currentStepIndex].shortLabel,
                  text: job
                    ? `Repo lock cleared — launched ${job.id}: ${f.waypoints[f.currentStepIndex].logMessage(job)}`
                    : 'Repo lock cleared — flight launched.',
                },
              ],
            };
            activeByProject.set(f.projectId, f.jobId);
          }
        });

        // Advance IN_FLIGHT flights
        Object.values(next).forEach((f) => {
          if (f.status !== 'IN_FLIGHT') return;
          const job = state.jobs.find((j) => j.id === f.jobId);
          const wp = f.waypoints[f.currentStepIndex];
          const nextElapsed = f.elapsedSec + tickSec;
          const stepIncPct = (tickSec / wp.durationSec) * 100;
          const nextPct = f.stepProgressPct + stepIncPct;
          const totalDur = totalRouteDuration(f.waypoints);
          const remainingTotal = Math.max(0, totalDur - nextElapsed);
          const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

          if (nextPct >= 100) {
            const completedDurations = { ...f.completedStepDurations, [f.currentStepIndex]: wp.durationSec };
            const nextStepIdx = f.currentStepIndex + 1;
            if (nextStepIdx >= f.waypoints.length) {
              next[f.jobId] = {
                ...f,
                status: 'LANDED',
                stepProgressPct: 100,
                elapsedSec: totalDur,
                etaSec: 0,
                radarRadiusPct: 14,
                completedStepDurations: completedDurations,
                logs: [
                  ...f.logs,
                  { ts, step: 'Landed', text: `Flight ${f.jobId} landed cleanly. Register & Artifacts updated.` },
                ],
              };
              newlyLandedIds.push(f.jobId);
            } else {
              const nextWp = f.waypoints[nextStepIdx];
              const progressFrac = nextStepIdx / Math.max(1, f.waypoints.length - 1);
              next[f.jobId] = {
                ...f,
                currentStepIndex: nextStepIdx,
                stepProgressPct: 0,
                elapsedSec: nextElapsed,
                etaSec: remainingTotal,
                radarRadiusPct: Math.max(18, Math.round(82 - progressFrac * 64)),
                completedStepDurations: completedDurations,
                logs: [
                  ...f.logs,
                  {
                    ts,
                    step: nextWp.shortLabel,
                    text: job ? nextWp.logMessage(job) : `Entering ${nextWp.label}.`,
                  },
                ],
              };
            }
          } else {
            next[f.jobId] = {
              ...f,
              stepProgressPct: nextPct,
              elapsedSec: nextElapsed,
              etaSec: remainingTotal,
            };
          }
        });

        if (newlyLandedIds.length > 0) {
          window.setTimeout(() => {
            newlyLandedIds.forEach((id) => handleMarkJobCompleted(id));
          }, 0);
        }

        return next;
      });
    }, 500);

    return () => window.clearInterval(timer);
  }, [simSpeed, state.jobs]);

  const handleRemoveProject = (projectId: string) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.filter((p) => p.id !== projectId),
      discussions: prev.discussions.filter((d) => d.projectId !== projectId),
      jobs: prev.jobs.filter((j) => j.projectId !== projectId),
      artifacts: prev.artifacts.filter((a) => a.projectId !== projectId),
    }));
    if (activeProjectId === projectId) {
      setActiveProjectId(null);
    }
  };

  // Native Pixel / Browser Back-Button Handler (keeps user inside PWA)
  const hasOpenOverlay =
    showRepoExplorer ||
    showWarmMemory ||
    showPythonWorker ||
    showNewProject ||
    showRetrofit ||
    showAbout ||
    showGuide ||
    showMudraAlert ||
    sdkDrawerOpen ||
    showLiveOps ||
    Boolean(activeProjectId);

  useEffect(() => {
    if (hasOpenOverlay) {
      window.history.pushState({ yantraNav: true }, '');
    }
  }, [
    showRepoExplorer,
    showWarmMemory,
    showPythonWorker,
    showNewProject,
    showRetrofit,
    showAbout,
    showGuide,
    showMudraAlert,
    sdkDrawerOpen,
    showLiveOps,
    activeProjectId,
  ]);

  useEffect(() => {
    const onPopState = () => {
      if (showRepoExplorer) {
        setShowRepoExplorer(false);
        return;
      }
      if (showWarmMemory) {
        setShowWarmMemory(false);
        return;
      }
      if (showPythonWorker) {
        setShowPythonWorker(false);
        return;
      }
      if (showNewProject) {
        setShowNewProject(false);
        return;
      }
      if (showRetrofit) {
        setShowRetrofit(false);
        return;
      }
      if (showAbout) {
        setShowAbout(false);
        return;
      }
      if (showGuide) {
        setShowGuide(false);
        return;
      }
      if (showMudraAlert) {
        setShowMudraAlert(false);
        return;
      }
      if (sdkDrawerOpen) {
        setSdkDrawerOpen(false);
        return;
      }
      if (showLiveOps) {
        setShowLiveOps(false);
        return;
      }
      if (activeProjectId) {
        setActiveProjectId(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [
    showRepoExplorer,
    showWarmMemory,
    showPythonWorker,
    showNewProject,
    showRetrofit,
    showAbout,
    showGuide,
    showMudraAlert,
    sdkDrawerOpen,
    showLiveOps,
    activeProjectId,
  ]);

  const activeProject = state.projects.find((p) => p.id === activeProjectId) || null;
  const projectDiscussions = activeProject
    ? state.discussions.filter((d) => d.projectId === activeProject.id)
    : [];
  const projectJobs = activeProject
    ? state.jobs.filter((j) => j.projectId === activeProject.id)
    : [];
  const pendingSyncCount = state.jobs.filter((j) => j.status === 'PENDING_SYNC').length;

  const updateProject = (projectId: string, updater: (p: Project) => Project) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === projectId ? updater(p) : p)),
    }));
  };


  const inFlightCount = Object.values(flights).filter((f) => f.status === 'IN_FLIGHT').length;

  const handleLaunchJob = (jobId: string) => {
    const job = state.jobs.find((j) => j.id === jobId);
    if (!job) return;
    const project = state.projects.find((p) => p.id === job.projectId);
    const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    setFlights((prev) => {
      const existing = prev[jobId] || createFlightFromJob(job, 0);
      const blocker =
        project?.repoLockMode === 'SAFE_SEQUENTIAL'
          ? Object.values(prev).find(
              (f) => f.projectId === job.projectId && f.jobId !== jobId && f.status === 'IN_FLIGHT'
            )
          : undefined;

      if (blocker) {
        return {
          ...prev,
          [jobId]: {
            ...existing,
            status: 'HOLDING',
            holdingReason: `Safe Sequential Repo Lock: Waiting for ${blocker.jobId}`,
            logs: [
              ...existing.logs,
              { ts, step: 'Holding', text: `Holding at gate — waiting for ${blocker.jobId} on ${project?.name}.` },
            ],
          },
        };
      }

      return {
        ...prev,
        [jobId]: {
          ...existing,
          status: 'IN_FLIGHT',
          holdingReason: undefined,
          logs: [
            ...existing.logs,
            {
              ts,
              step: existing.waypoints[existing.currentStepIndex].shortLabel,
              text: existing.waypoints[existing.currentStepIndex].logMessage(job),
            },
          ],
        },
      };
    });
    setSelectedFlightJobId(jobId);
  };

  const handlePauseResumeJob = (jobId: string) => {
    setFlights((prev) => {
      const f = prev[jobId];
      if (!f) return prev;
      const nextStatus = f.status === 'PAUSED' ? 'IN_FLIGHT' : 'PAUSED';
      return { ...prev, [jobId]: { ...f, status: nextStatus } };
    });
  };

  const handleAbortJob = (jobId: string) => {
    setFlights((prev) => {
      const f = prev[jobId];
      if (!f) return prev;
      const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      return {
        ...prev,
        [jobId]: {
          ...f,
          status: 'ABORTED',
          etaSec: 0,
          logs: [...f.logs, { ts, step: 'Aborted', text: 'Flight aborted by dispatcher.' }],
        },
      };
    });
  };

  const handleRunParallelDrill = () => {
    const baseNum = 50 + state.jobs.length;
    const drillJobs = [
      {
        id: `JOB-0${baseNum}`,
        projectId: 'anchor',
        title: 'Voice-stall watchdog + Anvaya sync PR',
        objective: '12s silent-stall watchdog + Anvaya storage adapter',
        assignedRegisterCodes: ['BUG-01'],
        complexityTier: 'T2' as const,
        route: 'ULTRA_QUEUE' as const,
        agentLabel: 'Antigravity Coding Agent',
        modelLabel: 'Antigravity Ultra 5x Sub ($0 API)',
        zdrEnforced: false,
        status: 'QUEUED' as const,
        estimatedCostUsd: 0.0,
        tokensSaved: 52000,
        attachedTileIds: ['anvaya-sync'],
        bundledRetrofitSeam: 'anvaya.storage',
        runPacketMd: '# Drill Packet — Anchor AGY Coding',
        createdAt: 'Now',
      },
      {
        id: `JOB-0${baseNum + 1}`,
        projectId: 'sanchaya',
        title: 'iPadOS share-sheet label & table fix',
        objective: 'Tweak share-sheet copy and table parser',
        assignedRegisterCodes: ['FEAT-01'],
        complexityTier: 'T1' as const,
        route: 'GOOGLE_DIRECT' as const,
        agentLabel: 'Direct Kosh LLM Dispatch',
        modelLabel: 'Gemini 3.5 Flash-Lite (Direct)',
        zdrEnforced: false,
        status: 'QUEUED' as const,
        estimatedCostUsd: 0.01,
        tokensSaved: 18000,
        attachedTileIds: ['yantra-ui'],
        runPacketMd: '# Drill Packet — Sanchaya Flash-Lite',
        createdAt: 'Now',
      },
      {
        id: `JOB-0${baseNum + 2}`,
        projectId: 'akriti',
        title: 'Compile Ākṛti Monograph PDF (0-drift)',
        objective: 'Typst PDF build on 7 GB RAM GitHub Actions runner',
        assignedRegisterCodes: [],
        complexityTier: 'T0' as const,
        route: 'GH_ACTIONS' as const,
        agentLabel: 'Yantra PDF & Style Compiler',
        modelLabel: 'No LLM (Deterministic Compiler)',
        zdrEnforced: false,
        status: 'QUEUED' as const,
        estimatedCostUsd: 0.0,
        tokensSaved: 38000,
        attachedTileIds: ['yantra-pdf'],
        runPacketMd: '# Drill Packet — Akriti GH Actions',
        createdAt: 'Now',
      },
    ];

    setState((prev) => ({
      ...prev,
      jobs: [...drillJobs, ...prev.jobs],
    }));

    const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setFlights((prev) => {
      const next = { ...prev };
      drillJobs.forEach((job, idx) => {
        const fl = createFlightFromJob(job, idx);
        fl.status = 'IN_FLIGHT';
        fl.logs.push({
          ts,
          step: fl.waypoints[0].shortLabel,
          text: fl.waypoints[0].logMessage(job),
        });
        next[job.id] = fl;
      });
      return next;
    });
    setSelectedFlightJobId(drillJobs[0].id);
  };

  const selectProject = (projectId: string, initialTab: ProjectTab = 'BRIEF') => {
    setShowLiveOps(false);
    setActiveProjectId(projectId);
    setActiveTab(initialTab);
    const first = state.discussions.find((d) => d.projectId === projectId);
    setActiveThreadId(first?.id ?? null);
  };

  const handleCacheForFlight = async () => {
    try {
      if (navigator.storage && navigator.storage.persist) {
        await navigator.storage.persist();
      }
      await storageAdapter.saveWorkspace(state);
    } catch {
      // Fallback already persisted
    }
    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setState((prev) => ({ ...prev, lastFlightCacheAt: `Today, ${stamp}` }));
  };


  const handleExportBackup = () => {
    const json = JSON.stringify(state, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yantra-command-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as CommandWorkspaceState;
        if (parsed && Array.isArray(parsed.projects) && parsed.mudra) {
          setState(parsed);
          setActiveProjectId(null);
        } else {
          window.alert('Invalid Yantra Command backup file.');
        }
      } catch {
        window.alert('Could not parse backup JSON file.');
      }
    };
    reader.readAsText(file);
  };

  const handleSyncNow = () => {
    setState((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) =>
        j.status === 'PENDING_SYNC' ? { ...j, status: 'QUEUED', queueNote: 'SYNCED' } : j
      ),
    }));
  };

  const handleCreateThread = (lane: ThreadLane, title: string, linkedParentCode?: string) => {
    if (!activeProject) return;
    const newThread: DiscussionThread = {
      id: `disc-${activeProject.id}-${Date.now()}`,
      projectId: activeProject.id,
      title,
      lane,
      linkedParentCode,
      status: 'ACTIVE',
      messages: [],
      updatedAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, discussions: [newThread, ...prev.discussions] }));
    setActiveThreadId(newThread.id);
  };

  const handleSendMessage = async (threadId: string, text: string, attachments: ChatAttachment[]) => {
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsgId = `msg-${Date.now()}`;
    const replyMsgId = `msg-${Date.now() + 1}`;
    const userText = text || '(Attached files)';

    const targetThread = state.discussions.find((d) => d.id === threadId);
    const historySnapshot = (targetThread?.messages || []).slice(-10).map((m) => ({
      sender: m.sender,
      text: m.text,
    }));

    setState((prev) => ({
      ...prev,
      discussions: prev.discussions.map((d) =>
        d.id === threadId
          ? {
              ...d,
              messages: [
                ...d.messages,
                {
                  id: userMsgId,
                  sender: 'USER',
                  text: userText,
                  attachments,
                  createdAt: now,
                },
                {
                  id: replyMsgId,
                  sender: 'COMMAND',
                  text: isOffline
                    ? 'Saved locally in Flight Mode. Ready to Log to Register or append to SUMMARY.md.'
                    : 'Thinking & checking Warm Memory...',
                  createdAt: now,
                },
              ],
            }
          : d
      ),
    }));

    if (isOffline) return;

    const chosenModel = availableModels.find((m) => m.id === selectedModelId);

    try {
      const res = await streamOrchestratedChat(
        {
          projectSlug: activeProject?.slug || 'general',
          projectName: activeProject?.name || 'Yantra Command',
          threadTitle: targetThread?.title || 'General Thread',
          message: userText,
          history: historySnapshot,
          model: selectedModelId,
          provider: chosenModel?.provider || 'google',
          zdrRequired: activeProject?.zdrRequired || false,
          githubRepo: activeProject?.githubRepo || '',
          readRepos: activeProject?.readRepos || [],
          attachments,
        },
        (partialText) => {
          setState((prev) => ({
            ...prev,
            discussions: prev.discussions.map((d) =>
              d.id === threadId
                ? {
                    ...d,
                    messages: d.messages.map((m) =>
                      m.id === replyMsgId ? { ...m, text: partialText } : m
                    ),
                  }
                : d
            ),
          }));
        }
      );

      const metaParts: string[] = [];
      if (res.memoryHitsCount > 0) metaParts.push(`Recalled ${res.memoryHitsCount} memory chunk(s)`);
      if (res.toolEvents.length > 0) metaParts.push(...res.toolEvents);
      const footer = metaParts.length > 0 ? `\n\n— ${metaParts.join(' • ')}` : '';

      setState((prev) => ({
        ...prev,
        discussions: prev.discussions.map((d) =>
          d.id === threadId
            ? {
                ...d,
                messages: d.messages.map((m) =>
                  m.id === replyMsgId
                    ? {
                        ...m,
                        text: `${res.reply}${footer}`,
                        workerJobIds: res.workerJobIds || [],
                        ticketDrafts: res.ticketDrafts || [],
                        modelUsed: res.model || selectedModelId,
                      }
                    : m
                ),
              }
            : d
        ),
      }));
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Orchestrator request failed';
      setState((prev) => ({
        ...prev,
        discussions: prev.discussions.map((d) =>
          d.id === threadId
            ? {
                ...d,
                messages: d.messages.map((m) =>
                  m.id === replyMsgId ? { ...m, text: `Orchestrator error: ${errMsg}` } : m
                ),
              }
            : d
        ),
      }));
    }
  };

  const handleAddRegisterItem = (
    kind: RegisterItemKind,
    title: string,
    linkedParentCode?: string
  ) => {
    if (!activeProject) return;
    const nextNum = activeProject.register.filter((r) => r.kind === kind).length + 1;
    const code = `${kind}-${String(nextNum).padStart(2, '0')}`;
    updateProject(activeProject.id, (p) => ({
      ...p,
      register: [
        {
          id: `reg-${Date.now()}`,
          code,
          kind,
          title,
          linkedParentCode,
          status: 'OPEN',
          createdAt: new Date().toISOString().slice(0, 10),
        },
        ...p.register,
      ],
    }));
  };

  const handleLogToRegister = (thread: DiscussionThread, text: string) => {
    handleAddRegisterItem(thread.lane, text.slice(0, 120), thread.linkedParentCode);
    setActiveTab('REGISTER');
  };

  const handlePushToJobSheet = (itemIds: string[]) => {
    if (!activeProject) return;
    const items = activeProject.register.filter((r) => itemIds.includes(r.id));
    const combined = items.map((i) => `${i.code}: ${i.title}`).join('\n');
    const autoSdks = suggestSdkIdsFromText(combined);

    updateProject(activeProject.id, (p) => {
      const existingTileIds = new Set(p.activeJobSheet.attachedTiles.map((t) => t.tileId));
      const addedTiles = autoSdks
        .filter((id) => !existingTileIds.has(id))
        .map((tileId) => ({ tileId, commentOverride: '' }));

      return {
        ...p,
        activeJobSheet: {
          ...p.activeJobSheet,
          title:
            items.length === 1
              ? `${items[0].code} — ${items[0].title.slice(0, 70)}`
              : `Build & Fix (${items.map((i) => i.code).join(', ')})`,
          instructions: p.activeJobSheet.instructions || combined,
          assignedRegisterIds: itemIds,
          attachedTiles: [...p.activeJobSheet.attachedTiles, ...addedTiles],
        },
      };
    });
    setActiveTab('JOB_SHEET');
  };

  const handleAutoMatchSdks = () => {
    if (!activeProject) return;
    const text = `${activeProject.activeJobSheet.title} ${activeProject.activeJobSheet.instructions}`;
    const matched = suggestSdkIdsFromText(text);
    updateProject(activeProject.id, (p) => {
      const existing = new Set(p.activeJobSheet.attachedTiles.map((t) => t.tileId));
      const added = matched
        .filter((id) => !existing.has(id))
        .map((tileId) => ({ tileId, commentOverride: '' }));
      return {
        ...p,
        activeJobSheet: {
          ...p.activeJobSheet,
          attachedTiles: [...p.activeJobSheet.attachedTiles, ...added],
        },
      };
    });
  };

  const handleLoadDraftToJobSheet = (draft: TicketDraft) => {
    if (!activeProject) return;
    setLastQueuedTicketId(null);
    updateProject(activeProject.id, (p) => ({
      ...p,
      activeJobSheet: {
        ...p.activeJobSheet,
        title: draft.title || p.activeJobSheet.title,
        instructions: draft.outcome || p.activeJobSheet.instructions,
        constraints: draft.constraints || p.activeJobSheet.constraints || '',
        acceptanceCriteria: draft.verify || p.activeJobSheet.acceptanceCriteria,
        budget: draft.budget || p.activeJobSheet.budget || '15 min, 1 try',
        recommendedRunner: draft.recommendedAgent,
        runnerRationale: draft.agentRationale,
        routeOverride: draft.providerBucket === 'openrouter' ? 'OPENROUTER_FALLBACK' : null,
      },
    }));
    setActiveTab('JOB_SHEET');
  };

  const handleDispatchJob = () => {
    if (!activeProject) return;
    const profile = profileJobSheet(activeProject);
    const jobId = `JOB-0${43 + state.jobs.length}`;
    const assignedItems = activeProject.register.filter((r) =>
      activeProject.activeJobSheet.assignedRegisterIds.includes(r.id)
    );
    const existingQueued = projectJobs.find((j) => j.status === 'QUEUED');
    const queueNote =
      !isOffline && activeProject.repoLockMode === 'SAFE_SEQUENTIAL' && existingQueued
        ? `AFTER ${existingQueued.id}`
        : undefined;

    const newJob = {
      id: jobId,
      projectId: activeProject.id,
      title: activeProject.activeJobSheet.title || 'Untitled Task',
      objective: profile.objective,
      assignedRegisterCodes: assignedItems.map((i) => i.code),
      complexityTier: profile.complexity,
      route: profile.activeRoute,
      agentLabel: AGENT_META[profile.activeAgent].label,
      modelLabel: MODEL_META[profile.activeModel].label,
      zdrEnforced: profile.zdrEnforced,
      status: isOffline ? ('PENDING_SYNC' as const) : ('QUEUED' as const),
      queueNote,
      estimatedCostUsd: profile.estimatedCostUsd,
      tokensSaved: profile.tokensSaved,
      attachedTileIds: activeProject.activeJobSheet.attachedTiles.map((a) => a.tileId),
      bundledRetrofitSeam: profile.bundledRetrofitLabel ?? undefined,
      runPacketMd: profile.runPacketMd,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setState((prev) => ({
      ...prev,
      jobs: [newJob, ...prev.jobs],
      projects: prev.projects.map((p) =>
        p.id === activeProject.id
          ? {
              ...p,
              spentUsd: Number((p.spentUsd + profile.estimatedCostUsd).toFixed(2)),
              register: p.register.map((r) =>
                p.activeJobSheet.assignedRegisterIds.includes(r.id)
                  ? { ...r, status: 'IN_PROGRESS', lastHandledByJobId: jobId }
                  : r
              ),
            }
          : p
      ),
      mudra: {
        ...prev.mudra,
        opsSpentUsd: Number((prev.mudra.opsSpentUsd + profile.estimatedCostUsd).toFixed(2)),
        tokensSavedTotal: prev.mudra.tokensSavedTotal + profile.tokensSaved,
      },
    }));

    if (!isOffline) {
      const sheet = activeProject.activeJobSheet;
      const combinedConstraints = [
        sheet.constraints || 'Do not push directly to main.',
        `Route: ${profile.activeRoute} | Agent: ${profile.activeAgent} | Complexity: ${profile.complexity}`,
        profile.zdrEnforced ? 'ZDR Enforced (no free OpenRouter pools)' : '',
      ]
        .filter(Boolean)
        .join(' | ');

      approveTicketDraft({
        project: activeProject.slug || 'general',
        title: sheet.title || 'Untitled Task',
        outcome: sheet.instructions || profile.objective || sheet.title,
        constraints: combinedConstraints,
        verify: sheet.acceptanceCriteria || 'Deliverable satisfies outcome and constraints.',
        budget: sheet.budget || '15 min, 1 try',
        providerBucket: profile.activeRoute === 'OPENROUTER_FALLBACK' ? 'openrouter' : 'ultra',
      })
        .then((res) => {
          if (res?.ticket?.ticketId) {
            setLastQueuedTicketId(res.ticket.ticketId);
          }
        })
        .catch(() => {
          // Local job still recorded in Results
        });
    }

    setActiveTab('RESULTS');
  };

  const handleMarkJobCompleted = (jobId: string) => {
    const job = state.jobs.find((j) => j.id === jobId);
    if (!job) return;
    setState((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) => (j.id === jobId ? { ...j, status: 'COMPLETED' } : j)),
      projects: prev.projects.map((p) =>
        p.id === job.projectId
          ? {
              ...p,
              register: p.register.map((r) =>
                job.assignedRegisterCodes.includes(r.code)
                  ? { ...r, status: 'CLOSED', lastHandledByJobId: jobId, closedByJobId: jobId }
                  : r
              ),
            }
          : p
      ),
    }));
  };

  const openRegisterCount = activeProject
    ? activeProject.register.filter((r) => r.status !== 'CLOSED').length
    : 0;

  return (
    <div className="flex min-h-screen flex-col bg-vibhuti text-masi">
      <HeaderCreditPulse
        mudra={state.mudra}
        isOffline={isOffline}
        flightModeSimulated={flightModeSimulated}
        pendingSyncCount={pendingSyncCount}
        inFlightCount={inFlightCount}
        isLiveOpsOpen={showLiveOps}
        onOpenLiveOps={() => setShowLiveOps((v) => !v)}
        onOpenRepoExplorer={() => setShowRepoExplorer(true)}
        onOpenWarmMemory={() => setShowWarmMemory(true)}
        onOpenDriveLibrary={() => setShowDriveLibrary(true)}
        onOpenPythonWorker={() => setShowPythonWorker(true)}
        onOpenAgents={() => setShowAgents(true)}
        onOpenProfile={() => setShowProfile(true)}
        onOpenGuardrails={() => setShowGuardrails(true)}
        killSwitchActive={killSwitchActive}
        onToggleFlightMode={() => setFlightModeSimulated((v) => !v)}
        onSyncNow={handleSyncNow}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onGoHome={() => {
          setShowLiveOps(false);
          setActiveProjectId(null);
        }}
        onOpenAbout={() => setShowAbout(true)}
        onOpenGuide={() => setShowGuide(true)}
        onToggleMudraBanner={() => setShowMudraAlert((v) => !v)}
      />

      {showMudraAlert && (
        <div className="border-b border-sage/30 bg-shweta px-4 py-2 text-center font-telemetry text-xs text-masi">
          Mudra FinOps Active: $40.00/mo Ultra Credit • $5.00 Command Ops Cap • $35.00 Protected Runtime Ring-Fence • OpenRouter Default Fallback + ZDR for B2B.
          <button
            onClick={() => storageAdapter.resetWorkspace().then(setState)}
            className="ml-3 inline-flex items-center gap-1 text-agni underline"
          >
            <RotateCcw className="h-3 w-3" /> Reset Demo State
          </button>
        </div>
      )}

      {showLiveOps ? (
        <div className="flex-1">
          <LiveOpsFloor
            projects={state.projects}
            jobs={state.jobs}
            flights={flights}
            selectedJobId={selectedFlightJobId}
            simSpeed={simSpeed}
            onSelectJob={setSelectedFlightJobId}
            onToggleSpeed={() => setSimSpeed((s) => (s === 1 ? 2 : 1))}
            onRunParallelDrill={handleRunParallelDrill}
            onLaunchJob={handleLaunchJob}
            onPauseResumeJob={handlePauseResumeJob}
            onAbortJob={handleAbortJob}
            onBackToDashboard={() => setShowLiveOps(false)}
            onOpenProject={(id) => selectProject(id, 'RESULTS')}
          />
        </div>
      ) : !activeProject ? (
        <div className="flex-1">
          <ProjectHub
            projects={state.projects}
            discussions={state.discussions}
            jobs={state.jobs}
            mudra={state.mudra}
            lastFlightCacheAt={state.lastFlightCacheAt}
            onCacheForFlight={handleCacheForFlight}
            onSelectProject={(id) => selectProject(id, 'BRIEF')}
            onJumpToRegister={(id) => selectProject(id, 'REGISTER')}
            onJumpToResults={(id) => selectProject(id, 'RESULTS')}
            onOpenNewProject={() => setShowNewProject(true)}
            onOpenRetrofit={() => setShowRetrofit(true)}
            onRemoveProject={handleRemoveProject}
          />
        </div>
      ) : (
        <>
          {/* LEVEL 2: PROJECT COCKPIT HUD + 5-STAGE LIFECYCLE TABS */}
          <div className="border-b border-rudraksha/25 bg-shweta px-3 py-2.5 shadow-sm sm:px-5">
            <div className="mx-auto max-w-5xl space-y-2.5">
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
                    onClick={() =>
                      updateProject(activeProject.id, (p) => ({
                        ...p,
                        repoLockMode:
                          p.repoLockMode === 'SAFE_SEQUENTIAL'
                            ? 'PARALLEL_AUTO_REBASE'
                            : 'SAFE_SEQUENTIAL',
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded border border-sage/40 bg-sage/10 px-2 py-0.5 font-telemetry text-[10px] font-bold text-sage hover:bg-sage hover:text-shweta"
                    title="Toggle Repo Sync Mode"
                  >
                    <Lock className="h-3 w-3" />
                    {activeProject.repoLockMode === 'SAFE_SEQUENTIAL'
                      ? 'Safe Sequential'
                      : 'Parallel + Auto-Rebase'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded border border-rudraksha/20 bg-vibhuti px-2.5 py-1 font-telemetry text-[10px] text-masi">
                    SPEND: <strong>${activeProject.spentUsd.toFixed(2)}</strong> / $
                    {activeProject.monthlyBudgetCapUsd.toFixed(0)}
                  </span>
                  <button
                    onClick={() => setSdkDrawerOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded border border-sage bg-sage px-3 py-1.5 font-telemetry text-[11px] font-bold uppercase text-shweta shadow-sm hover:opacity-90"
                  >
                    <Package className="h-3.5 w-3.5" />
                    SDK Toolbox ({activeProject.activeJobSheet.attachedTiles.length}/9)
                  </button>
                </div>
              </div>

              {/* 5-Stage Lifecycle Navigation */}
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {(
                  [
                    { id: 'BRIEF', label: '1. Brief & Library' },
                    { id: 'DISCUSSIONS', label: `2. Discussions (${projectDiscussions.length})` },
                    { id: 'REGISTER', label: `3. Register (${openRegisterCount} open)` },
                    { id: 'JOB_SHEET', label: '4. Job Sheet' },
                    { id: 'RESULTS', label: `5. Results (${projectJobs.length})` },
                  ] as Array<{ id: ProjectTab; label: string }>
                ).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id)}
                    className={`rounded border px-3 py-1.5 font-telemetry text-xs transition ${
                      activeTab === t.id
                        ? 'border-agni bg-agni font-bold text-shweta'
                        : 'border-rudraksha/20 bg-vibhuti/60 text-masi hover:border-sage'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* FOCUSED WORK AREA (1 Tab at a Time — Zero Vertical Clutter) */}
          <main className="mx-auto w-full max-w-5xl flex-1 px-3 py-4 sm:px-5">
            {activeTab === 'BRIEF' && (
              <BriefLibraryTab
                project={activeProject}
                onUpdateSummary={(summaryMd) =>
                  updateProject(activeProject.id, (p) => ({ ...p, summaryMd }))
                }
                onAddLibraryDoc={(doc: LibraryDoc) =>
                  updateProject(activeProject.id, (p) => ({ ...p, library: [doc, ...p.library] }))
                }
                onApprovePromotion={(promoId) =>
                  updateProject(activeProject.id, (p) => {
                    const promo = p.pendingPromotions.find((pr) => pr.id === promoId);
                    if (!promo) return p;
                    return {
                      ...p,
                      memory: {
                        ...p.memory,
                        [promo.targetBlock]: `${p.memory[promo.targetBlock]}\n${promo.proposedAddition}`,
                        CHANGELOG: `- ${new Date().toISOString().slice(0, 10)}: Promoted to ${promo.targetBlock}: ${promo.summary}\n${p.memory.CHANGELOG}`,
                      },
                      pendingPromotions: p.pendingPromotions.map((pr) =>
                        pr.id === promoId ? { ...pr, status: 'APPROVED' } : pr
                      ),
                    };
                  })
                }
                onDismissPromotion={(promoId) =>
                  updateProject(activeProject.id, (p) => ({
                    ...p,
                    pendingPromotions: p.pendingPromotions.map((pr) =>
                      pr.id === promoId ? { ...pr, status: 'DISMISSED' } : pr
                    ),
                  }))
                }
                onProposeDecision={(targetBlock: MemoryBlockType, text: string) =>
                  updateProject(activeProject.id, (p) => ({
                    ...p,
                    pendingPromotions: [
                      {
                        id: `promo-${Date.now()}`,
                        targetBlock,
                        summary: text.slice(0, 80),
                        proposedAddition: `- ${text}`,
                        status: 'PENDING',
                        createdAt: new Date().toISOString(),
                      },
                      ...p.pendingPromotions,
                    ],
                  }))
                }
              />
            )}

            {activeTab === 'DISCUSSIONS' && (
              <DiscussionsTab
                project={activeProject}
                discussions={projectDiscussions}
                activeThreadId={activeThreadId}
                availableModels={availableModels}
                selectedModelId={selectedModelId}
                onSelectModel={setSelectedModelId}
                onSelectThread={setActiveThreadId}
                onCreateThread={handleCreateThread}
                onSendMessage={handleSendMessage}
                onLogToRegister={handleLogToRegister}
                onLoadDraftToJobSheet={handleLoadDraftToJobSheet}
                onAppendToSummary={(line) =>
                  updateProject(activeProject.id, (p) => ({
                    ...p,
                    summaryMd: `${p.summaryMd}\n${line}`,
                  }))
                }
              />
            )}

            {activeTab === 'REGISTER' && (
              <RegisterTab
                project={activeProject}
                onAddRegisterItem={handleAddRegisterItem}
                onUpdateStatus={(itemId, status: RegisterItemStatus) =>
                  updateProject(activeProject.id, (p) => ({
                    ...p,
                    register: p.register.map((r) =>
                      r.id === itemId
                        ? {
                            ...r,
                            status,
                            closedByJobId:
                              status === 'CLOSED'
                                ? r.closedByJobId || r.lastHandledByJobId || 'MANUAL'
                                : undefined,
                          }
                        : r
                    ),
                  }))
                }
                onPushToJobSheet={handlePushToJobSheet}
              />
            )}

            {activeTab === 'JOB_SHEET' && (
              <JobSheetTab
                project={activeProject}
                isOffline={isOffline}
                onUpdateJobSheet={(updater: (s: JobSheetDraft) => JobSheetDraft) =>
                  updateProject(activeProject.id, (p) => ({
                    ...p,
                    activeJobSheet: updater(p.activeJobSheet),
                  }))
                }
                onOpenSdkDrawer={() => setSdkDrawerOpen(true)}
                onAutoMatchSdks={handleAutoMatchSdks}
                onDispatchJob={handleDispatchJob}
                lastQueuedTicketId={lastQueuedTicketId}
              />
            )}

            {activeTab === 'RESULTS' && (
              <ResultsTelemetryTab
                project={activeProject}
                jobs={projectJobs}
                artifacts={state.artifacts.filter((a) => a.projectId === activeProject.id)}
                onTogglePin={(artifactId) =>
                  setState((prev) => ({
                    ...prev,
                    artifacts: prev.artifacts.map((a) =>
                      a.id === artifactId ? { ...a, isPinned: !a.isPinned } : a
                    ),
                  }))
                }
                onMarkJobCompleted={handleMarkJobCompleted}
              />
            )}
          </main>

          {/* Pullable Right-Side SDK Drawer */}
          <SdkPalette
            isOpen={sdkDrawerOpen}
            onClose={() => setSdkDrawerOpen(false)}
            attachedTiles={activeProject.activeJobSheet.attachedTiles}
            onToggleTile={(tileId) =>
              updateProject(activeProject.id, (p) => {
                const exists = p.activeJobSheet.attachedTiles.some((a) => a.tileId === tileId);
                return {
                  ...p,
                  activeJobSheet: {
                    ...p.activeJobSheet,
                    attachedTiles: exists
                      ? p.activeJobSheet.attachedTiles.filter((a) => a.tileId !== tileId)
                      : [...p.activeJobSheet.attachedTiles, { tileId, commentOverride: '' }],
                  },
                };
              })
            }
            onUpdateComment={(tileId, comment) =>
              updateProject(activeProject.id, (p) => ({
                ...p,
                activeJobSheet: {
                  ...p.activeJobSheet,
                  attachedTiles: p.activeJobSheet.attachedTiles.map((a) =>
                    a.tileId === tileId ? { ...a, commentOverride: comment } : a
                  ),
                },
              }))
            }
          />
        </>
      )}

      {showNewProject && (
        <NewProjectModal
          onClose={() => setShowNewProject(false)}
          onCreateProject={(newProject) => {
            setState((prev) => ({ ...prev, projects: [newProject, ...prev.projects] }));
            selectProject(newProject.id, 'BRIEF');
          }}
        />
      )}

      {showRetrofit && (
        <RetrofitWizardModal
          onClose={() => setShowRetrofit(false)}
          onCompleteRetrofit={(newProject) => {
            setState((prev) => ({ ...prev, projects: [newProject, ...prev.projects] }));
            selectProject(newProject.id);
          }}
        />
      )}

      {showAbout && <AboutModal onClose={() => setShowAbout(false)} />}
      {showGuide && <QuickGuideModal onClose={() => setShowGuide(false)} />}
      {showRepoExplorer && (
        <RepoExplorerModal onClose={() => setShowRepoExplorer(false)} />
      )}
      {showWarmMemory && (
        <WarmMemoryModal onClose={() => setShowWarmMemory(false)} />
      )}
      {showAgents && (
        <AgentsModal
          onClose={() => setShowAgents(false)}
          onOpenPythonWorker={() => setShowPythonWorker(true)}
          killSwitchActive={killSwitchActive}
          projectSlugs={state.projects.map((p) => p.slug)}
        />
      )}

      {showDriveLibrary && (
        <DriveLibraryModal
          onClose={() => {
            setShowDriveLibrary(false);
            if (window.location.search.includes('drive=')) {
              window.history.replaceState({}, '', window.location.pathname);
            }
          }}
        />
      )}

      {showProfile && (
        <ProfileModal
          onClose={() => setShowProfile(false)}
          projectSlugs={state.projects.map((p) => p.slug)}
        />
      )}

      {showGuardrails && (
        <GuardrailsModal
          onClose={() => setShowGuardrails(false)}
          onKillSwitchChanged={setKillSwitchActive}
          projectSlugs={state.projects.map((p) => p.slug)}
        />
      )}

      {showPythonWorker && (
        <PythonWorkerModal onClose={() => setShowPythonWorker(false)} />
      )}
    </div>
  );
}
