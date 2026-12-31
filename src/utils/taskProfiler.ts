import {
  AgentOption,
  ModelOption,
  Project,
  RouteOption,
  TaskComplexity,
  ThreadState,
} from '../types/command';
import { GLOBAL_SDK_TILES } from '../data/seedData';

export const ROUTE_META: Record<RouteOption, { label: string; badge: string; turnaround: string }> = {
  GH_ACTIONS: {
    label: 'GitHub Actions (7 GB RAM, $0)',
    badge: 'TIER-0 FREE',
    turnaround: '~30s',
  },
  ULTRA_QUEUE: {
    label: 'Antigravity Drive Queue ($0 API)',
    badge: 'ULTRA 5X SUB',
    turnaround: 'Async / Run Now',
  },
  GOOGLE_DIRECT: {
    label: 'Direct Google AI Studio ($40 Credit)',
    badge: 'OPS KEY',
    turnaround: 'Instant (<2s)',
  },
  OPENROUTER_FALLBACK: {
    label: 'OpenRouter Default Fallback',
    badge: 'OPENROUTER',
    turnaround: 'Instant (<4s)',
  },
};

export const AGENT_META: Record<AgentOption, { label: string; role: string }> = {
  YANTRA_PDF_COMPILER: {
    label: 'Yantra PDF & Style Compiler',
    role: 'Deterministic Typst / python-docx / CI',
  },
  AGY_CODING: {
    label: 'Antigravity Coding Agent',
    role: 'Multi-file Linux sandbox + GitHub PR',
  },
  AGY_PRODUCTION: {
    label: 'Antigravity Production Agent',
    role: 'Drive / Docs / Sheets / Intranet ops',
  },
  DIRECT_KOSH_LLM: {
    label: 'Direct Kosh LLM Dispatch',
    role: 'Single-pass API / OpenRouter execution',
  },
};

export const MODEL_META: Record<
  ModelOption,
  { label: string; rateNote: string; estCostUsd: number; tokensSaved: number; isOpenRouterFree?: boolean }
> = {
  NO_LLM: {
    label: 'No LLM (Deterministic Compiler)',
    rateNote: '$0.00 / zero layout tokens',
    estCostUsd: 0.0,
    tokensSaved: 38000,
  },
  AGY_ULTRA_SUB: {
    label: 'Antigravity Ultra 5x Sub ($0 API)',
    rateNote: 'Included in Ultra subscription',
    estCostUsd: 0.0,
    tokensSaved: 52000,
  },
  GEMINI_FLASH_LITE: {
    label: 'Gemini 3.5 Flash-Lite (Direct)',
    rateNote: '$0.30 / $2.50 per 1M ($0.03 cached)',
    estCostUsd: 0.01,
    tokensSaved: 18000,
  },
  GEMMA_4_31B: {
    label: 'Gemma 4 31B (Open-Weight)',
    rateNote: 'Low-cost open-weight triage',
    estCostUsd: 0.02,
    tokensSaved: 15000,
  },
  OPENROUTER_FREE: {
    label: 'OpenRouter :free Pool (1k req/day)',
    rateNote: '$0.00 recurring (non-ZDR only)',
    estCostUsd: 0.0,
    tokensSaved: 22000,
    isOpenRouterFree: true,
  },
  KIMI_K25_OR: {
    label: 'Kimi K2.5 (via OpenRouter)',
    rateNote: '$0.50 / $2.50 per 1M • strong coding',
    estCostUsd: 0.35,
    tokensSaved: 10000,
  },
  CLAUDE_SONNET_OR: {
    label: 'Claude Sonnet / Opus (via OpenRouter)',
    rateNote: 'Frontier escalation • >$1.00 gate',
    estCostUsd: 1.45,
    tokensSaved: 0,
  },
};

export interface TaskProfileResult {
  complexity: TaskComplexity;
  complexityLabel: string;
  recommendedRoute: RouteOption;
  recommendedAgent: AgentOption;
  recommendedModel: ModelOption;
  activeRoute: RouteOption;
  activeAgent: AgentOption;
  activeModel: ModelOption;
  isOverridden: boolean;
  rationale: string;
  estimatedCostUsd: number;
  tokensSaved: number;
  savingsVsFrontierUsd: number;
  requiresCostGate: boolean;
  zdrEnforced: boolean;
  objective: string;
  targetScope: string;
  bundledRetrofitLabel: string | null;
  runPacketMd: string;
}

