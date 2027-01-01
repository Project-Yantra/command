import { CommandWorkspaceState, SdkTile } from '../types/command';

export const APP_VERSION = 'v1.7.0';

export const GLOBAL_SDK_TILES: SdkTile[] = [
  {
    id: 'anvaya-auth',
    order: 1,
    name: 'Auth & BYOK Vault',
    module: 'Anvaya',
    shortLabel: 'Anvaya Auth',
    pinnedContract: 'anvaya.auth + anvaya.vault — Google/Microsoft OAuth, session scoping, client/KMS encrypted BYOK vault.',
    defaultPlaceholder: 'Optional constraint (leave blank for agent auto-placement)...',
  },
  {
    id: 'anvaya-sync',
    order: 2,
    name: 'Drive & OneDrive Sync',
    module: 'Anvaya',
    shortLabel: 'Anvaya Sync',
    pinnedContract: 'anvaya.storage — drive.file scoped folder binding, staleness checks, versioned artifact sync.',
    defaultPlaceholder: 'e.g., Bind to /Artifacts/anchor/; keep staleness check.',
  },
  {
    id: 'kosh-router',
    order: 3,
    name: 'Model Router & Cache',
    module: 'Kosh',
    shortLabel: 'Kosh Router',
    pinnedContract: 'kosh.router — Direct Google credits first, OpenRouter default fallback (:free / Kimi / Claude + ZDR) + cache.',
    defaultPlaceholder: 'e.g., Enforce OpenRouter ZDR on all B2B calls.',
  },
  {
    id: 'kosh-voice',
    order: 4,
    name: 'Voice & Indic Audio',
    module: 'Kosh',
    shortLabel: 'Kosh Voice',
    pinnedContract: 'kosh.audio — Rambler STT, Gnani Timbre v3.0 (2,048-char, 1 RPS), Sarvam Indic & Gemini Live.',
    defaultPlaceholder: 'e.g., Gnani only for Akriti narration; Web Speech for Rambler.',
  },
  {
    id: 'mudra-finops',
    order: 5,
    name: 'FinOps & Spend Guard',
    module: 'Mudra',
    shortLabel: 'Mudra Guard',
    pinnedContract: 'mudra.guard — Token metering, 3-axis Task Profiler, >$1.00 pre-flight gate, split Ops/Runtime keys.',
    defaultPlaceholder: 'e.g., Ops key $5 cap; log 95% cached savings.',
  },
  {
    id: 'setu-bridge',
    order: 6,
    name: 'Repo & Retrofit Bridge',
    module: 'Setu',
    shortLabel: 'Setu Retrofit',
    pinnedContract: 'setu.bridge — Auto-repo scaffold, read-only Retrofit Audit, AGENTS.md sync, agent/* PR flow.',
    defaultPlaceholder: 'e.g., Queue Anvaya swap for next planned feature branch.',
  },
  {
    id: 'yantra-memory',
    order: 7,
    name: 'Living Memory Graph',
    module: 'Yantra Core',
    shortLabel: 'Memory Graph',
    pinnedContract: 'yantra.memory — Global -> Project (<4k) -> Task isolated reader, contradiction check, 1-tap promote.',
    defaultPlaceholder: 'e.g., Auto-append CHANGELOG; block silent overwrites.',
  },
  {
    id: 'yantra-ui',
    order: 8,
    name: 'Sutra UI & ZIP Kit',
    module: 'Yantra UI',
    shortLabel: 'Sutra UI',
    pinnedContract: 'yantra.ui — Five-pigment Dhyan mineral tokens, Pixel 10 Fold C2 shell, versioned ZIP builder.',
    defaultPlaceholder: 'e.g., Shweta Robe #FAF8F3 cards on Vibhuti Ash #EFECE4.',
  },
  {
    id: 'yantra-pdf',
    order: 9,
    name: 'Yantra PDF & Style Packs',
    module: 'Yantra PDF',
    shortLabel: 'Yantra PDF',
    pinnedContract: 'yantra.pdf — Deterministic Typst PDF + locked DOCX/XLSX/PPTX compilers + zero-token drift linter.',
    defaultPlaceholder: 'e.g., Profile: sutra_dhyan_v1.0; export PDF + DOCX.',
  },
];

function emptyJobSheet(title = 'New Task Assignment') {
  return {
    title,
    instructions: '',
    acceptanceCriteria: '',
    assignedRegisterIds: [] as string[],
    attachedTiles: [] as { tileId: string; commentOverride: string }[],
    urgency: 'ASYNC_ZERO_COST' as const,
    routeOverride: null,
    agentOverride: null,
    modelOverride: null,
    bundleRetrofitTicketId: null,
  };
}

export const INITIAL_WORKSPACE_STATE: CommandWorkspaceState = {
  lastFlightCacheAt: 'Just now',
  mudra: {
    monthlyUltraCreditUsd: 40.0,
    opsCapUsd: 5.0,
    opsSpentUsd: 0.0,
    runtimeRingFenceUsd: 35.0,
    runtimeSpentUsd: 0.0,
    tokensSavedTotal: 0,
  },
  projects: [],
  briefs: [],
  discussions: [],
  jobs: [],
  artifacts: [],
};
