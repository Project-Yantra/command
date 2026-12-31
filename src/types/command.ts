export type MemoryBlockType = 'VISION' | 'DECISIONS' | 'AGENTS_MD' | 'BRAND_RULES' | 'CHANGELOG';

export type TaskComplexity = 'T0' | 'T1' | 'T2' | 'T3';

export type RouteOption =
  | 'ULTRA_QUEUE'
  | 'GH_ACTIONS'
  | 'GOOGLE_DIRECT'
  | 'OPENROUTER_FALLBACK';

export type AgentOption =
  | 'AGY_CODING'
  | 'AGY_PRODUCTION'
  | 'YANTRA_PDF_COMPILER'
  | 'DIRECT_KOSH_LLM';

export type ModelOption =
  | 'NO_LLM'
  | 'AGY_ULTRA_SUB'
  | 'GEMINI_FLASH_LITE'
  | 'GEMMA_4_31B'
  | 'OPENROUTER_FREE'
  | 'KIMI_K25_OR'
  | 'CLAUDE_SONNET_OR';

export type UrgencyMode = 'ASYNC_ZERO_COST' | 'INSTANT';

export type ArtifactKind = 'PR' | 'PDF' | 'DOCX' | 'XLSX' | 'ZIP' | 'URL';

export type RetrofitStatus = 'NATIVE' | 'PHASE_A_CONTROLLED' | 'PHASE_B_ANVAYA_COMPLETE';

export type ThreadKind = 'CODE' | 'DOCS';

export type RepoLockMode = 'SAFE_SEQUENTIAL' | 'PARALLEL_AUTO_REBASE';

export interface SdkTile {
  id: string;
  order: number;
  name: string;
  module: string;
  shortLabel: string;
  pinnedContract: string;
  defaultPlaceholder: string;
}

export interface AttachedSdkTile {
  tileId: string;
  commentOverride: string;
}

export interface ChatAttachment {
  id: string;
  name: string;
  type: string;
  sizeLabel: string;
  dataUrl?: string;
}

export interface ThreadMessage {
  id: string;
  sender: 'USER' | 'COMMAND';
  text: string;
  attachments?: ChatAttachment[];
  createdAt: string;
}

export interface MemoryPromotion {
  id: string;
  targetBlock: MemoryBlockType;
  summary: string;
  proposedAddition: string;
  status: 'PENDING' | 'APPROVED' | 'DISMISSED';
  createdAt: string;
}

export interface BacklogItem {
  id: string;
  kind: 'BUG' | 'FEATURE';
  title: string;
  status: 'OPEN' | 'BUNDLED' | 'DONE';
  createdAt: string;
}

export interface ThreadState {
  id: string;
  projectId: string;
  title: string;
  kind: ThreadKind;
  status: 'ACTIVE' | 'ARCHIVED';
  transcript: string;
  messages: ThreadMessage[];
  attachedTiles: AttachedSdkTile[];
  urgency: UrgencyMode;
  routeOverride: RouteOption | null;
  agentOverride: AgentOption | null;
  modelOverride: ModelOption | null;
  bundleRetrofitTicketId: string | null;
  bundledBacklogIds: string[];
  pendingPromotions: MemoryPromotion[];
  updatedAt: string;
}

export interface RetrofitTicket {
  id: string;
  seam: 'anvaya.auth' | 'anvaya.vault' | 'anvaya.storage';
  legacyFile: string;
  description: string;
  bundleOnNextBuild: boolean;
  status: 'QUEUED' | 'DONE';
}

export interface ProjectMemoryVault {
  VISION: string;
  DECISIONS: string;
  AGENTS_MD: string;
  BRAND_RULES: string;
  CHANGELOG: string;
}

export interface Project {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  githubRepo: string;
  driveFolder: string;
  retrofitStatus: RetrofitStatus;
  repoLockMode: RepoLockMode;
  zdrRequired: boolean;
  monthlyBudgetCapUsd: number;
  spentUsd: number;
  memory: ProjectMemoryVault;
  retrofitBacklog: RetrofitTicket[];
  backlog: BacklogItem[];
}

export interface JobRecord {
  id: string;
  projectId: string;
  threadId: string;
  threadTitle: string;
  objective: string;
  complexityTier: TaskComplexity;
  route: RouteOption;
  agentLabel: string;
  modelLabel: string;
  zdrEnforced: boolean;
  status: 'QUEUED' | 'RUNNING' | 'COMPLETED';
  queueNote?: string;
  estimatedCostUsd: number;
  tokensSaved: number;
  attachedTileIds: string[];
  bundledRetrofitSeam?: string;
  runPacketMd: string;
  createdAt: string;
}

export interface ArtifactItem {
  id: string;
  projectId: string;
  threadId: string;
  kind: ArtifactKind;
  filename: string;
  version: string;
  url: string;
  linterPassed: boolean;
  isPinned: boolean;
  createdAt: string;
}

export interface MudraState {
  monthlyUltraCreditUsd: number;
  opsCapUsd: number;
  opsSpentUsd: number;
  runtimeRingFenceUsd: number;
  runtimeSpentUsd: number;
  tokensSavedTotal: number;
}

export interface CommandWorkspaceState {
  projects: Project[];
  threads: ThreadState[];
  jobs: JobRecord[];
  artifacts: ArtifactItem[];
  mudra: MudraState;
}