export function profileTask(project: Project, thread: ThreadState): TaskProfileResult {
  const raw = thread.transcript.trim();
  const lower = raw.toLowerCase();
  const hasYantraPdf = thread.attachedTiles.some((t) => t.tileId === 'yantra-pdf');
  const hasSetuOrAnvaya = thread.attachedTiles.some(
    (t) => t.tileId === 'setu-bridge' || t.tileId === 'anvaya-sync' || t.tileId === 'anvaya-auth'
  );
  const bundledCount = thread.bundledBacklogIds.length + (thread.bundleRetrofitTicketId ? 1 : 0);

  const isDeterministicDoc =
    thread.kind === 'DOCS' &&
    (hasYantraPdf || /\b(pdf|monograph|compile|lint|docx|xlsx|pptx)\b/.test(lower)) &&
    !/\b(refactor|guard|adapter|bug|fix)\b/.test(lower);

  const isSmallFocused =
    !isDeterministicDoc &&
    bundledCount === 0 &&
    !hasSetuOrAnvaya &&
    (/\b(typo|rename|color|colour|summary|tweak|copy|label|format|draft)\b/.test(lower) ||
      (raw.length > 0 && raw.length < 75));

  const isFrontierComplex = /\b(stubborn|deep architecture|security audit|executive brief|complex)\b/.test(
    lower
  );

  let complexity: TaskComplexity = 'T2';
  let complexityLabel = 'T2 • Standard Build';
  let recommendedRoute: RouteOption = 'ULTRA_QUEUE';
  let recommendedAgent: AgentOption = thread.kind === 'DOCS' ? 'AGY_PRODUCTION' : 'AGY_CODING';
  let recommendedModel: ModelOption = 'AGY_ULTRA_SUB';
  let rationale =
    'Multi-step build profiled for Antigravity Ultra Queue ($0 API) to protect API credits while keeping heavy work async.';

  if (isDeterministicDoc) {
    complexity = 'T0';
    complexityLabel = 'T0 • Deterministic';
    recommendedRoute = 'GH_ACTIONS';
    recommendedAgent = 'YANTRA_PDF_COMPILER';
    recommendedModel = 'NO_LLM';
    rationale =
      'Deterministic Yantra PDF / House-Style compile via 7 GB RAM GitHub Actions — zero LLM layout tokens and zero OOM risk.';
  } else if (isSmallFocused) {
    complexity = 'T1';
    complexityLabel = 'T1 • Focused / Fast';
    if (!project.zdrRequired && thread.urgency === 'ASYNC_ZERO_COST') {
      recommendedRoute = 'OPENROUTER_FALLBACK';
      recommendedAgent = 'DIRECT_KOSH_LLM';
      recommendedModel = 'OPENROUTER_FREE';
      rationale =
        'Small non-B2B task routed to OpenRouter :free pool ($0) — avoids queuing Antigravity for a lightweight change.';
    } else {
      recommendedRoute = 'GOOGLE_DIRECT';
      recommendedAgent = 'DIRECT_KOSH_LLM';
      recommendedModel = 'GEMINI_FLASH_LITE';
      rationale =
        'Gemini 3.5 Flash-Lite handles this focused task at ~$0.01 via direct Google credits — ~1/10th the cost of frontier models and faster than AGY.';
    }
  } else if (isFrontierComplex && thread.urgency === 'INSTANT') {
    complexity = 'T3';
    complexityLabel = 'T3 • Frontier';
    recommendedRoute = 'OPENROUTER_FALLBACK';
    recommendedAgent = 'DIRECT_KOSH_LLM';
    recommendedModel = 'CLAUDE_SONNET_OR';
    rationale =
      'High-complexity instant task escalated to Claude via OpenRouter fallback (gated by >$1.00 Mudra pre-flight check).';
  } else if (thread.urgency === 'INSTANT') {
    complexity = 'T2';
    complexityLabel = 'T2 • Instant Build';
    recommendedRoute = 'OPENROUTER_FALLBACK';
    recommendedAgent = 'DIRECT_KOSH_LLM';
    recommendedModel = 'KIMI_K25_OR';
    rationale =
      'Instant mode bypasses Drive queue: Kimi K2.5 via OpenRouter delivers strong coding-per-rupee at ~$0.35 instead of $1.45+ frontier rates.';
  }

  const activeRoute = thread.routeOverride ?? recommendedRoute;
  const activeAgent = thread.agentOverride ?? recommendedAgent;
  let activeModel = thread.modelOverride ?? recommendedModel;

  // Guardrail: never allow :free on ZDR-required B2B projects
  if (project.zdrRequired && activeModel === 'OPENROUTER_FREE') {
    activeModel = 'GEMINI_FLASH_LITE';
  }

  const isOverridden =
    thread.routeOverride !== null ||
    thread.agentOverride !== null ||
    thread.modelOverride !== null;

  const modelMeta = MODEL_META[activeModel];
  const estimatedCostUsd = modelMeta.estCostUsd;
  const savingsVsFrontierUsd = Math.max(0, Number((1.45 - estimatedCostUsd).toFixed(2)));
  const zdrEnforced = project.zdrRequired && activeRoute === 'OPENROUTER_FALLBACK';

  const objective =
    raw.length > 0
      ? raw.length > 150
        ? raw.slice(0, 147) + '...'
        : raw
      : 'Type or speak a requirement in the Rambler bar below...';

  const bundledTicket = project.retrofitBacklog.find(
    (t) => t.id === thread.bundleRetrofitTicketId && t.status === 'QUEUED'
  );
  const bundledBacklog = project.backlog.filter((b) =>
    thread.bundledBacklogIds.includes(b.id)
  );

  const sdkLines = thread.attachedTiles.map((att) => {
    const def = GLOBAL_SDK_TILES.find((t) => t.id === att.tileId);
    const note = att.commentOverride.trim() ? ` | Override: "${att.commentOverride.trim()}"` : '';
    return `- **[${def?.module ?? 'SDK'}: ${def?.name ?? att.tileId}]** — ${def?.pinnedContract ?? ''}${note}`;
  });

  const backlogLines = bundledBacklog.map((b) => `- **[${b.kind}]** ${b.title}`);

  const runPacketMd = [
    `# YANTRA COMMAND RUN PACKET (v1.4)`,
    ``,
    `- **Project:** ${project.name} (\`${project.githubRepo}\`)`,
    `- **Thread:** \`${thread.title}\` (${thread.kind})`,
    `- **Repo Sync Mode:** ${project.repoLockMode}`,
    `- **Task Profile:** ${complexityLabel} (${thread.urgency})`,
    `- **Route:** ${ROUTE_META[activeRoute].label}`,
    `- **Agent / Harness:** ${AGENT_META[activeAgent].label}`,
    `- **Model:** ${modelMeta.label}`,
    `- **Privacy / ZDR Policy:** ${zdrEnforced ? 'OpenRouter ZDR Enforced (provider.zdr: true)' : project.zdrRequired ? 'B2B Airlocked (Zero :free retention)' : 'Personal Sutra (:free eligible)'}`,
    `- **Estimated Mudra Cost:** $${estimatedCostUsd.toFixed(2)} (Saves ~$${savingsVsFrontierUsd.toFixed(2)} vs. Frontier)`,
    bundledTicket
      ? `- **Bundled Phase B Retrofit:** \`${bundledTicket.seam}\` (${bundledTicket.legacyFile})`
      : `- **Bundled Phase B Retrofit:** None`,
    ``,
    `## 1. Objective`,
    raw || '_No transcript provided yet._',
    ``,
    `## 2. Bundled Known Bugs & Features (${backlogLines.length})`,
    backlogLines.length > 0 ? backlogLines.join('\n') : '_None bundled._',
    ``,
    `## 3. Included Yantra OS SDK Contracts (${sdkLines.length})`,
    sdkLines.length > 0 ? sdkLines.join('\n') : '_No SDK tiles included._',
    ``,
    `## 4. Project Brain (<4k Living Memory)`,
    `### VISION`,
    project.memory.VISION,
    ``,
    `### DECISIONS`,
    project.memory.DECISIONS,
    ``,
    `### BRAND_RULES`,
    project.memory.BRAND_RULES,
    ``,
    `### AGENTS_MD`,
    project.memory.AGENTS_MD,
    ``,
    `---`,
    `_Generated by Yantra Command v1.4 • Branch: agent/${project.slug}-${thread.title.replace('#', '')}_`,
  ].join('\n');

  return {
    complexity,
    complexityLabel,
    recommendedRoute,
    recommendedAgent,
    recommendedModel,
    activeRoute,
    activeAgent,
    activeModel,
    isOverridden,
    rationale,
    estimatedCostUsd,
    tokensSaved: modelMeta.tokensSaved,
    savingsVsFrontierUsd,
    requiresCostGate: estimatedCostUsd > 1.0,
    zdrEnforced,
    objective,
    targetScope: `${project.githubRepo} -> agent/${project.slug}-${thread.title.replace('#', '')}`,
    bundledRetrofitLabel: bundledTicket
      ? `${bundledTicket.seam} (${bundledTicket.legacyFile})`
      : null,
    runPacketMd,
  };
}

export function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
