export type MemoryBlockType = 'VISION' | 'DECISIONS' | 'AGENTS_MD' | 'BRAND_RULES' | 'CHANGELOG';

export type WorkerRoute =
  | 'ULTRA_QUEUE'
  | 'FLASH_LITE'
  | 'KIMI'
  | 'CLAUDE'
  | 'OPENROUTER_FREE'
  | 'GH_ACTIONS';

export type ArtifactKind = 'PR' | 'PDF' | 'DOCX' | 'XLSX' | 'ZIP' | 'URL';

export type RetrofitStatus = 'NATIVE' | 'PHASE_A_CONTROLLED' | 'PHASE_B_ANVAYA_COMPLETE';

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

export interface MemoryPromotion {
  id: string;
  targetBlock: MemoryBlockType;
  summary: string;
  proposedAddition: string;
  status: 'PENDING' | 'APPROVED' | 'DISMISSED';
  createdAt: string;
}

export interface ThreadState {
  id: string;
  projectId: string;
  title: string;
  status: 'ACTIVE' | 'ARCHIVED';
  transcript: string;
  attachedTiles: AttachedSdkTile[];
  selectedWorker: WorkerRoute;
  bundleRetrofitTicketId: string | null;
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
  monthlyBudgetCapUsd: number;
  memory: ProjectMemoryVault;
  retrofitBacklog: RetrofitTicket[];
}

export interface JobRecord {
  id: string;
  projectId: string;
  threadId: string;
  objective: string;
  worker: WorkerRoute;
  status: 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'NEEDS_APPROVAL';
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
