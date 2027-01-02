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

export type ThreadLane = 'REQ' | 'FEAT' | 'BUG';

export type RepoLockMode = 'SAFE_SEQUENTIAL' | 'PARALLEL_AUTO_REBASE';

export type RegisterItemKind = 'REQ' | 'FEAT' | 'BUG';

export type RegisterItemStatus = 'OPEN' | 'IN_PROGRESS' | 'PARTIAL' | 'CLOSED';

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
  textContent?: string;
}

export interface ChatModelOption {
  id: string;
  label: string;
  provider: 'google' | 'openrouter';
  tier: 'fast' | 'deep' | 'frontier' | 'open-weight';
  configured: boolean;
  zdrSupported: boolean;
}

export type RecommendedRunner =
  | 'HERMES_AUTONOMOUS'
  | 'DIRECT_KOSH_LLM'
  | 'PYTHON_WORKER'
  | 'YANTRA_PDF';

export interface TicketDraft {
  id: string;
  project: string;
  title: string;
  recommendedAgent: RecommendedRunner;
  agentRationale: string;
  providerBucket: 'ultra' | 'openrouter';
  outcome: string;
  constraints: string;
  verify: string;
  budget: string;
  status?: 'DRAFT' | 'QUEUED' | 'DISMISSED';
  queuedTicketId?: string;
}

export interface ThreadMessage {
  id: string;
  sender: 'USER' | 'COMMAND';
  text: string;
  attachments?: ChatAttachment[];
  workerJobIds?: string[];
  ticketDrafts?: TicketDraft[];
  modelUsed?: string;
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

export interface RegisterItem {
  id: string;
  code: string;
  kind: RegisterItemKind;
  title: string;
  linkedParentCode?: string;
  status: RegisterItemStatus;
  lastHandledByJobId?: string;
  closedByJobId?: string;
  createdAt: string;
}

export interface LibraryDoc {
  id: string;
  name: string;
  kind: 'PRD' | 'BLUEPRINT' | 'SPEC' | 'NOTES';
  sizeLabel: string;
  uploadedAt: string;
  excerpt: string;
}

export interface DiscussionThread {
  id: string;
  projectId: string;
  title: string;
  lane: ThreadLane;
  linkedParentCode?: string;
  status: 'ACTIVE' | 'ARCHIVED';
  messages: ThreadMessage[];
  updatedAt: string;
}

export interface JobSheetDraft {
  title: string;
  instructions: string;
  constraints?: string;
  acceptanceCriteria: string;
  budget?: string;
  recommendedRunner?: RecommendedRunner;
  runnerRationale?: string;
  assignedRegisterIds: string[];
  attachedTiles: AttachedSdkTile[];
  urgency: UrgencyMode;
  routeOverride: RouteOption | null;
  agentOverride: AgentOption | null;
  modelOverride: ModelOption | null;
  bundleRetrofitTicketId: string | null;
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
  readRepos?: string[];
  driveFolder: string;
  retrofitStatus: RetrofitStatus;
  repoLockMode: RepoLockMode;
  zdrRequired: boolean;
  monthlyBudgetCapUsd: number;
  spentUsd: number;
  summaryMd: string;
  library: LibraryDoc[];
  memory: ProjectMemoryVault;
  pendingPromotions: MemoryPromotion[];
  retrofitBacklog: RetrofitTicket[];
  register: RegisterItem[];
  activeJobSheet: JobSheetDraft;
}

export interface JobRecord {
  id: string;
  projectId: string;
  title: string;
  objective: string;
  assignedRegisterCodes: string[];
  complexityTier: TaskComplexity;
  route: RouteOption;
  agentLabel: string;
  modelLabel: string;
  zdrEnforced: boolean;
  status: 'PENDING_SYNC' | 'QUEUED' | 'RUNNING' | 'COMPLETED';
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
  jobId?: string;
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
  discussions: DiscussionThread[];
  jobs: JobRecord[];
  artifacts: ArtifactItem[];
  mudra: MudraState;
  lastFlightCacheAt: string | null;
}
