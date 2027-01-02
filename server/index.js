import express from 'express';
import compression from 'compression';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { Firestore, FieldValue } from '@google-cloud/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '..', 'dist');

const app = express();
const PORT = parseInt(process.env.PORT || '8080', 10);
const APP_VERSION = '3.7.0';
const DEFAULT_HARNESS = 'antigravity';
const ALLOWED_STATUSES = new Set(['queued', 'running', 'completed', 'failed']);

// GitHub Repo Bridge defaults (token supplied via Cloud Run Secret Manager / env var)
const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_DEFAULT_OWNER = process.env.GITHUB_DEFAULT_OWNER || 'Project-Yantra';
const GITHUB_DEFAULT_REPO = process.env.GITHUB_DEFAULT_REPO || 'command';
const GITHUB_DEFAULT_BRANCH = process.env.GITHUB_DEFAULT_BRANCH || 'main';

// Initialize Firestore using Cloud Run's attached service account (ADC).
// Connects automatically to the (default) database in asia-south1.
const db = new Firestore();
const WORKSPACES_COL = 'yantra_command_workspaces';
const QUEUE_COL = 'yantra_command_queue';

// Stage 3B: Cloud Run Jobs Python Worker config
const GCP_PROJECT_ID = (process.env.GCP_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || '').trim();
const CLOUD_RUN_REGION = (process.env.CLOUD_RUN_REGION || 'asia-south1').trim();
const WORKER_JOB_NAME = (process.env.WORKER_JOB_NAME || 'yantra-python-worker').trim();
const WORKER_JOBS_COL = 'yantra_command_worker_jobs';

// Stage 3C: Warm Memory Vector Search config
const WARM_MEMORY_COL = 'yantra_command_warm_memory';
const CONTROLS_COL = 'yantra_command_controls';
const AUDIT_COL = 'yantra_command_audit_log';
const TICKETS_COL = 'yantra_command_factory_tickets';
const HERMES_RUNS_COL = 'yantra_command_hermes_runs';
const DEPLOYS_COL = 'yantra_command_deploys';
const AGENTS_COL = 'yantra_command_agents';
const PROFILES_COL = 'yantra_command_profiles';
const DRIVE_TOKENS_COL = 'yantra_command_drive_tokens';
const DRIVE_WORKSPACE_ROOT_ID = (process.env.YANTRA_DRIVE_WORKSPACE_ID || '1wih2A0SHkinnIU5ixDmuJDWqxwPSuS4Z').trim();
const DRIVE_WORKING_ROOT_ID = (process.env.YANTRA_DRIVE_WORKING_ID || '11S29zpyKLwDLIx4F2YUjCv4ts6iEzGNM').trim();
const GOOGLE_OAUTH_CLIENT_ID = (process.env.GOOGLE_OAUTH_CLIENT_ID || '').trim();
const GOOGLE_OAUTH_CLIENT_SECRET = (process.env.GOOGLE_OAUTH_CLIENT_SECRET || '').trim();
const GOOGLE_DRIVE_REFRESH_TOKEN = (process.env.GOOGLE_DRIVE_REFRESH_TOKEN || '').trim();
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive';
const HERMES_JOB_NAME = (process.env.HERMES_JOB_NAME || 'yantra-hermes-runner').trim();
const CLAUDE_RUNNER_JOB_NAME = (process.env.CLAUDE_RUNNER_JOB_NAME || 'yantra-claude-runner').trim();
const GOOSE_RUNNER_JOB_NAME = (process.env.GOOSE_RUNNER_JOB_NAME || 'yantra-goose-runner').trim();
const YANTRA_MCP_TOKEN = (process.env.YANTRA_MCP_TOKEN || '').trim();
const WARM_MEMORY_DIM = 768;
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const GEMINI_MODEL = (process.env.GEMINI_MODEL || 'gemini-3.8-flash').trim();
const OPENROUTER_API_KEY = (process.env.OPENROUTER_API_KEY || '').trim();



// Security headers (configured to allow PWA manifest, service workers, and inline styles)
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);
app.use(compression());
app.use(express.json({ limit: '5mb' }));

// Prevent browsers or PWA service workers from caching API responses or stale IAP auth states
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  next();
});

/**
 * Extracts the authenticated user from Google Cloud IAP headers.
 * Direct IAP injects: x-goog-authenticated-user-email: accounts.google.com:user@gmail.com
 */
function getIapUser(req) {
  const rawEmail = req.header('x-goog-authenticated-user-email') || '';
  const rawId = req.header('x-goog-authenticated-user-id') || '';

  if (rawEmail) {
    const email = rawEmail.replace(/^accounts\.google\.com:/i, '').trim().toLowerCase();
    return {
      authenticated: true,
      provider: 'google-iap',
      email,
      userId: rawId.replace(/^accounts\.google\.com:/i, '').trim(),
    };
  }

  // Fallback for local testing outside Cloud Run
  return {
    authenticated: false,
    provider: 'local-dev',
    email: 'local@yantra.dev',
    userId: 'local-dev',
  };
}

function getWorkspaceDocId(email) {
  return email.replace(/[^a-z0-9._-]/gi, '_');
}

function makeProfileId(email) {
  const hash = crypto.createHash('sha256').update(String(email || '').trim().toLowerCase()).digest('hex').slice(0, 10);
  return `prof_${hash}`;
}

async function resolveUserProfile(email) {
  const normalized = String(email || '').trim().toLowerCase();
  const profileId = makeProfileId(normalized);
  const ref = db.collection(PROFILES_COL).doc(profileId);
  const snap = await ref.get();
  if (snap.exists) {
    return snap.data();
  }
  const defaultName = normalized.includes('@') ? normalized.split('@')[0] : normalized || 'operator';
  const now = new Date().toISOString();
  const profile = {
    profileId,
    loginEmail: normalized,
    displayName: defaultName,
    contactEmail: normalized,
    gitAuthorName: defaultName,
    gitAuthorEmail: normalized,
    defaultProject: 'sutra-intranet',
    defaultBucket: 'ultra',
    linkedEmails: normalized ? [normalized] : [],
    createdAt: now,
    updatedAt: now,
  };
  await ref.set(profile);
  return profile;
}

async function resolveProfileEmailById(profileId) {
  if (!profileId) return '';
  const snap = await db.collection(PROFILES_COL).doc(String(profileId).trim()).get();
  if (!snap.exists) return '';
  const data = snap.data() || {};
  return String(data.loginEmail || '').trim().toLowerCase();
}

function sanitizeHarness(rawHarness) {
  if (!rawHarness || typeof rawHarness !== 'string') {
    return DEFAULT_HARNESS;
  }
  const cleaned = rawHarness.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  return cleaned || DEFAULT_HARNESS;
}

function getGitHubToken() {
  return (process.env.GITHUB_TOKEN || '').trim();
}

function sanitizeRepoSlug(value, fallback) {
  const raw = (value || fallback || '').trim();
  if (!/^[a-zA-Z0-9._-]+$/.test(raw)) {
    throw new Error(`Invalid repository identifier: ${raw}`);
  }
  return raw;
}

function sanitizeRepoPath(filePath) {
  const cleaned = String(filePath || '').trim().replace(/^\/+/, '');
  if (!cleaned || cleaned.includes('..') || cleaned.includes('\\')) {
    throw new Error('Invalid repository file path');
  }
  return cleaned;
}

async function githubRequest(apiPath, options = {}) {
  const token = getGitHubToken();
  if (!token) {
    const err = new Error('GITHUB_TOKEN is not configured on Cloud Run');
    err.statusCode = 503;
    throw err;
  }

  const res = await fetch(`${GITHUB_API_BASE}${apiPath}`, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': `yantra-command/${APP_VERSION}`,
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }

  if (!res.ok) {
    const err = new Error(data?.message || `GitHub API error (${res.status})`);
    err.statusCode = res.status;
    err.detail = data;
    throw err;
  }

  return data;
}


async function getGcpAccessToken() {
  const res = await fetch(
    'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
    { headers: { 'Metadata-Flavor': 'Google' } }
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch GCP metadata token (${res.status})`);
  }
  const data = await res.json();
  return data.access_token;
}

async function resolveGcpProjectId() {
  if (GCP_PROJECT_ID) return GCP_PROJECT_ID;
  try {
    const res = await fetch(
      'http://metadata.google.internal/computeMetadata/v1/project/project-id',
      { headers: { 'Metadata-Flavor': 'Google' } }
    );
    if (res.ok) {
      return (await res.text()).trim();
    }
  } catch {
    // local dev fallback
  }
  return '';
}

async function triggerCloudRunJob(jobId) {
  const projectId = await resolveGcpProjectId();
  if (!projectId) {
    const err = new Error('GCP_PROJECT_ID could not be resolved');
    err.statusCode = 503;
    throw err;
  }

  const token = await getGcpAccessToken();
  const url = `https://run.googleapis.com/v2/projects/${encodeURIComponent(projectId)}/locations/${encodeURIComponent(CLOUD_RUN_REGION)}/jobs/${encodeURIComponent(WORKER_JOB_NAME)}:run`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      overrides: {
        containerOverrides: [
          {
            env: [{ name: 'YANTRA_JOB_ID', value: jobId }],
          },
        ],
      },
    }),
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }

  if (!res.ok) {
    const err = new Error(data?.error?.message || `Cloud Run Jobs API error (${res.status})`);
    err.statusCode = res.status;
    throw err;
  }

  return {
    executionName: data?.metadata?.name || data?.name || null,
    projectId,
  };
}


// ============================================================
// Stage 3C: Embedding & Chunking Helpers (768-dim)
// ============================================================

function chunkText(text, maxChars = 1200, overlap = 150) {
  const clean = String(text || '').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];
  const chunks = [];
  let start = 0;
  while (start < clean.length) {
    const end = Math.min(clean.length, start + maxChars);
    chunks.push(clean.slice(start, end));
    if (end >= clean.length) break;
    start = Math.max(0, end - overlap);
  }
  return chunks;
}

function computeLocalEmbedding(text, dim = WARM_MEMORY_DIM) {
  const vec = new Float64Array(dim);
  const tokens = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  for (let i = 0; i < tokens.length; i++) {
    const gram = tokens[i];
    let h1 = 2166136261;
    for (let c = 0; c < gram.length; c++) {
      h1 ^= gram.charCodeAt(c);
      h1 = Math.imul(h1, 16777619);
    }
    const idx = Math.abs(h1) % dim;
    vec[idx] += 1.0;

    if (i + 1 < tokens.length) {
      const bi = gram + '_' + tokens[i + 1];
      let h2 = 2166136261;
      for (let c = 0; c < bi.length; c++) {
        h2 ^= bi.charCodeAt(c);
        h2 = Math.imul(h2, 16777619);
      }
      vec[Math.abs(h2) % dim] += 0.5;
    }
  }

  let norm = 0;
  for (let i = 0; i < dim; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;
  return Array.from(vec, (v) => Number((v / norm).toFixed(6)));
}

async function generateEmbedding(text) {
  if (GEMINI_API_KEY) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'models/text-embedding-004',
          content: { parts: [{ text: String(text || '').slice(0, 8000) }] },
          outputDimensionality: WARM_MEMORY_DIM,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const values = data?.embedding?.values;
        if (Array.isArray(values) && values.length === WARM_MEMORY_DIM) {
          return { vector: values, mode: 'gemini' };
        }
      }
    } catch (err) {
      console.warn('[WarmMemory] Gemini embedding fallback to local-hash:', err.message);
    }
  }
  return { vector: computeLocalEmbedding(text, WARM_MEMORY_DIM), mode: 'local-hash' };
}

function cosineDistance(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return 1;
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  if (!denom) return 1;
  return Number((1 - dot / denom).toFixed(6));
}

// ============================================================
// API Routes
// ============================================================

app.get('/api/health', async (req, res) => {
  const user = getIapUser(req);
  res.json({
    status: 'ok',
    service: 'yantra-command',
    version: APP_VERSION,
    region: process.env.CLOUD_RUN_REGION || 'asia-south1',
    user: user.email,
    authProvider: user.provider,
    githubBridgeConfigured: Boolean(getGitHubToken()),
    pythonWorkerJob: WORKER_JOB_NAME,
    warmMemoryCollection: WARM_MEMORY_COL,
    geminiEmbeddingConfigured: Boolean(GEMINI_API_KEY),
    chatOrchestratorConfigured: Boolean(GEMINI_API_KEY),
    chatModel: GEMINI_MODEL,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/me', (req, res) => {
  res.json(getIapUser(req));
});

/**
 * GET /api/workspace
 * Loads the persisted workspace snapshot from Firestore for the IAP user.
 */
app.get('/api/workspace', async (req, res) => {
  try {
    const user = getIapUser(req);
    const docRef = db.collection(WORKSPACES_COL).doc(getWorkspaceDocId(user.email));
    const snap = await docRef.get();

    if (!snap.exists) {
      return res.json({
        exists: false,
        state: null,
        revision: 0,
        updatedAt: null,
        owner: user.email,
      });
    }

    const data = snap.data();
    return res.json({
      exists: true,
      state: data.state ?? null,
      revision: data.revision ?? 1,
      updatedAt: data.updatedAt ?? null,
      device: data.device ?? null,
      owner: user.email,
    });
  } catch (err) {
    console.error('[GET /api/workspace] Firestore error:', err);
    return res.status(500).json({
      error: 'Failed to load workspace from Firestore',
      detail: err.message,
    });
  }
});

/**
 * PUT /api/workspace
 * Persists workspace state and flushes Flight Mode offline edits to Firestore.
 */
app.put('/api/workspace', async (req, res) => {
  try {
    const user = getIapUser(req);
    const { state, device, clientUpdatedAt } = req.body || {};

    if (state === undefined || state === null) {
      return res.status(400).json({ error: 'Missing workspace state payload' });
    }

    const docRef = db.collection(WORKSPACES_COL).doc(getWorkspaceDocId(user.email));
    const syncedAt = new Date().toISOString();

    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      const nextRevision = snap.exists ? (snap.data().revision || 0) + 1 : 1;

      tx.set(
        docRef,
        {
          owner: user.email,
          state,
          revision: nextRevision,
          device: device || 'web-pwa',
          clientUpdatedAt: clientUpdatedAt || syncedAt,
          updatedAt: syncedAt,
          serverTimestamp: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

      return nextRevision;
    });

    return res.json({
      ok: true,
      revision: result,
      syncedAt,
      owner: user.email,
    });
  } catch (err) {
    console.error('[PUT /api/workspace] Firestore error:', err);
    return res.status(500).json({
      error: 'Failed to save workspace to Firestore',
      detail: err.message,
    });
  }
});

/**
 * POST /api/queue/export
 * Records a compiled Run Packet (.md) in Firestore with an optional harness
 * target ('antigravity' | 'claude-code' | 'webhook' | custom) for runner pickup.
 */
app.post('/api/queue/export', async (req, res) => {
  try {
    const user = getIapUser(req);
    const {
      project = 'general',
      title = 'Run Packet',
      markdown = '',
      metadata = {},
      harness,
    } = req.body || {};

    if (!markdown || typeof markdown !== 'string') {
      return res.status(400).json({ error: 'Missing markdown content for Run Packet' });
    }

    const safeProject = String(project).replace(/[^a-zA-Z0-9_-]/g, '_');
    const resolvedHarness = sanitizeHarness(harness);
    const createdAt = new Date().toISOString();
    const packetId = `pkt_${Date.now()}`;
    const targetDrivePath = `/Yantra_Command/Queue/${safeProject}/${packetId}.md`;

    await db.collection(QUEUE_COL).doc(packetId).set({
      packetId,
      owner: user.email,
      project: safeProject,
      title,
      markdown,
      metadata,
      harness: resolvedHarness,
      targetDrivePath,
      status: 'queued',
      createdAt,
      updatedAt: createdAt,
      serverTimestamp: FieldValue.serverTimestamp(),
    });

    return res.status(201).json({
      ok: true,
      packetId,
      targetDrivePath,
      harness: resolvedHarness,
      status: 'queued',
      createdAt,
    });
  } catch (err) {
    console.error('[POST /api/queue/export] Firestore error:', err);
    return res.status(500).json({
      error: 'Failed to record Run Packet in Firestore queue',
      detail: err.message,
    });
  }
});

/**
 * GET /api/queue
 * Lists the latest 25 Run Packets for the authenticated owner.
 * Supports optional ?harness=<name> and ?status=<status> filtering without requiring extra Firestore indexes.
 */
app.get('/api/queue', async (req, res) => {
  try {
    const user = getIapUser(req);
    const filterHarness = req.query.harness ? sanitizeHarness(String(req.query.harness)) : null;
    const filterStatus = req.query.status ? String(req.query.status).trim().toLowerCase() : null;

    const snapshot = await db
      .collection(QUEUE_COL)
      .where('owner', '==', user.email)
      .orderBy('createdAt', 'desc')
      .limit(50)
      .get();

    let packets = snapshot.docs.map((doc) => {
      const d = doc.data();
      return {
        packetId: d.packetId,
        project: d.project,
        title: d.title,
        harness: d.harness || DEFAULT_HARNESS,
        targetDrivePath: d.targetDrivePath,
        status: d.status,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt || d.createdAt,
      };
    });

    if (filterHarness) {
      packets = packets.filter((p) => p.harness === filterHarness);
    }
    if (filterStatus) {
      packets = packets.filter((p) => p.status === filterStatus);
    }

    return res.json({ ok: true, packets: packets.slice(0, 25) });
  } catch (err) {
    console.error('[GET /api/queue] Firestore error:', err);
    return res.status(500).json({
      error: 'Failed to list queue packets',
      detail: err.message,
    });
  }
});

/**
 * GET /api/queue/:packetId
 * Fetches a full Run Packet (including markdown and metadata) for any runner/harness.
 */
app.get('/api/queue/:packetId', async (req, res) => {
  try {
    const user = getIapUser(req);
    const { packetId } = req.params;
    const snap = await db.collection(QUEUE_COL).doc(packetId).get();

    if (!snap.exists) {
      return res.status(404).json({ error: 'Run Packet not found' });
    }

    const d = snap.data();
    if (d.owner !== user.email) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    return res.json({
      ok: true,
      packet: {
        packetId: d.packetId,
        project: d.project,
        title: d.title,
        harness: d.harness || DEFAULT_HARNESS,
        markdown: d.markdown,
        metadata: d.metadata || {},
        targetDrivePath: d.targetDrivePath,
        status: d.status,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt || d.createdAt,
      },
    });
  } catch (err) {
    console.error('[GET /api/queue/:packetId] Firestore error:', err);
    return res.status(500).json({
      error: 'Failed to fetch Run Packet',
      detail: err.message,
    });
  }
});

/**
 * PATCH /api/queue/:packetId
 * Allows any runner/harness to update packet status ('queued' | 'running' | 'completed' | 'failed').
 */
app.patch('/api/queue/:packetId', async (req, res) => {
  try {
    const user = getIapUser(req);
    const { packetId } = req.params;
    const { status, harness } = req.body || {};

    if (status && !ALLOWED_STATUSES.has(status)) {
      return res.status(400).json({ error: 'Invalid packet status' });
    }

    const docRef = db.collection(QUEUE_COL).doc(packetId);
    const snap = await docRef.get();

    if (!snap.exists) {
      return res.status(404).json({ error: 'Run Packet not found' });
    }

    if (snap.data().owner !== user.email) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const updatedAt = new Date().toISOString();
    const updates = {
      updatedAt,
      serverTimestamp: FieldValue.serverTimestamp(),
    };
    if (status) updates.status = status;
    if (harness) updates.harness = sanitizeHarness(harness);

    await docRef.update(updates);

    return res.json({
      ok: true,
      packetId,
      status: updates.status || snap.data().status,
      harness: updates.harness || snap.data().harness || DEFAULT_HARNESS,
      updatedAt,
    });
  } catch (err) {
    console.error('[PATCH /api/queue/:packetId] Firestore error:', err);
    return res.status(500).json({
      error: 'Failed to update Run Packet',
      detail: err.message,
    });
  }
});

// ============================================================
// Stage 3A: GitHub Repo Bridge (Zero-CLI Read/Write via Fine-Grained PAT)
// ============================================================

/**
 * GET /api/repo/status
 * Checks whether GITHUB_TOKEN is mounted on Cloud Run and returns default repo coordinates.
 */
app.get('/api/repo/status', (req, res) => {
  res.json({
    ok: true,
    configured: Boolean(getGitHubToken()),
    defaultOwner: GITHUB_DEFAULT_OWNER,
    defaultRepo: GITHUB_DEFAULT_REPO,
    defaultBranch: GITHUB_DEFAULT_BRANCH,
  });
});


/**
 * GET /api/github/repos
 * Lists repositories accessible to the configured GitHub PAT across user & orgs.
 */
app.get('/api/github/repos', async (req, res) => {
  try {
    const token = getGitHubToken();
    if (!token) {
      return res.json({ ok: true, configured: false, count: 0, repos: [] });
    }
    const ghRes = await fetch(
      'https://api.github.com/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member',
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'yantra-command',
        },
      }
    );
    if (!ghRes.ok) {
      const errText = await ghRes.text();
      return res.status(ghRes.status).json({
        error: 'Failed to list GitHub repos',
        detail: errText.slice(0, 300),
      });
    }
    const raw = await ghRes.json();
    const repos = (Array.isArray(raw) ? raw : []).map((r) => ({
      fullName: r.full_name,
      owner: r.owner?.login || '',
      name: r.name || '',
      private: Boolean(r.private),
      defaultBranch: r.default_branch || 'main',
      description: r.description || '',
    }));
    return res.json({ ok: true, configured: true, count: repos.length, repos });
  } catch (err) {
    console.error('[GET /api/github/repos] Error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch GitHub repos', detail: err.message });
  }
});

/**
 * POST /api/github/retrofit-scan
 * Reads top-level tree, README.md, and package.json of a repo and indexes a concise
 * summary into Firestore Warm Memory for the project.
 */
app.post('/api/github/retrofit-scan', async (req, res) => {
  try {
    const user = getIapUser(req);
    const token = getGitHubToken();
    const { fullName = '', projectSlug = 'general', projectName = '' } = req.body || {};

    if (!fullName || !String(fullName).includes('/')) {
      return res.status(400).json({ error: 'Expected fullName in owner/repo format' });
    }
    if (!token) {
      return res.status(400).json({ error: 'GITHUB_TOKEN is not configured on Cloud Run' });
    }

    const [owner, repo] = String(fullName).trim().split('/');
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'yantra-command',
    };

    const fetchOptionalFile = async (path) => {
      try {
        const r = await fetch(
          `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${path}`,
          { headers }
        );
        if (!r.ok) return null;
        const j = await r.json();
        if (j && j.content) {
          return Buffer.from(j.content, 'base64').toString('utf-8');
        }
      } catch {
        // ignore missing optional file
      }
      return null;
    };

    let topFiles = [];
    try {
      const treeRes = await fetch(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents`,
        { headers }
      );
      if (treeRes.ok) {
        const entries = await treeRes.json();
        if (Array.isArray(entries)) {
          topFiles = entries.map((e) => `${e.type === 'dir' ? '[dir]' : '[file]'} ${e.name}`);
        }
      }
    } catch {
      // ignore
    }

    const readme = (await fetchOptionalFile('README.md')) || '';
    const pkg = (await fetchOptionalFile('package.json')) || '';

    const summaryParts = [
      `Repository: ${owner}/${repo}`,
      `Top-level structure (${topFiles.length} entries):\n${topFiles.slice(0, 40).join(', ')}`,
    ];
    if (pkg) {
      summaryParts.push(`package.json (excerpt):\n${pkg.slice(0, 1200)}`);
    }
    if (readme) {
      summaryParts.push(`README.md (excerpt):\n${readme.slice(0, 2000)}`);
    }

    const summaryText = summaryParts.join('\n\n');
    const memRes = await saveWarmMemoryFromChat(
      user.email,
      projectSlug || repo,
      `${projectName || repo} — GitHub Retrofit Scan (${owner}/${repo})`,
      summaryText,
      ['retrofit', 'github-scan', repo]
    );

    return res.json({
      ok: true,
      fullName: `${owner}/${repo}`,
      topLevelCount: topFiles.length,
      hasReadme: Boolean(readme),
      hasPackageJson: Boolean(pkg),
      chunksIndexed: memRes.chunksIndexed,
    });
  } catch (err) {
    console.error('[POST /api/github/retrofit-scan] Error:', err.message);
    return res.status(500).json({ error: 'Retrofit scan failed', detail: err.message });
  }
});

/**
 * GET /api/repo/tree?owner=Project-Yantra&repo=command&branch=main
 * Returns the full recursive file tree of a repository.
 */
app.get('/api/repo/tree', async (req, res) => {
  try {
    const owner = sanitizeRepoSlug(req.query.owner, GITHUB_DEFAULT_OWNER);
    const repo = sanitizeRepoSlug(req.query.repo, GITHUB_DEFAULT_REPO);
    const branch = sanitizeRepoSlug(req.query.branch, GITHUB_DEFAULT_BRANCH);

    const data = await githubRequest(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`
    );

    const files = (data.tree || [])
      .filter((item) => item.type === 'blob')
      .map((item) => ({
        path: item.path,
        sha: item.sha,
        size: item.size ?? 0,
      }));

    return res.json({
      ok: true,
      owner,
      repo,
      branch,
      truncated: Boolean(data.truncated),
      count: files.length,
      files,
    });
  } catch (err) {
    console.error('[GET /api/repo/tree] GitHub error:', err.message);
    return res.status(err.statusCode || 500).json({
      error: 'Failed to fetch repository tree',
      detail: err.message,
    });
  }
});

/**
 * GET /api/repo/file?owner=Project-Yantra&repo=command&branch=main&path=src/App.tsx
 * Fetches decoded UTF-8 file contents and current blob SHA.
 */
app.get('/api/repo/file', async (req, res) => {
  try {
    const owner = sanitizeRepoSlug(req.query.owner, GITHUB_DEFAULT_OWNER);
    const repo = sanitizeRepoSlug(req.query.repo, GITHUB_DEFAULT_REPO);
    const branch = sanitizeRepoSlug(req.query.branch, GITHUB_DEFAULT_BRANCH);
    const filePath = sanitizeRepoPath(req.query.path);

    const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');
    const data = await githubRequest(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`
    );

    if (Array.isArray(data) || data.type !== 'file') {
      return res.status(400).json({ error: 'Requested path is not a file' });
    }

    const content = data.content
      ? Buffer.from(data.content.replace(/\n/g, ''), 'base64').toString('utf8')
      : '';

    return res.json({
      ok: true,
      owner,
      repo,
      branch,
      path: data.path,
      sha: data.sha,
      size: data.size,
      content,
    });
  } catch (err) {
    console.error('[GET /api/repo/file] GitHub error:', err.message);
    return res.status(err.statusCode || 500).json({
      error: 'Failed to fetch repository file',
      detail: err.message,
    });
  }
});

/**
 * POST /api/repo/commit
 * Creates or updates a file directly in GitHub (triggers Cloud Build auto-deploy on main).
 * Body: { owner?, repo?, branch?, path, content, message, sha? }
 */
app.post('/api/repo/commit', async (req, res) => {
  try {
    const user = getIapUser(req);
    const {
      owner: rawOwner,
      repo: rawRepo,
      branch: rawBranch,
      path: rawPath,
      content,
      message,
      sha: providedSha,
    } = req.body || {};

    if (typeof content !== 'string') {
      return res.status(400).json({ error: 'Missing file content string' });
    }

    const owner = sanitizeRepoSlug(rawOwner, GITHUB_DEFAULT_OWNER);
    const repo = sanitizeRepoSlug(rawRepo, GITHUB_DEFAULT_REPO);
    const branch = sanitizeRepoSlug(rawBranch, GITHUB_DEFAULT_BRANCH);
    const filePath = sanitizeRepoPath(rawPath);
    const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');
    const commitMessage =
      (typeof message === 'string' && message.trim()) ||
      `chore(command): update ${filePath} via Yantra Command`;

    // Resolve current file SHA automatically if not provided
    let sha = providedSha;
    if (!sha) {
      try {
        const existing = await githubRequest(
          `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`
        );
        if (existing && !Array.isArray(existing) && existing.sha) {
          sha = existing.sha;
        }
      } catch (lookupErr) {
        if (lookupErr.statusCode !== 404) {
          throw lookupErr;
        }
      }
    }

    const payload = {
      message: commitMessage,
      content: Buffer.from(content, 'utf8').toString('base64'),
      branch,
      ...(sha ? { sha } : {}),
    };

    const result = await githubRequest(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    );

    return res.json({
      ok: true,
      owner,
      repo,
      branch,
      path: result.content?.path || filePath,
      sha: result.content?.sha,
      commitSha: result.commit?.sha,
      commitUrl: result.commit?.html_url,
      committedBy: user.email,
    });
  } catch (err) {
    console.error('[POST /api/repo/commit] GitHub error:', err.message);
    return res.status(err.statusCode || 500).json({
      error: 'Failed to commit file to GitHub',
      detail: err.message,
    });
  }
});


// ============================================================
// Stage 3B: Cloud Run Jobs Python Worker API
// ============================================================

/**
 * POST /api/worker/run
 * Dispatches an asynchronous Python task to the dedicated Cloud Run Job container.
 * Body: { title?, project?, script, inputs?, commitTarget?: { owner?, repo?, branch?, path, message? } }
 */
app.post('/api/worker/run', async (req, res) => {
  try {
    const user = getIapUser(req);
    const {
      title = 'Python Worker Job',
      project = 'general',
      script = '',
      inputs = {},
      commitTarget = null,
    } = req.body || {};

    if (!script || typeof script !== 'string') {
      return res.status(400).json({ error: 'Missing Python script payload' });
    }
    const ctrl = await getUserControls(user.email);
    if (ctrl.stopAll) {
      await logAuditEvent(user.email, 'WORKER_DISPATCH', 'BLOCKED', 'Kill switch active');
      return res.status(423).json({ error: 'Guardrail: STOP kill switch is active.' });
    }
    if (ctrl.policy.dispatchWorker === 'DENY') {
      await logAuditEvent(user.email, 'WORKER_DISPATCH', 'BLOCKED', 'Denied by tool policy');
      return res.status(403).json({ error: 'Guardrail: Python Worker dispatch is set to DENY in Tool Policy.' });
    }
    const secretHits = scanForSecrets(script);
    if (secretHits.length > 0) {
      await logAuditEvent(user.email, 'WORKER_SECRET_BLOCK', 'BLOCKED', secretHits.join(', '));
      return res.status(400).json({ error: `Guardrail: Secret scanner blocked worker script (${secretHits.join(', ')}).` });
    }

    const jobId = `pyjob_${Date.now()}`;
    const createdAt = new Date().toISOString();

    await db.collection(WORKER_JOBS_COL).doc(jobId).set({
      jobId,
      owner: user.email,
      project: String(project).replace(/[^a-zA-Z0-9_-]/g, '_'),
      title,
      script,
      inputs,
      commitTarget,
      status: 'queued',
      stdout: '',
      stderr: '',
      exitCode: null,
      artifacts: [],
      executionName: null,
      createdAt,
      updatedAt: createdAt,
      serverTimestamp: FieldValue.serverTimestamp(),
    });

    const { executionName } = await triggerCloudRunJob(jobId);

    await db.collection(WORKER_JOBS_COL).doc(jobId).update({
      executionName,
      updatedAt: new Date().toISOString(),
    });

    return res.status(202).json({
      ok: true,
      jobId,
      status: 'queued',
      workerJob: WORKER_JOB_NAME,
      executionName,
      createdAt,
    });
  } catch (err) {
    console.error('[POST /api/worker/run] Error:', err.message);
    return res.status(err.statusCode || 500).json({
      error: 'Failed to dispatch Python worker job',
      detail: err.message,
    });
  }
});

/**
 * GET /api/worker/jobs
 * Lists the latest 25 Python worker jobs for the authenticated IAP user.
 */
app.get('/api/worker/jobs', async (req, res) => {
  try {
    const user = getIapUser(req);
    const snapshot = await db
      .collection(WORKER_JOBS_COL)
      .where('owner', '==', user.email)
      .orderBy('createdAt', 'desc')
      .limit(25)
      .get();

    const jobs = snapshot.docs.map((doc) => {
      const d = doc.data();
      return {
        jobId: d.jobId,
        project: d.project,
        title: d.title,
        status: d.status,
        exitCode: d.exitCode ?? null,
        artifactCount: Array.isArray(d.artifacts) ? d.artifacts.length : 0,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt || d.createdAt,
      };
    });

    return res.json({ ok: true, jobs });
  } catch (err) {
    console.error('[GET /api/worker/jobs] Error:', err.message);
    return res.status(500).json({
      error: 'Failed to list worker jobs',
      detail: err.message,
    });
  }
});

/**
 * GET /api/worker/jobs/:jobId
 * Returns full execution logs, exit code, and output artifacts for a Python worker job.
 */
app.get('/api/worker/jobs/:jobId', async (req, res) => {
  try {
    const user = getIapUser(req);
    const { jobId } = req.params;
    const snap = await db.collection(WORKER_JOBS_COL).doc(jobId).get();

    if (!snap.exists) {
      return res.status(404).json({ error: 'Worker job not found' });
    }

    const d = snap.data();
    if (d.owner !== user.email) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    return res.json({
      ok: true,
      job: {
        jobId: d.jobId,
        project: d.project,
        title: d.title,
        status: d.status,
        exitCode: d.exitCode ?? null,
        stdout: d.stdout || '',
        stderr: d.stderr || '',
        artifacts: d.artifacts || [],
        executionName: d.executionName || null,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt || d.createdAt,
      },
    });
  } catch (err) {
    console.error('[GET /api/worker/jobs/:jobId] Error:', err.message);
    return res.status(500).json({
      error: 'Failed to fetch worker job',
      detail: err.message,
    });
  }
});


// ============================================================
// Stage 3C: Warm Memory Vector Search API (Firestore KNN)
// ============================================================

/**
 * POST /api/memory/index
 * Chunks and indexes a reference document into Firestore with 768-dim vector embeddings.
 * Body: { project?, title, content, sourceType?, tags? }
 */
app.post('/api/memory/index', async (req, res) => {
  try {
    const user = getIapUser(req);
    const {
      project = 'general',
      title = 'Untitled Reference',
      content = '',
      sourceType = 'reference',
      tags = [],
    } = req.body || {};

    if (!content || typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ error: 'Missing content to index' });
    }

    const safeProject = String(project).replace(/[^a-zA-Z0-9_-]/g, '_');
    const chunks = chunkText(content);
    const batchId = `mem_${Date.now()}`;
    const createdAt = new Date().toISOString();
    const indexedIds = [];
    let activeMode = 'local-hash';

    for (let i = 0; i < chunks.length; i++) {
      const chunkContent = chunks[i];
      const { vector, mode } = await generateEmbedding(`${title}\n${chunkContent}`);
      activeMode = mode;
      const docId = `${batchId}_${i}`;

      await db.collection(WARM_MEMORY_COL).doc(docId).set({
        docId,
        batchId,
        owner: user.email,
        project: safeProject,
        title: String(title),
        sourceType: String(sourceType),
        tags: Array.isArray(tags) ? tags.map(String).slice(0, 12) : [],
        chunkIndex: i,
        totalChunks: chunks.length,
        content: chunkContent,
        embedding: FieldValue.vector(vector),
        embeddingMode: mode,
        createdAt,
        updatedAt: createdAt,
        serverTimestamp: FieldValue.serverTimestamp(),
      });

      indexedIds.push(docId);
    }

    return res.status(201).json({
      ok: true,
      batchId,
      project: safeProject,
      title,
      chunksIndexed: indexedIds.length,
      docIds: indexedIds,
      embeddingMode: activeMode,
      createdAt,
    });
  } catch (err) {
    console.error('[POST /api/memory/index] Error:', err.message);
    return res.status(500).json({
      error: 'Failed to index warm memory document',
      detail: err.message,
    });
  }
});

/**
 * POST /api/memory/search
 * Performs Firestore KNN vector search (COSINE) over Warm Memory, pre-filtered by owner (and optional project).
 * Body: { query, project?, limit? }
 */
app.post('/api/memory/search', async (req, res) => {
  try {
    const user = getIapUser(req);
    const { query = '', project = '', limit = 5 } = req.body || {};

    if (!query || typeof query !== 'string' || !query.trim()) {
      return res.status(400).json({ error: 'Missing search query' });
    }

    const topK = Math.max(1, Math.min(20, Number(limit) || 5));
    const { vector, mode } = await generateEmbedding(query);

    let baseQuery = db.collection(WARM_MEMORY_COL).where('owner', '==', user.email);
    if (project && String(project).trim()) {
      const safeProject = String(project).replace(/[^a-zA-Z0-9_-]/g, '_');
      baseQuery = baseQuery.where('project', '==', safeProject);
    }

    try {
      const vectorQuery = baseQuery.findNearest({
        vectorField: 'embedding',
        queryVector: FieldValue.vector(vector),
        limit: topK,
        distanceMeasure: 'COSINE',
        distanceResultField: 'vector_distance',
      });

      const snapshot = await vectorQuery.get();
      const results = snapshot.docs.map((doc) => {
        const d = doc.data();
        return {
          docId: d.docId,
          project: d.project,
          title: d.title,
          sourceType: d.sourceType,
          chunkIndex: d.chunkIndex,
          totalChunks: d.totalChunks,
          content: d.content,
          tags: d.tags || [],
          distance: typeof d.vector_distance === 'number' ? Number(d.vector_distance.toFixed(6)) : null,
          createdAt: d.createdAt,
        };
      });

      return res.json({
        ok: true,
        searchMode: 'firestore-knn',
        embeddingMode: mode,
        count: results.length,
        results,
      });
    } catch (knnErr) {
      // Graceful fallback if the composite vector index is still building or not yet created
      console.warn('[POST /api/memory/search] KNN fallback:', knnErr.message);
      const fallbackSnap = await baseQuery.limit(100).get();
      const scored = fallbackSnap.docs
        .map((doc) => {
          const d = doc.data();
          const rawVec = d.embedding && typeof d.embedding.toArray === 'function'
            ? d.embedding.toArray()
            : Array.isArray(d.embedding) ? d.embedding : null;
          return {
            docId: d.docId,
            project: d.project,
            title: d.title,
            sourceType: d.sourceType,
            chunkIndex: d.chunkIndex,
            totalChunks: d.totalChunks,
            content: d.content,
            tags: d.tags || [],
            distance: rawVec ? cosineDistance(vector, rawVec) : 1,
            createdAt: d.createdAt,
          };
        })
        .sort((a, b) => a.distance - b.distance)
        .slice(0, topK);

      return res.json({
        ok: true,
        searchMode: 'in-memory-fallback',
        indexNotice: 'Firestore vector index not ready yet; used in-memory cosine fallback.',
        embeddingMode: mode,
        count: scored.length,
        results: scored,
      });
    }
  } catch (err) {
    console.error('[POST /api/memory/search] Error:', err.message);
    return res.status(500).json({
      error: 'Failed to search warm memory',
      detail: err.message,
    });
  }
});

/**
 * GET /api/memory/docs
 * Lists indexed Warm Memory chunks for the authenticated user.
 */
app.get('/api/memory/docs', async (req, res) => {
  try {
    const user = getIapUser(req);
    const project = String(req.query.project || '').trim();
    let q = db.collection(WARM_MEMORY_COL).where('owner', '==', user.email);
    if (project) {
      q = q.where('project', '==', project.replace(/[^a-zA-Z0-9_-]/g, '_'));
    }
    const snap = await q.limit(50).get();
    const docs = snap.docs
      .map((doc) => {
        const d = doc.data();
        return {
          docId: d.docId,
          batchId: d.batchId,
          project: d.project,
          title: d.title,
          sourceType: d.sourceType,
          chunkIndex: d.chunkIndex,
          totalChunks: d.totalChunks,
          preview: String(d.content || '').slice(0, 180),
          embeddingMode: d.embeddingMode || 'local-hash',
          createdAt: d.createdAt,
        };
      })
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

    return res.json({ ok: true, count: docs.length, docs });
  } catch (err) {
    console.error('[GET /api/memory/docs] Error:', err.message);
    return res.status(500).json({ error: 'Failed to list warm memory docs', detail: err.message });
  }
});

function stitchMemoryChunks(chunks) {
  if (!Array.isArray(chunks) || chunks.length === 0) return '';
  let stitched = String(chunks[0] || '');
  for (let i = 1; i < chunks.length; i++) {
    const next = String(chunks[i] || '');
    if (!next) continue;
    const maxOverlap = Math.min(300, stitched.length, next.length);
    let overlapLen = 0;
    for (let len = maxOverlap; len >= 20; len--) {
      if (stitched.endsWith(next.slice(0, len))) {
        overlapLen = len;
        break;
      }
    }
    stitched += overlapLen > 0 ? next.slice(overlapLen) : `\n\n${next}`;
  }
  return stitched;
}

/**
 * GET /api/memory/docs/:docId
 * Fetches full content for a Warm Memory document (stitching sibling chunks in the same batchId).
 */
app.get('/api/memory/docs/:docId', async (req, res) => {
  try {
    const user = getIapUser(req);
    const { docId } = req.params;
    const ref = db.collection(WARM_MEMORY_COL).doc(docId);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Warm memory doc not found' });
    }
    const base = snap.data();
    if (base.owner !== user.email) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    let stitchedContent = String(base.content || '');
    let chunksFound = 1;
    if (base.batchId && Number(base.totalChunks || 1) > 1) {
      const batchSnap = await db
        .collection(WARM_MEMORY_COL)
        .where('batchId', '==', base.batchId)
        .get();
      const siblings = batchSnap.docs
        .map((d) => d.data())
        .filter((d) => d.owner === user.email)
        .sort((a, b) => Number(a.chunkIndex || 0) - Number(b.chunkIndex || 0));
      if (siblings.length > 0) {
        stitchedContent = stitchMemoryChunks(siblings.map((s) => s.content || ''));
        chunksFound = siblings.length;
      }
    }

    return res.json({
      ok: true,
      docId: base.docId,
      batchId: base.batchId || '',
      project: base.project || 'general',
      title: base.title || 'Untitled Memory',
      sourceType: base.sourceType || 'manual',
      tags: Array.isArray(base.tags) ? base.tags : [],
      chunkIndex: Number(base.chunkIndex || 0),
      totalChunks: Number(base.totalChunks || 1),
      chunksStitched: chunksFound,
      content: String(base.content || ''),
      stitchedContent,
      createdAt: base.createdAt || '',
    });
  } catch (err) {
    console.error('[GET /api/memory/docs/:docId] Error:', err.message);
    return res.status(500).json({ error: 'Failed to load warm memory doc', detail: err.message });
  }
});

/**
 * DELETE /api/memory/docs/:docId
 * Deletes a Warm Memory chunk owned by the authenticated user.
 */
app.delete('/api/memory/docs/:docId', async (req, res) => {
  try {
    const user = getIapUser(req);
    const { docId } = req.params;
    const ref = db.collection(WARM_MEMORY_COL).doc(docId);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ error: 'Warm memory doc not found' });
    }
    if (snap.data().owner !== user.email) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await ref.delete();
    return res.json({ ok: true, deleted: docId });
  } catch (err) {
    console.error('[DELETE /api/memory/docs/:docId] Error:', err.message);
    return res.status(500).json({ error: 'Failed to delete warm memory doc', detail: err.message });
  }
});


// ============================================================
// Stage 4: Live Chat Orchestrator (Auto-Memory + Tool Calling)
// ============================================================

async function recallWarmMemoryForChat(userEmail, projectSlug, queryText, topK = 4) {
  try {
    const { vector } = await generateEmbedding(queryText);
    let baseQuery = db.collection(WARM_MEMORY_COL).where('owner', '==', userEmail);
    if (projectSlug) {
      const safeProject = String(projectSlug).replace(/[^a-zA-Z0-9_-]/g, '_');
      baseQuery = baseQuery.where('project', '==', safeProject);
    }

    try {
      const snap = await baseQuery
        .findNearest({
          vectorField: 'embedding',
          queryVector: FieldValue.vector(vector),
          limit: topK,
          distanceMeasure: 'COSINE',
          distanceResultField: 'vector_distance',
        })
        .get();
      return snap.docs.map((d) => d.data());
    } catch {
      const snap = await baseQuery.limit(50).get();
      return snap.docs
        .map((d) => {
          const data = d.data();
          const rawVec =
            data.embedding && typeof data.embedding.toArray === 'function'
              ? data.embedding.toArray()
              : Array.isArray(data.embedding)
              ? data.embedding
              : null;
          return { ...data, _dist: rawVec ? cosineDistance(vector, rawVec) : 1 };
        })
        .sort((a, b) => a._dist - b._dist)
        .slice(0, topK);
    }
  } catch (err) {
    console.warn('[Stage4] Warm memory recall skipped:', err.message);
    return [];
  }
}

async function saveWarmMemoryFromChat(userEmail, projectSlug, title, content, tags = []) {
  const safeProject = String(projectSlug || 'general').replace(/[^a-zA-Z0-9_-]/g, '_');
  const chunks = chunkText(content);
  const batchId = `mem_chat_${Date.now()}`;
  const createdAt = new Date().toISOString();

  for (let i = 0; i < chunks.length; i++) {
    const { vector, mode } = await generateEmbedding(`${title}\n${chunks[i]}`);
    const docId = `${batchId}_${i}`;
    await db.collection(WARM_MEMORY_COL).doc(docId).set({
      docId,
      batchId,
      owner: userEmail,
      project: safeProject,
      title: String(title),
      sourceType: 'chat-auto-memory',
      tags: Array.isArray(tags) ? tags.map(String).slice(0, 12) : [],
      chunkIndex: i,
      totalChunks: chunks.length,
      content: chunks[i],
      embedding: FieldValue.vector(vector),
      embeddingMode: mode,
      createdAt,
      updatedAt: createdAt,
      serverTimestamp: FieldValue.serverTimestamp(),
    });
  }
  return { ok: true, chunksIndexed: chunks.length, project: safeProject, title };
}

async function dispatchWorkerFromChat(userEmail, projectSlug, title, script) {
  const jobId = `pyjob_${Date.now()}`;
  const createdAt = new Date().toISOString();
  const safeProject = String(projectSlug || 'general').replace(/[^a-zA-Z0-9_-]/g, '_');

  await db.collection(WORKER_JOBS_COL).doc(jobId).set({
    jobId,
    owner: userEmail,
    project: safeProject,
    title: String(title || 'Chat Dispatched Worker Job'),
    script: String(script),
    status: 'queued',
    createdAt,
    updatedAt: createdAt,
    serverTimestamp: FieldValue.serverTimestamp(),
    artifacts: [],
  });

  const token = await getMetadataAccessToken();
  const runUrl = `https://run.googleapis.com/v2/projects/${GCP_PROJECT_ID}/locations/${REGION}/jobs/${WORKER_JOB_NAME}:run`;
  const runRes = await fetch(runUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      overrides: {
        containerOverrides: [
          {
            env: [
              { name: 'YANTRA_JOB_ID', value: jobId },
              { name: 'YANTRA_PROJECT', value: safeProject },
            ],
          },
        ],
      },
    }),
  });

  if (!runRes.ok) {
    const errText = await runRes.text();
    await db.collection(WORKER_JOBS_COL).doc(jobId).update({
      status: 'failed',
      stderr: `Cloud Run trigger failed: ${errText}`,
      updatedAt: new Date().toISOString(),
    });
    return { ok: false, jobId, error: errText };
  }

  return { ok: true, jobId, status: 'queued', message: `Dispatched ${jobId} to ${WORKER_JOB_NAME}. Open Worker modal to download artifacts once completed.` };
}

const CHAT_TOOLS = [
  {
    functionDeclarations: [
      {
        name: 'save_warm_memory',
        description:
          'Save an important architectural decision, brand canon, requirement, or spec from this chat into Firestore Warm Memory so future chats automatically recall it.',
        parameters: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING', description: 'Short descriptive title for the memory entry' },
            content: { type: 'STRING', description: 'The full decision, spec, or canon to remember' },
            tags: {
              type: 'ARRAY',
              items: { type: 'STRING' },
              description: 'Optional short tags',
            },
          },
          required: ['title', 'content'],
        },
      },

      {
        name: 'commit_to_branch',
        description:
          'Commit a file to an agent/* or night/* working branch on GitHub (never pushes directly to main). Use when the user asks to save or update code/docs in their connected GitHub repository.',
        parameters: {
          type: 'OBJECT',
          properties: {
            repo: { type: 'STRING', description: 'owner/repo (e.g., Project-Sutra/sanchaya)' },
            branch: { type: 'STRING', description: 'Working branch starting with agent/ or night/' },
            path: { type: 'STRING', description: 'File path in repo (e.g., docs/spec.md)' },
            content: { type: 'STRING', description: 'Full UTF-8 file content' },
            message: { type: 'STRING', description: 'Short commit message' },
          },
          required: ['repo', 'branch', 'path', 'content', 'message'],
        },
      },
      {
        name: 'create_ticket_draft',
        description:
          'Create an editable 4-Field Ticket Draft card right inside the chat thread for the user to inspect, modify, and approve before anything is queued or executed. Always recommend the best-fit agent (do NOT default blindly to Hermes).',
        parameters: {
          type: 'OBJECT',
          properties: {
            title: { type: 'STRING', description: 'Concise ticket title' },
            recommendedAgent: {
              type: 'STRING',
              description: 'One of: HERMES_AUTONOMOUS, DIRECT_KOSH_LLM, PYTHON_WORKER, YANTRA_PDF',
            },
            agentRationale: {
              type: 'STRING',
              description: 'One clear sentence explaining why this agent/runner fits best instead of alternatives',
            },
            providerBucket: {
              type: 'STRING',
              description: 'Either ultra (Google AI Ultra / Gemini) or openrouter',
            },
            outcome: { type: 'STRING', description: 'Exact deliverable and destination (e.g. Drive path or agent/* PR)' },
            constraints: { type: 'STRING', description: 'Guardrails, brand rules, read-only repos, or repo/path hints' },
            verify: { type: 'STRING', description: 'Objective verification checklist for completion' },
            budget: { type: 'STRING', description: 'Time/try/cost guardrail, e.g. "15 min, 1 try"' },
          },
          required: ['title', 'recommendedAgent', 'agentRationale', 'outcome', 'constraints', 'verify', 'budget'],
        },
      },
    ],
  },
];

/**
 * POST /api/chat
 * Stage 4 live chat orchestrator: auto-recalls Warm Memory, calls Gemini with tool-calling,
 * executes memory saves or Python worker dispatches automatically, and returns the final reply.
 */
app.post('/api/chat', async (req, res) => {
  try {
    const user = getIapUser(req);
    const {
      projectSlug = 'general',
      projectName = 'Yantra Command',
      threadTitle = 'General Thread',
      message = '',
      history = [],
    } = req.body || {};

    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Missing chat message' });
    }

    if (!GEMINI_API_KEY) {
      return res.json({
        ok: true,
        configured: false,
        model: 'unconfigured',
        memoryHitsCount: 0,
        toolEvents: [],
        reply:
          'Stage 4 Chat Orchestrator is wired, but GEMINI_API_KEY is not set on Cloud Run yet. Run this once in Cloud Shell to activate live chat + auto-memory:\n\ngcloud run services update yantra-command --region asia-south1 --update-env-vars GEMINI_API_KEY=YOUR_KEY',
      });
    }

    // 1. Auto-recall relevant Warm Memory chunks
    const memoryHits = await recallWarmMemoryForChat(user.email, projectSlug, message, 4);
    const memoryContext =
      memoryHits.length > 0
        ? memoryHits
            .map((m, i) => `[Memory ${i + 1}: ${m.title}]\n${m.content}`)
            .join('\n\n')
        : 'No prior Warm Memory entries found for this project yet.';

    const systemInstruction = `You are Yantra Command's built-in AI orchestrator for Arvind Bajaj.
Active Project: ${projectName} (slug: ${projectSlug})
Active Thread: ${threadTitle}
Operating Style:
- Keep responses concise, direct, and mobile-friendly (Pixel workflow).
- The user prefers staying purely in chat mode without manually touching GitHub, GCP Console, or admin modals.
- When the user locks in a requirement, brand canon, or key decision, proactively call save_warm_memory so it persists across future chats.
- When the user asks to generate a multi-file site bundle, ZIP, DOCX, PDF, or heavy build, proactively call run_python_worker with a complete Python 3.12 script that writes outputs into os.environ["YANTRA_OUTPUT_DIR"].

Recalled Warm Memory for this project:
${memoryContext}`;

    const contents = [];
    const safeHistory = Array.isArray(history) ? history.slice(-12) : [];
    for (const h of safeHistory) {
      if (!h || !h.text) continue;
      contents.push({
        role: h.sender === 'USER' ? 'user' : 'model',
        parts: [{ text: String(h.text).slice(0, 4000) }],
      });
    }
    contents.push({ role: 'user', parts: [{ text: message }] });

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      GEMINI_MODEL
    )}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

    const toolEvents = [];
    let finalReply = '';

    for (let step = 0; step < 3; step++) {
      const apiRes = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemInstruction }] },
          contents,
          tools: CHAT_TOOLS,
        }),
      });

      if (!apiRes.ok) {
        const errBody = await apiRes.text();
        throw new Error(`Gemini API ${apiRes.status}: ${errBody.slice(0, 300)}`);
      }

      const data = await apiRes.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const fnCalls = parts.filter((p) => p.functionCall);

      if (fnCalls.length === 0) {
        finalReply = parts
          .map((p) => p.text || '')
          .join('\n')
          .trim();
        break;
      }

      contents.push({ role: 'model', parts });
      const fnResponseParts = [];

      for (const callPart of fnCalls) {
        const { name, args = {} } = callPart.functionCall;
        let result;
        if (name === 'save_warm_memory') {
          result = await saveWarmMemoryFromChat(
            user.email,
            projectSlug,
            args.title || threadTitle,
            args.content || '',
            args.tags || []
          );
          toolEvents.push(`Saved to Memory: "${result.title}" (${result.chunksIndexed} chunk)`);
        } else if (name === 'run_python_worker') {
          result = await dispatchWorkerFromChat(
            user.email,
            projectSlug,
            args.title || 'Chat Build Job',
            args.script || ''
          );
          toolEvents.push(
            result.ok
              ? `Dispatched Worker: ${result.jobId}`
              : `Worker dispatch failed: ${result.jobId}`
          );
        } else {
          result = { error: `Unknown tool: ${name}` };
        }

        fnResponseParts.push({
          functionResponse: {
            name,
            response: { result },
          },
        });
      }

      contents.push({ role: 'user', parts: fnResponseParts });
    }

    return res.json({
      ok: true,
      configured: true,
      model: GEMINI_MODEL,
      memoryHitsCount: memoryHits.length,
      toolEvents,
      reply: finalReply || 'Completed background action.',
    });
  } catch (err) {
    console.error('[POST /api/chat] Error:', err.message);
    return res.status(500).json({
      error: 'Chat orchestrator failed',
      detail: err.message,
    });
  }
});

// ============================================================
// Static PWA Hosting
// ============================================================

// Long-cache hashed Vite assets
app.use(
  '/assets',
  express.static(path.join(DIST_DIR, 'assets'), {
    maxAge: '1y',
    immutable: true,
  })
);

// Serve remaining static files with no-cache so PWA shell updates cleanly
app.use(
  express.static(DIST_DIR, {
    setHeaders: (res, filePath) => {
      if (
        filePath.endsWith('index.html') ||
        filePath.endsWith('sw.js') ||
        filePath.endsWith('.webmanifest') ||
        filePath.endsWith('manifest.json')
      ) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      }
    },
  })
);

// SPA fallback for client-side routes

// ============================================================================
// Stage 4 v2.8.0: Multi-Provider Models, Branch Commits, SSE Stream & Importer
// ============================================================================

const MODEL_CATALOG = [
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Fast Default)', provider: 'google', tier: 'fast', zdrSupported: false },
  { id: 'gemini-4-neon', label: 'Gemini 4 Neon (Deep Ideation)', provider: 'google', tier: 'deep', zdrSupported: false },
  { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon (Heavy Reasoning)', provider: 'google', tier: 'deep', zdrSupported: false },
  { id: 'anthropic/claude-opus-5.5', label: 'Claude Opus 5.5 (Frontier • OpenRouter)', provider: 'openrouter', tier: 'frontier', zdrSupported: true },
  { id: 'moonshotai/kimi-k3.1-pro', label: 'Kimi K3.1 Pro (Open-Weight • OpenRouter)', provider: 'openrouter', tier: 'open-weight', zdrSupported: true },
  { id: 'mistralai/mistral-5-flash', label: 'Mistral 5 Flash (Open-Weight • OpenRouter)', provider: 'openrouter', tier: 'open-weight', zdrSupported: true },
  { id: 'deepseek/deepseek-v4.1-flash', label: 'DeepSeek V4.1 Flash (Open-Weight • OpenRouter)', provider: 'openrouter', tier: 'open-weight', zdrSupported: true },
];

app.get('/api/models', (_req, res) => {
  const models = MODEL_CATALOG.map((m) => ({
    ...m,
    configured: m.provider === 'google' ? Boolean(GEMINI_API_KEY) : Boolean(OPENROUTER_API_KEY),
  }));
  res.json({
    ok: true,
    defaultModel: GEMINI_MODEL,
    googleConfigured: Boolean(GEMINI_API_KEY),
    openrouterConfigured: Boolean(OPENROUTER_API_KEY),
    models,
  });
});

async function commitFileToAgentBranch({ repo, branch, path: filePath, content, message, userEmail = '' }) {
  if (userEmail) {
    const ctrl = await getUserControls(userEmail);
    if (ctrl.stopAll) {
      await logAuditEvent(userEmail, 'BRANCH_COMMIT', 'BLOCKED', 'Kill switch active');
      return { ok: false, error: 'Guardrail: STOP kill switch is active.' };
    }
    if (ctrl.policy.commitAgentBranch === 'DENY') {
      await logAuditEvent(userEmail, 'BRANCH_COMMIT', 'BLOCKED', 'Denied by tool policy');
      return { ok: false, error: 'Guardrail: branch commits are set to DENY in Tool Policy.' };
    }
  }
  const secretHits = scanForSecrets(content);
  if (secretHits.length > 0) {
    if (userEmail) await logAuditEvent(userEmail, 'SECRET_SCAN_BLOCK', 'BLOCKED', `Blocked ${filePath}: ${secretHits.join(', ')}`);
    return { ok: false, error: `Guardrail: Pre-commit secret scanner blocked commit (${secretHits.join(', ')}).` };
  }
  const token = (process.env.GITHUB_TOKEN || '').trim();
  if (!token) return { ok: false, error: 'GITHUB_TOKEN is not configured on Cloud Run.' };
  const safeBranch = String(branch || '').trim();
  if (!safeBranch.startsWith('agent/') && !safeBranch.startsWith('night/')) {
    return { ok: false, error: 'Guardrail: chat commits must target an agent/* or night/* branch, never main.' };
  }
  const [owner, repoName] = String(repo || '').split('/');
  if (!owner || !repoName) return { ok: false, error: 'Invalid repo format; expected owner/repo.' };

  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
  };

  const refCheck = await fetch(`${GITHUB_API_BASE}/repos/${owner}/${repoName}/git/ref/heads/${encodeURIComponent(safeBranch)}`, { headers });
  if (refCheck.status === 404) {
    const mainRefRes = await fetch(`${GITHUB_API_BASE}/repos/${owner}/${repoName}/git/ref/heads/main`, { headers });
    if (mainRefRes.ok) {
      const mainRef = await mainRefRes.json();
      await fetch(`${GITHUB_API_BASE}/repos/${owner}/${repoName}/git/refs`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ ref: `refs/heads/${safeBranch}`, sha: mainRef.object.sha }),
      });
    }
  }

  let existingSha;
  const checkFile = await fetch(
    `${GITHUB_API_BASE}/repos/${owner}/${repoName}/contents/${encodeURIComponent(filePath)}?ref=${encodeURIComponent(safeBranch)}`,
    { headers }
  );
  if (checkFile.ok) {
    const fJson = await checkFile.json();
    existingSha = fJson.sha;
  }

  const putRes = await fetch(
    `${GITHUB_API_BASE}/repos/${owner}/${repoName}/contents/${encodeURIComponent(filePath)}`,
    {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        message: message || `chore(chat): update ${filePath}`,
        content: Buffer.from(String(content || ''), 'utf-8').toString('base64'),
        branch: safeBranch,
        ...(existingSha ? { sha: existingSha } : {}),
      }),
    }
  );
  if (!putRes.ok) {
    const errTxt = await putRes.text();
    return { ok: false, error: `GitHub ${putRes.status}: ${errTxt.slice(0, 200)}` };
  }
  const putJson = await putRes.json();
  return {
    ok: true,
    branch: safeBranch,
    path: filePath,
    commitSha: putJson?.commit?.sha || '',
    commitUrl: putJson?.commit?.html_url || '',
  };
}

function buildAttachmentPromptBlock(attachments) {
  if (!Array.isArray(attachments) || attachments.length === 0) return '';
  const blocks = [];
  for (const att of attachments.slice(0, 5)) {
    if (att.textContent) {
      blocks.push(`[Attached File: ${att.name} (${att.sizeLabel})]\n${String(att.textContent).slice(0, 15000)}`);
    } else {
      blocks.push(`[Attached File: ${att.name} (${att.type}, ${att.sizeLabel})]`);
    }
  }
  return blocks.length > 0 ? `\n\n--- ATTACHMENTS ---\n${blocks.join('\n\n')}` : '';
}

async function runOpenRouterChat({ model, systemInstruction, history, message, zdrRequired }) {
  if (!OPENROUTER_API_KEY) {
    return {
      ok: true,
      configured: false,
      model,
      provider: 'openrouter',
      memoryHitsCount: 0,
      toolEvents: [],
      workerJobIds: [],
      reply:
        'OpenRouter model selected, but OPENROUTER_API_KEY is not set on Cloud Run yet. Run once in Cloud Shell:\n\ngcloud run services update yantra-command --region asia-south1 --update-env-vars OPENROUTER_API_KEY=sk-or-...',
    };
  }
  const messages = [{ role: 'system', content: systemInstruction }];
  for (const h of (Array.isArray(history) ? history.slice(-12) : [])) {
    if (!h || !h.text) continue;
    messages.push({ role: h.sender === 'USER' ? 'user' : 'assistant', content: String(h.text).slice(0, 4000) });
  }
  messages.push({ role: 'user', content: message });

  const body = {
    model,
    messages,
    ...(zdrRequired ? { provider: { zdr: true } } : {}),
  };

  const apiRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://project-yantra.github.io/command',
      'X-Title': 'Yantra Command',
    },
    body: JSON.stringify(body),
  });
  if (!apiRes.ok) {
    const errTxt = await apiRes.text();
    throw new Error(`OpenRouter ${apiRes.status}: ${errTxt.slice(0, 300)}`);
  }
  const data = await apiRes.json();
  const reply = data?.choices?.[0]?.message?.content || 'Done.';
  return { ok: true, configured: true, model, provider: 'openrouter', reply };
}

app.post('/api/chat/stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const sendEvent = (obj) => {
    res.write(`data: ${JSON.stringify(obj)}\n\n`);
  };

  try {
    const user = getIapUser(req);
    const {
      projectSlug = 'general',
      projectName = 'Yantra Command',
      threadTitle = 'General Thread',
      message = '',
      history = [],
      model = GEMINI_MODEL,
      provider = 'google',
      zdrRequired = false,
      githubRepo = '',
      readRepos = [],
      attachments = [],
    } = req.body || {};

    if (!message && (!Array.isArray(attachments) || attachments.length === 0)) {
      sendEvent({ type: 'error', error: 'Missing chat message' });
      return res.end();
    }

    sendEvent({ type: 'status', text: 'Checking Warm Memory...' });
    const memoryHits = await recallWarmMemoryForChat(user.email, projectSlug, message || 'attachments', 4);
    const memoryContext =
      memoryHits.length > 0
        ? memoryHits.map((m, i) => `[Memory ${i + 1}: ${m.title}]\n${m.content}`).join('\n\n')
        : 'No prior Warm Memory entries found for this project yet.';

    const attBlock = buildAttachmentPromptBlock(attachments);
    const fullUserMsg = `${message}${attBlock}`.trim();

    const readReposList = Array.isArray(readRepos) ? readRepos.filter(Boolean).join(', ') : '';
    const systemInstruction = `You are Yantra Command's built-in AI orchestrator for Arvind Bajaj.
Active Project: ${projectName} (slug: ${projectSlug}, primary repo: ${githubRepo || 'none'})
Read-Only GitHub Repos: ${readReposList || 'none specified'}
Google Drive Access: Sutra_Workspace (Read/Write Artifact Library) + Sutra Projects Working Files (Read-Only Audit)
Active Thread: ${threadTitle}
Governance: ${zdrRequired ? 'B2B ZDR Enforced' : 'Personal Sutra'}
Operating Style:
- Keep responses concise, direct, and mobile-friendly (Pixel workflow).
- Collaborate in back-and-forth first: ask crisp clarifying questions, surface trade-offs, and refine scope before creating a ticket.
- Never default blindly to Hermes. Explicitly recommend the best-fit agent/runner:
  * DIRECT_KOSH_LLM: instant single-pass drafting, Q&A, or quick specs in chat
  * PYTHON_WORKER: deterministic scripts, data crunching, ZIP/DOCX/XLSX generation
  * YANTRA_PDF: print-ready Sutra PDF publishing from Markdown
  * HERMES_AUTONOMOUS: multi-step background ticket execution, Drive CMS publishing, or agent/* PR commits
- When the user asks to draft/create a ticket or confirms they are ready to execute, call create_ticket_draft so an editable 4-Field Draft card appears in chat for review and approval (never auto-run).
- Proactively call save_warm_memory when decisions/canons are locked.
- Python Worker (DOCX/PDF/XLSX/ZIP) and Coding Sub-Agents (Claude SDK / Goose) are orchestrated exclusively via Chief Hermes — use create_ticket_draft so the user approves before dispatch.
- When asked to commit code/docs to GitHub, call commit_to_branch using an agent/* branch (never main).

Recalled Warm Memory:
${memoryContext}`;

    if (provider === 'openrouter') {
      sendEvent({ type: 'status', text: `Routing via OpenRouter (${model})...` });
      const orRes = await runOpenRouterChat({
        model,
        systemInstruction,
        history,
        message: fullUserMsg,
        zdrRequired,
      });
      const text = orRes.reply || '';
      const chunkSize = 48;
      for (let i = 0; i < text.length; i += chunkSize) {
        sendEvent({ type: 'delta', text: text.slice(i, i + chunkSize) });
      }
      sendEvent({
        type: 'done',
        payload: {
          ...orRes,
          memoryHitsCount: memoryHits.length,
          toolEvents: zdrRequired ? ['ZDR Enforced'] : [],
          workerJobIds: [],
        },
      });
      return res.end();
    }

    if (!GEMINI_API_KEY) {
      const msg = 'GEMINI_API_KEY is not set on Cloud Run.';
      sendEvent({ type: 'delta', text: msg });
      sendEvent({
        type: 'done',
        payload: { ok: true, configured: false, model: 'unconfigured', memoryHitsCount: 0, toolEvents: [], workerJobIds: [], reply: msg },
      });
      return res.end();
    }

    const contents = [];
    for (const h of (Array.isArray(history) ? history.slice(-12) : [])) {
      if (!h || !h.text) continue;
      contents.push({
        role: h.sender === 'USER' ? 'user' : 'model',
        parts: [{ text: String(h.text).slice(0, 4000) }],
      });
    }
    const userParts = [{ text: fullUserMsg }];
    for (const att of (Array.isArray(attachments) ? attachments.slice(0, 3) : [])) {
      if (att.dataUrl && String(att.dataUrl).startsWith('data:image/')) {
        const match = String(att.dataUrl).match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
        if (match) {
          userParts.push({ inline_data: { mime_type: match[1], data: match[2] } });
        }
      }
    }
    contents.push({ role: 'user', parts: userParts });

    const targetModel = model || GEMINI_MODEL;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      targetModel
    )}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

    const toolEvents = [];
    const workerJobIds = [];
    const ticketDrafts = [];
    let finalReply = '';

    for (let step = 0; step < 3; step++) {
      const apiRes = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemInstruction }] },
          contents,
          tools: CHAT_TOOLS,
        }),
      });
      if (!apiRes.ok) {
        const errBody = await apiRes.text();
        throw new Error(`Gemini API ${apiRes.status}: ${errBody.slice(0, 300)}`);
      }
      const data = await apiRes.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const fnCalls = parts.filter((p) => p.functionCall);

      if (fnCalls.length === 0) {
        finalReply = parts.map((p) => p.text || '').join('\n').trim();
        break;
      }

      contents.push({ role: 'model', parts });
      const fnResponseParts = [];

      for (const callPart of fnCalls) {
        const { name, args = {} } = callPart.functionCall;
        let result;
        if (name === 'save_warm_memory') {
          sendEvent({ type: 'status', text: 'Saving canon to Warm Memory...' });
          result = await saveWarmMemoryFromChat(user.email, projectSlug, args.title || threadTitle, args.content || '', args.tags || []);
          toolEvents.push(`Saved to Memory: "${result.title}" (${result.chunksIndexed} chunk)`);
        } else if (name === 'run_python_worker') {
          sendEvent({ type: 'status', text: 'Dispatching Python Worker...' });
          result = await dispatchWorkerFromChat(user.email, projectSlug, args.title || 'Chat Build Job', args.script || '');
          if (result.jobId) workerJobIds.push(result.jobId);
          toolEvents.push(result.ok ? `Dispatched Worker: ${result.jobId}` : `Worker dispatch failed: ${result.jobId}`);
        } else if (name === 'commit_to_branch') {
          sendEvent({ type: 'status', text: `Committing to ${args.branch || 'agent/*'}...` });
          result = await commitFileToAgentBranch({
            userEmail: user.email,
            repo: args.repo || githubRepo,
            branch: args.branch || `agent/${projectSlug}`,
            path: args.path,
            content: args.content,
            message: args.message,
          });
          toolEvents.push(result.ok ? `Committed ${result.path} → ${result.branch}` : `Commit blocked: ${result.error}`);
        } else if (name === 'create_ticket_draft') {
          sendEvent({ type: 'status', text: 'Preparing editable 4-Field Ticket Draft...' });
          const validAgents = ['HERMES_AUTONOMOUS', 'DIRECT_KOSH_LLM', 'PYTHON_WORKER', 'YANTRA_PDF'];
          const recAgent = validAgents.includes(String(args.recommendedAgent || '').toUpperCase())
            ? String(args.recommendedAgent).toUpperCase()
            : 'HERMES_AUTONOMOUS';
          const draft = {
            id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            project: projectSlug,
            title: String(args.title || threadTitle).trim(),
            recommendedAgent: recAgent,
            agentRationale: String(args.agentRationale || 'Recommended based on scope and deliverables.').trim(),
            providerBucket: args.providerBucket === 'openrouter' ? 'openrouter' : 'ultra',
            outcome: String(args.outcome || '').trim(),
            constraints: String(args.constraints || 'Do not push directly to main.').trim(),
            verify: String(args.verify || 'Deliverable matches outcome and constraints.').trim(),
            budget: String(args.budget || '15 min, 1 try').trim(),
            status: 'DRAFT',
          };
          ticketDrafts.push(draft);
          toolEvents.push(`Drafted Ticket: "${draft.title}" (${draft.recommendedAgent})`);
          result = { ok: true, status: 'DRAFT_CREATED_FOR_USER_APPROVAL', draftId: draft.id, recommendedAgent: draft.recommendedAgent };
        } else {
          result = { error: `Unknown tool: ${name}` };
        }
        fnResponseParts.push({ functionResponse: { name, response: { result } } });
      }
      contents.push({ role: 'user', parts: fnResponseParts });
    }

    const chunkSize = 48;
    for (let i = 0; i < finalReply.length; i += chunkSize) {
      sendEvent({ type: 'delta', text: finalReply.slice(i, i + chunkSize) });
    }

    sendEvent({
      type: 'done',
      payload: {
        ok: true,
        configured: true,
        model: targetModel,
        provider: 'google',
        memoryHitsCount: memoryHits.length,
        toolEvents,
        workerJobIds,
        ticketDrafts,
        reply: finalReply || 'Done.',
      },
    });
    res.end();
  } catch (err) {
    sendEvent({ type: 'error', error: err.message || 'Stream failed' });
    res.end();
  }
});

app.post('/api/memory/import', async (req, res) => {
  try {
    const user = getIapUser(req);
    const {
      project = 'general',
      sourceFormat = 'gemini',
      filename = 'chat-export',
      rawText = '',
      distillWithAi = true,
    } = req.body || {};

    if (!rawText || typeof rawText !== 'string' || !rawText.trim()) {
      return res.status(400).json({ error: 'Missing rawText to import' });
    }

    let extractedBlocks = [];
    let conversationsParsed = 1;

    if (sourceFormat === 'markdown') {
      extractedBlocks = [rawText.trim()];
    } else {
      try {
        const parsed = JSON.parse(rawText);
        if (Array.isArray(parsed)) {
          conversationsParsed = parsed.length;
          for (const item of parsed.slice(0, 60)) {
            if (sourceFormat === 'gemini') {
              const title = item.title || item.header || 'Gemini Activity';
              const body = item.subtitles?.map((s) => s.name).join(' ') || item.description || '';
              if ((title + body).length > 35) extractedBlocks.push(`### ${title}\n${body}`);
            } else if (sourceFormat === 'claude') {
              const cname = item.name || 'Claude Chat';
              const msgs = (item.chat_messages || [])
                .map((m) => `${m.sender || 'user'}: ${String(m.text || '').slice(0, 1200)}`)
                .join('\n');
              if (msgs.length > 40) extractedBlocks.push(`### ${cname}\n${msgs}`);
            } else {
              const cname = item.title || 'ChatGPT Thread';
              extractedBlocks.push(`### ${cname}\n${JSON.stringify(item.mapping || {}).slice(0, 2000)}`);
            }
          }
        } else {
          extractedBlocks = [JSON.stringify(parsed, null, 2).slice(0, 40000)];
        }
      } catch {
        extractedBlocks = [rawText.trim()];
      }
    }

    const combined = extractedBlocks.join('\n\n').slice(0, 45000);
    let finalContent = combined;
    let distilled = false;

    if (distillWithAi && GEMINI_API_KEY && combined.length > 200) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          GEMINI_MODEL
        )}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
        const dRes = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `Distill the following imported ${sourceFormat} chat history for project "${project}". Strip all casual banter, greetings, and dead-end debugging. Output ONLY clean, structured markdown sections: (1) Locked Decisions & Architecture, (2) Brand & Design Canons, (3) Active Constraints, (4) Open Items.\n\n${combined.slice(0, 30000)}`,
                  },
                ],
              },
            ],
          }),
        });
        if (dRes.ok) {
          const dJson = await dRes.json();
          const distilledText = (dJson?.candidates?.[0]?.content?.parts || [])
            .map((p) => p.text || '')
            .join('\n')
            .trim();
          if (distilledText.length > 60) {
            finalContent = distilledText;
            distilled = true;
          }
        }
      } catch {
        // Fallback to raw extracted blocks
      }
    }

    const saved = await saveWarmMemoryFromChat(
      user.email,
      project,
      `Imported (${sourceFormat}): ${filename}`,
      finalContent,
      ['imported', sourceFormat, project]
    );

    res.json({
      ok: true,
      project,
      sourceFormat,
      conversationsParsed,
      chunksIndexed: saved.chunksIndexed,
      distilled,
      summaryPreview: finalContent.slice(0, 350),
    });
  } catch (err) {
    res.status(500).json({ error: 'Memory import failed', detail: err.message });
  }
});


// ============================================================================
// Stage 5A (v2.9.0): Agent Guardrails, Kill Switch, Secret Scan & Factory API
// ============================================================================

const DEFAULT_TOOL_POLICY = {
  readMemoryAndRepo: 'ALLOW',
  dispatchWorker: 'ALLOW',
  commitAgentBranch: 'ALLOW',
  pushMainBranch: 'DENY',
};

const SECRET_PATTERNS = [
  { name: 'GitHub Classic PAT', re: /ghp_[A-Za-z0-9]{20,}/ },
  { name: 'GitHub Fine-Grained PAT', re: /github_pat_[A-Za-z0-9_]{20,}/ },
  { name: 'Google API Key', re: /AIzaSy[A-Za-z0-9_-]{20,}/ },
  { name: 'OpenRouter API Key', re: /sk-or-v1-[A-Za-z0-9]{20,}/ },
  { name: 'Anthropic API Key', re: /sk-ant-[A-Za-z0-9_-]{20,}/ },
  { name: 'AWS Access Key', re: /AKIA[0-9A-Z]{16}/ },
  { name: 'Private Key Block', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
];

function scanForSecrets(text) {
  const s = String(text || '');
  const hits = [];
  for (const p of SECRET_PATTERNS) {
    if (p.re.test(s)) hits.push(p.name);
  }
  return hits;
}

async function logAuditEvent(email, action, status, detail) {
  try {
    const id = `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    await db.collection(AUDIT_COL).doc(id).set({
      id,
      owner: email,
      action,
      status,
      detail: String(detail || '').slice(0, 400),
      createdAt: new Date().toISOString(),
    });
  } catch {
    // Non-blocking audit log
  }
}

async function getUserControls(email) {
  const docId = getWorkspaceDocId(email);
  const snap = await db.collection(CONTROLS_COL).doc(docId).get();
  if (!snap.exists) {
    return {
      stopAll: false,
      stopReason: '',
      updatedAt: null,
      policy: { ...DEFAULT_TOOL_POLICY },
      agentOverrides: {},
      projectOverrides: {},
      autoHealOnFailure: false,
      autoHealMaxRetries: 3,
    };
  }
  const d = snap.data() || {};
  return {
    stopAll: Boolean(d.stopAll),
    stopReason: d.stopReason || '',
    updatedAt: d.updatedAt || null,
    policy: { ...DEFAULT_TOOL_POLICY, ...(d.policy || {}), pushMainBranch: 'DENY' },
    agentOverrides: d.agentOverrides || {},
    projectOverrides: d.projectOverrides || {},
    autoHealOnFailure: Boolean(d.autoHealOnFailure),
    autoHealMaxRetries: Math.max(1, Math.min(3, Number(d.autoHealMaxRetries) || 3)),
  };
}

app.get('/api/guardrails/status', async (req, res) => {
  try {
    const user = getIapUser(req);
    const ctrl = await getUserControls(user.email);
    res.json({
      ok: true,
      ...ctrl,
      secretScannerEnabled: true,
      branchOnlyEnforced: true,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load guardrails', detail: err.message });
  }
});

app.post('/api/guardrails/stop', async (req, res) => {
  try {
    const user = getIapUser(req);
    const stopAll = Boolean(req.body?.stopAll);
    const stopReason = String(req.body?.reason || '').slice(0, 200);
    const updatedAt = new Date().toISOString();
    const docId = getWorkspaceDocId(user.email);
    await db.collection(CONTROLS_COL).doc(docId).set(
      { owner: user.email, stopAll, stopReason, updatedAt },
      { merge: true }
    );
    await logAuditEvent(
      user.email,
      stopAll ? 'KILL_SWITCH_ENGAGED' : 'KILL_SWITCH_RELEASED',
      stopAll ? 'BLOCKED' : 'INFO',
      stopReason || (stopAll ? 'Emergency stop enabled' : 'Operations resumed')
    );
    const ctrl = await getUserControls(user.email);
    res.json({ ok: true, ...ctrl, secretScannerEnabled: true, branchOnlyEnforced: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to toggle kill switch', detail: err.message });
  }
});

app.post('/api/guardrails/policy', async (req, res) => {
  try {
    const user = getIapUser(req);
    const incoming = req.body?.policy || {};
    const scope = String(req.body?.scope || 'global');
    const scopeKey = String(req.body?.scopeKey || '').trim();
    const ctrl = await getUserControls(user.email);
    const updatedAt = new Date().toISOString();
    const docRef = db.collection(CONTROLS_COL).doc(getWorkspaceDocId(user.email));

    const cleanPatch = {
      ...(incoming.readMemoryAndRepo ? { readMemoryAndRepo: incoming.readMemoryAndRepo } : {}),
      ...(incoming.dispatchWorker ? { dispatchWorker: incoming.dispatchWorker } : {}),
      ...(incoming.commitAgentBranch ? { commitAgentBranch: incoming.commitAgentBranch } : {}),
      pushMainBranch: 'DENY',
    };

    if (scope === 'agent' && scopeKey) {
      const nextAgents = {
        ...(ctrl.agentOverrides || {}),
        [scopeKey]: { ...(ctrl.agentOverrides?.[scopeKey] || {}), ...cleanPatch },
      };
      await docRef.set({ owner: user.email, agentOverrides: nextAgents, updatedAt }, { merge: true });
      await logAuditEvent(user.email, 'POLICY_AGENT_OVERRIDE', 'INFO', `${scopeKey}: ${JSON.stringify(cleanPatch)}`);
    } else if (scope === 'project' && scopeKey) {
      const nextProjects = {
        ...(ctrl.projectOverrides || {}),
        [scopeKey]: { ...(ctrl.projectOverrides?.[scopeKey] || {}), ...cleanPatch },
      };
      await docRef.set({ owner: user.email, projectOverrides: nextProjects, updatedAt }, { merge: true });
      await logAuditEvent(user.email, 'POLICY_PROJECT_OVERRIDE', 'INFO', `${scopeKey}: ${JSON.stringify(cleanPatch)}`);
    } else {
      const merged = { ...ctrl.policy, ...cleanPatch, pushMainBranch: 'DENY' };
      await docRef.set({ owner: user.email, policy: merged, updatedAt }, { merge: true });
      await logAuditEvent(user.email, 'POLICY_GLOBAL_UPDATED', 'INFO', JSON.stringify(merged));
    }

    const fresh = await getUserControls(user.email);
    res.json({
      ok: true,
      ...fresh,
      secretScannerEnabled: true,
      branchOnlyEnforced: true,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update policy', detail: err.message });
  }
});

app.get('/api/guardrails/audit', async (req, res) => {
  try {
    const user = getIapUser(req);
    const snap = await db
      .collection(AUDIT_COL)
      .where('owner', '==', user.email)
      .limit(40)
      .get();
    const entries = snap.docs
      .map((d) => d.data())
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    res.json({ ok: true, entries });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load audit log', detail: err.message });
  }
});


// ===========================================================================
// v3.5.0 — Google Drive Artifact Library (OAuth 2.0 + Scoped Roots)
// ===========================================================================
function getPublicBaseUrl(req) {
  const configured = (process.env.YANTRA_COMMAND_PUBLIC_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  const proto = String(req.header('x-forwarded-proto') || req.protocol || 'https').split(',')[0].trim();
  const host = String(req.header('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  return `${proto}://${host}`;
}

function getDriveRedirectUri(req) {
  return `${getPublicBaseUrl(req)}/api/drive/oauth/callback`;
}

async function getStoredDriveTokenRecord(email) {
  const profile = await resolveUserProfile(email);
  const snap = await db.collection(DRIVE_TOKENS_COL).doc(profile.profileId).get();
  if (snap.exists) {
    return { profile, record: snap.data() || null };
  }
  return { profile, record: null };
}

async function refreshGoogleAccessToken(refreshToken) {
  if (!GOOGLE_OAUTH_CLIENT_ID || !GOOGLE_OAUTH_CLIENT_SECRET) {
    throw new Error('GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET must be set on Cloud Run.');
  }
  const params = new URLSearchParams({
    client_id: GOOGLE_OAUTH_CLIENT_ID,
    client_secret: GOOGLE_OAUTH_CLIENT_SECRET,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  });
  const resp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });
  const data = await resp.json();
  if (!resp.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || `OAuth token refresh failed (${resp.status})`);
  }
  return {
    accessToken: String(data.access_token),
    expiresAt: Date.now() + Math.max(60, Number(data.expires_in || 3500) - 90) * 1000,
  };
}

async function getValidDriveAccessToken(email) {
  const { profile, record } = await getStoredDriveTokenRecord(email);
  if (record && record.accessToken && Number(record.expiresAt || 0) > Date.now() + 30000) {
    return record.accessToken;
  }
  const refreshToken = (record && record.refreshToken) || GOOGLE_DRIVE_REFRESH_TOKEN;
  if (!refreshToken) {
    throw new Error('Google Drive is not connected yet. Open Drive in Command and click Connect Google Drive.');
  }
  const refreshed = await refreshGoogleAccessToken(refreshToken);
  await db.collection(DRIVE_TOKENS_COL).doc(profile.profileId).set(
    {
      profileId: profile.profileId,
      ownerEmail: profile.loginEmail,
      accessToken: refreshed.accessToken,
      refreshToken,
      expiresAt: refreshed.expiresAt,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
  return refreshed.accessToken;
}

function resolveDriveRootId(rootKey) {
  return rootKey === 'working' ? DRIVE_WORKING_ROOT_ID : DRIVE_WORKSPACE_ROOT_ID;
}

async function listDriveFolderItems(accessToken, folderId, maxResults = 50) {
  const safeId = String(folderId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) throw new Error('Missing folderId');
  const q = `'${safeId}' in parents and trashed = false`;
  const qs = new URLSearchParams({
    q,
    pageSize: String(Math.min(100, Math.max(1, Number(maxResults) || 50))),
    orderBy: 'folder,name',
    fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink)',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });
  const resp = await fetch(`https://www.googleapis.com/drive/v3/files?${qs.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(data?.error?.message || `Drive list failed (HTTP ${resp.status})`);
  }
  return (data.files || []).map((f) => ({
    id: f.id,
    name: f.name,
    mimeType: f.mimeType,
    isFolder: f.mimeType === 'application/vnd.google-apps.folder',
    size: f.size ? Number(f.size) : null,
    modifiedTime: f.modifiedTime || '',
    webViewLink: f.webViewLink || `https://drive.google.com/file/d/${f.id}/view`,
  }));
}

async function findOrCreateChildFolder(accessToken, parentId, folderName, createIfMissing = false) {
  const cleanName = String(folderName || '').trim().replace(/'/g, "\\'");
  if (!cleanName) return parentId;
  const q = `'${parentId}' in parents and name = '${cleanName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const qs = new URLSearchParams({
    q,
    pageSize: '5',
    fields: 'files(id,name)',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });
  const resp = await fetch(`https://www.googleapis.com/drive/v3/files?${qs.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(data?.error?.message || `Drive folder lookup failed (${resp.status})`);
  }
  if (Array.isArray(data.files) && data.files.length > 0) {
    return data.files[0].id;
  }
  if (!createIfMissing) {
    throw new Error(`Subfolder "${folderName}" not found in Google Drive.`);
  }
  const createResp = await fetch('https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id,name', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: folderName.trim(),
      mimeType: 'application/vnd.google-apps.folder',
      parents: [parentId],
    }),
  });
  const created = await createResp.json();
  if (!createResp.ok || !created.id) {
    throw new Error(created?.error?.message || `Failed to create Drive folder "${folderName}"`);
  }
  return created.id;
}

async function resolveDriveSubpath(accessToken, rootId, subpath = '', createIfMissing = false) {
  const parts = String(subpath || '')
    .split('/')
    .map((p) => p.trim())
    .filter((p) => p && p !== '.' && p !== '..');
  let currentId = rootId;
  for (const segment of parts) {
    currentId = await findOrCreateChildFolder(accessToken, currentId, segment, createIfMissing);
  }
  return currentId;
}

async function uploadTextFileToDrive(accessToken, folderId, filename, content, mimeType = 'text/markdown') {
  const safeName = String(filename || 'deliverable.md').replace(/[\\/]/g, '-').trim() || 'deliverable.md';
  const escaped = safeName.replace(/'/g, "\\'");
  const q = `'${folderId}' in parents and name = '${escaped}' and trashed = false`;
  const checkQs = new URLSearchParams({
    q,
    pageSize: '2',
    fields: 'files(id,name,webViewLink)',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });
  const checkResp = await fetch(`https://www.googleapis.com/drive/v3/files?${checkQs.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const checkData = await checkResp.json();
  const existingId = Array.isArray(checkData.files) && checkData.files.length > 0 ? checkData.files[0].id : null;

  const boundary = `yantra_drive_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const metadata = existingId ? { name: safeName, mimeType } : { name: safeName, mimeType, parents: [folderId] };
  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${mimeType}; charset=UTF-8\r\n\r\n` +
    `${String(content || '')}\r\n` +
    `--${boundary}--`;

  const uploadUrl = existingId
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingId)}?uploadType=multipart&supportsAllDrives=true&fields=id,name,mimeType,modifiedTime,webViewLink`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,mimeType,modifiedTime,webViewLink`;

  const uploadResp = await fetch(uploadUrl, {
    method: existingId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });
  const uploaded = await uploadResp.json();
  if (!uploadResp.ok || !uploaded.id) {
    throw new Error(uploaded?.error?.message || `Drive upload failed (HTTP ${uploadResp.status})`);
  }
  return {
    ok: true,
    updated: Boolean(existingId),
    id: uploaded.id,
    name: uploaded.name,
    mimeType: uploaded.mimeType,
    modifiedTime: uploaded.modifiedTime || new Date().toISOString(),
    webViewLink: uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
  };
}

app.get('/api/drive/status', async (req, res) => {
  try {
    const user = getIapUser(req);
    const { record } = await getStoredDriveTokenRecord(user.email);
    const oauthConfigured = Boolean(GOOGLE_OAUTH_CLIENT_ID && GOOGLE_OAUTH_CLIENT_SECRET);
    const connected = Boolean((record && record.refreshToken) || GOOGLE_DRIVE_REFRESH_TOKEN);
    res.json({
      ok: true,
      oauthConfigured,
      connected,
      connectedEmail: (record && record.ownerEmail) || (connected ? user.email : ''),
      redirectUri: getDriveRedirectUri(req),
      roots: {
        workspace: { label: 'Sutra_Workspace', mode: 'read-write', configured: Boolean(DRIVE_WORKSPACE_ROOT_ID) },
        working: { label: 'Sutra Projects Working Files', mode: 'read-only', configured: Boolean(DRIVE_WORKING_ROOT_ID) },
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to inspect Drive status', detail: err.message });
  }
});

app.get('/api/drive/auth-url', async (req, res) => {
  try {
    if (!GOOGLE_OAUTH_CLIENT_ID || !GOOGLE_OAUTH_CLIENT_SECRET) {
      return res.status(400).json({
        error: 'Google OAuth Client not configured',
        detail: 'Add GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET to Cloud Run env vars first.',
        redirectUri: getDriveRedirectUri(req),
      });
    }
    const user = getIapUser(req);
    const profile = await resolveUserProfile(user.email);
    const state = Buffer.from(JSON.stringify({ profileId: profile.profileId, ts: Date.now() })).toString('base64url');
    const qs = new URLSearchParams({
      client_id: GOOGLE_OAUTH_CLIENT_ID,
      redirect_uri: getDriveRedirectUri(req),
      response_type: 'code',
      scope: DRIVE_SCOPE,
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: 'true',
      state,
    });
    res.json({ ok: true, authUrl: `https://accounts.google.com/o/oauth2/v2/auth?${qs.toString()}` });
  } catch (err) {
    res.status(500).json({ error: 'Failed to build OAuth URL', detail: err.message });
  }
});

app.get('/api/drive/oauth/callback', async (req, res) => {
  try {
    const code = String(req.query.code || '').trim();
    const errParam = String(req.query.error || '').trim();
    if (errParam) {
      return res.redirect(`/?drive=error&reason=${encodeURIComponent(errParam)}`);
    }
    if (!code) {
      return res.status(400).send('Missing OAuth authorization code.');
    }
    const user = getIapUser(req);
    const profile = await resolveUserProfile(user.email);
    const params = new URLSearchParams({
      code,
      client_id: GOOGLE_OAUTH_CLIENT_ID,
      client_secret: GOOGLE_OAUTH_CLIENT_SECRET,
      redirect_uri: getDriveRedirectUri(req),
      grant_type: 'authorization_code',
    });
    const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });
    const tokenData = await tokenResp.json();
    if (!tokenResp.ok || !tokenData.access_token) {
      return res.redirect(`/?drive=error&reason=${encodeURIComponent(tokenData.error_description || tokenData.error || 'token_exchange_failed')}`);
    }
    const existingSnap = await db.collection(DRIVE_TOKENS_COL).doc(profile.profileId).get();
    const prevRefresh = existingSnap.exists ? existingSnap.data()?.refreshToken : '';
    const refreshToken = String(tokenData.refresh_token || prevRefresh || '');
    await db.collection(DRIVE_TOKENS_COL).doc(profile.profileId).set(
      {
        profileId: profile.profileId,
        ownerEmail: profile.loginEmail,
        accessToken: String(tokenData.access_token),
        refreshToken,
        expiresAt: Date.now() + Math.max(60, Number(tokenData.expires_in || 3500) - 90) * 1000,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    await logAuditEvent(user.email, 'DRIVE_OAUTH_CONNECTED', 'ALLOWED', `${profile.profileId}`);
    return res.redirect('/?drive=connected');
  } catch (err) {
    return res.redirect(`/?drive=error&reason=${encodeURIComponent(err.message || 'callback_failed')}`);
  }
});

app.post('/api/drive/disconnect', async (req, res) => {
  try {
    const user = getIapUser(req);
    const profile = await resolveUserProfile(user.email);
    await db.collection(DRIVE_TOKENS_COL).doc(profile.profileId).delete();
    await logAuditEvent(user.email, 'DRIVE_DISCONNECTED', 'ALLOWED', profile.profileId);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to disconnect Drive', detail: err.message });
  }
});

app.get('/api/drive/list', async (req, res) => {
  try {
    const user = getIapUser(req);
    const root = String(req.query.root || 'workspace') === 'working' ? 'working' : 'workspace';
    const subpath = String(req.query.subpath || '').trim();
    const explicitFolderId = String(req.query.folderId || '').trim();
    const accessToken = await getValidDriveAccessToken(user.email);
    const targetFolderId = explicitFolderId || (await resolveDriveSubpath(accessToken, resolveDriveRootId(root), subpath, false));
    const items = await listDriveFolderItems(accessToken, targetFolderId, 50);
    res.json({ ok: true, root, subpath, folderId: targetFolderId, count: items.length, items });
  } catch (err) {
    res.status(500).json({ error: 'Failed to list Drive folder', detail: err.message });
  }
});

app.post('/api/drive/audit-working', async (req, res) => {
  try {
    const user = getIapUser(req);
    const accessToken = await getValidDriveAccessToken(user.email);

    // Strictly read-only 2-level inventory of Sutra Projects Working Files
    const topItems = await listDriveFolderItems(accessToken, DRIVE_WORKING_ROOT_ID, 60);
    const inventoryLines = [];
    let totalItems = 0;

    for (const item of topItems) {
      totalItems += 1;
      const mod = item.modifiedTime ? item.modifiedTime.slice(0, 10) : 'unknown';
      const kind = item.isFolder ? '[FOLDER]' : '[FILE]';
      inventoryLines.push(`- ${kind} ${item.name} (modified: ${mod})`);

      if (item.isFolder && totalItems < 200) {
        try {
          const children = await listDriveFolderItems(accessToken, item.id, 30);
          for (const child of children) {
            totalItems += 1;
            const cMod = child.modifiedTime ? child.modifiedTime.slice(0, 10) : 'unknown';
            const cKind = child.isFolder ? '[FOLDER]' : '[FILE]';
            inventoryLines.push(`  - ${cKind} ${child.name} (modified: ${cMod})`);
          }
        } catch (subErr) {
          inventoryLines.push(`  - [UNREADABLE] ${subErr.message}`);
        }
      }
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const inventoryBlock = inventoryLines.length > 0 ? inventoryLines.join('\n') : '(Folder is currently empty.)';

    let reportMd = '';
    if (GEMINI_API_KEY && inventoryLines.length > 0) {
      const prompt = [
        'You are Yantra Command running a strictly READ-ONLY audit of the legacy staging folder "Sutra Projects Working Files".',
        'Produce a crisp, actionable Markdown report with these exact sections:',
        '1. **Executive Summary** (total items scanned, overall clutter assessment)',
        '2. **Move to Sutra_Workspace** (specific files/folders worth migrating, with exact target path under 01_Brand_Assets, 02_Sutra_CMS/{sutra-hub,saamya,vayga,yantra,akrti,medhava-ai,anchor}, or 03_Artifacts_Library)',
        '3. **Keep in Archive / Staging** (reference items to park in 99_Archive)',
        '4. **Safe to Prune / Delete** (duplicates, old build zips, superseded drafts)',
        '5. **Raw Scanned Tree** (brief grouped reference)',
        '',
        'Inventory (2 levels deep):',
        inventoryBlock,
      ].join('\n');

      const gRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
          }),
        }
      );
      const gData = await gRes.json();
      if (gRes.ok) {
        reportMd =
          gData?.candidates?.[0]?.content?.parts
            ?.map((p) => p.text || '')
            .join('\n')
            .trim() || '';
      }
    }

    if (!reportMd) {
      reportMd = `# Working Files Read-Only Audit (${todayIso})\n\nScanned **${totalItems}** item(s) across **Sutra Projects Working Files**.\n\n## Scanned Inventory\n\n${inventoryBlock}\n`;
    }

    const filename = `working-files-audit-${todayIso}.md`;
    const targetFolderId = await resolveDriveSubpath(accessToken, DRIVE_WORKSPACE_ROOT_ID, '00_Inbox', true);
    const uploaded = await uploadTextFileToDrive(accessToken, targetFolderId, filename, reportMd, 'text/markdown');

    await saveWarmMemoryFromChat(
      user.email,
      'sutra-intranet',
      `Working Files Audit (${todayIso})`,
      reportMd,
      ['drive-audit', 'working-files', 'cleanup']
    );

    await logAuditEvent(user.email, 'DRIVE_AUDIT_WORKING', 'ALLOWED', `${totalItems} items -> 00_Inbox/${uploaded.name}`);
    return res.json({
      ok: true,
      itemsScanned: totalItems,
      filename: uploaded.name,
      subpath: '00_Inbox',
      webViewLink: uploaded.webViewLink,
      preview: reportMd.slice(0, 600),
    });
  } catch (err) {
    console.error('[POST /api/drive/audit-working] Error:', err.message);
    return res.status(500).json({ error: 'Failed to audit Working Files', detail: err.message });
  }
});

app.post('/api/drive/upload', async (req, res) => {
  try {
    const user = getIapUser(req);
    const { subpath = '03_Artifacts_Library', filename = 'deliverable.md', content = '', mimeType = 'text/markdown' } = req.body || {};
    if (!String(content || '').trim()) {
      return res.status(400).json({ error: 'Missing content to upload' });
    }
    const accessToken = await getValidDriveAccessToken(user.email);
    const targetFolderId = await resolveDriveSubpath(accessToken, DRIVE_WORKSPACE_ROOT_ID, subpath, true);
    const uploaded = await uploadTextFileToDrive(accessToken, targetFolderId, filename, content, mimeType);
    await logAuditEvent(user.email, 'DRIVE_UPLOAD', 'ALLOWED', `${subpath}/${uploaded.name}`);
    res.json(uploaded);
  } catch (err) {
    res.status(500).json({ error: 'Failed to upload file to Drive', detail: err.message });
  }
});

app.get('/api/profile', async (req, res) => {
  try {
    const user = getIapUser(req);
    const profile = await resolveUserProfile(user.email);
    res.json({ ok: true, profile });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load profile', detail: err.message });
  }
});

app.put('/api/profile', async (req, res) => {
  try {
    const user = getIapUser(req);
    const existing = await resolveUserProfile(user.email);
    const body = req.body || {};
    const updated = {
      ...existing,
      displayName: String(body.displayName ?? existing.displayName).trim().slice(0, 80) || existing.displayName,
      contactEmail: String(body.contactEmail ?? existing.contactEmail).trim().slice(0, 120) || existing.loginEmail,
      gitAuthorName: String(body.gitAuthorName ?? existing.gitAuthorName).trim().slice(0, 80) || existing.displayName,
      gitAuthorEmail: String(body.gitAuthorEmail ?? existing.gitAuthorEmail).trim().slice(0, 120) || existing.loginEmail,
      defaultProject: String(body.defaultProject ?? existing.defaultProject).trim().slice(0, 60) || 'sutra-intranet',
      defaultBucket: body.defaultBucket === 'openrouter' ? 'openrouter' : 'ultra',
      updatedAt: new Date().toISOString(),
    };
    await db.collection(PROFILES_COL).doc(existing.profileId).set(updated, { merge: true });
    await logAuditEvent(user.email, 'PROFILE_UPDATED', 'ALLOWED', `${existing.profileId} (${updated.displayName})`);
    res.json({ ok: true, profile: updated });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update profile', detail: err.message });
  }
});

app.get('/api/factory/tickets', async (req, res) => {
  try {
    const user = getIapUser(req);
    const project = String(req.query.project || '').trim();
    const includeArchived = String(req.query.includeArchived || '').toLowerCase() === 'true';
    const snap = await db
      .collection(TICKETS_COL)
      .where('owner', '==', user.email)
      .limit(80)
      .get();
    let tickets = snap.docs
      .map((d) => d.data())
      .filter((t) => includeArchived || !t.archived)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    if (project) {
      tickets = tickets.filter((t) => t.project === project);
    }
    res.json({ ok: true, tickets });
  } catch (err) {
    res.status(500).json({ error: 'Failed to list tickets', detail: err.message });
  }
});

app.post('/api/factory/tickets/prune', async (req, res) => {
  try {
    const user = getIapUser(req);
    const mode = String(req.body?.mode || 'finished').trim();
    const ticketId = String(req.body?.ticketId || '').trim();
    const now = new Date().toISOString();

    if (mode === 'single' && ticketId) {
      await db.collection(TICKETS_COL).doc(ticketId).set({ archived: true, archivedAt: now }, { merge: true });
      return res.json({ ok: true, prunedCount: 1 });
    }

    const snap = await db.collection(TICKETS_COL).where('owner', '==', user.email).limit(100).get();
    const toArchive = snap.docs.filter((d) => {
      const data = d.data();
      if (data.archived) return false;
      const st = String(data.status || '').toLowerCase();
      return ['passed', 'parked', 'completed', 'failed'].includes(st);
    });
    await Promise.all(
      toArchive.map((d) => d.ref.set({ archived: true, archivedAt: now }, { merge: true }))
    );
    res.json({ ok: true, prunedCount: toArchive.length });
  } catch (err) {
    res.status(500).json({ error: 'Failed to archive tickets', detail: err.message });
  }
});

app.post('/api/factory/tickets', async (req, res) => {
  try {
    const user = getIapUser(req);
    const { project = 'general', title = '', outcome = '', constraints = '', verify = '', budget = '', providerBucket = 'ultra' } = req.body || {};
    const missing = [];
    if (!String(title).trim()) missing.push('title');
    if (!String(outcome).trim()) missing.push('outcome');
    if (!String(constraints).trim()) missing.push('constraints');
    if (!String(verify).trim()) missing.push('verify');
    if (!String(budget).trim()) missing.push('budget');
    if (missing.length > 0) {
      await logAuditEvent(user.email, 'TICKET_REJECTED', 'BLOCKED', `Missing fields: ${missing.join(', ')}`);
      return res.status(400).json({ error: `4-Field Ticket Contract violation: missing ${missing.join(', ')}` });
    }

    const ticketId = `T-${Date.now().toString().slice(-5)}`;
    const ticket = {
      ticketId,
      owner: user.email,
      project: String(project).trim() || 'general',
      title: String(title).trim(),
      outcome: String(outcome).trim(),
      constraints: String(constraints).trim(),
      verify: String(verify).trim(),
      budget: String(budget).trim(),
      providerBucket: providerBucket === 'openrouter' ? 'openrouter' : 'ultra',
      status: 'queued',
      createdAt: new Date().toISOString(),
    };
    await db.collection(TICKETS_COL).doc(ticketId).set(ticket);
    await logAuditEvent(user.email, 'TICKET_CREATED', 'ALLOWED', `${ticketId} (${ticket.project}): ${ticket.title}`);
    res.status(201).json({ ok: true, ticket });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create ticket', detail: err.message });
  }
});

app.post('/api/factory/review', async (req, res) => {
  try {
    const user = getIapUser(req);
    const ctrl = await getUserControls(user.email);
    if (ctrl.stopAll) {
      return res.status(423).json({ error: 'STOP kill switch is active. Release it in Guardrails to run reviews.' });
    }
    const { ticketSummary = '', diffText = '' } = req.body || {};
    if (!String(ticketSummary).trim() || !String(diffText).trim()) {
      return res.status(400).json({ error: 'Both ticketSummary and diffText are required.' });
    }
    const secretHits = scanForSecrets(diffText);
    if (secretHits.length > 0) {
      await logAuditEvent(user.email, 'REVIEW_SECRET_BLOCKED', 'BLOCKED', `Secrets detected: ${secretHits.join(', ')}`);
      return res.json({
        ok: true,
        verdict: 'FAIL',
        model: 'control-plane-scanner',
        findings: `FAIL\nPre-commit secret scanner detected raw credentials: ${secretHits.join(', ')}. Remove secrets before merging.`,
      });
    }
    if (!GEMINI_API_KEY) {
      return res.status(400).json({ error: 'GEMINI_API_KEY is not configured on Cloud Run.' });
    }
    const prompt = `You are a fresh-context code reviewer. You did NOT write this change and have zero access to the worker's reasoning.
Ticket:
${String(ticketSummary).slice(0, 3000)}

Diff / Output:
${String(diffText).slice(0, 20000)}

Answer one question: what would someone relying on this change implement or test wrongly?
Check: constraints respected, no tests weakened or deleted, no unrelated edits, no hardcoded secrets.
Reply strictly starting with PASS or FAIL on line 1, followed by at most 5 concise file:line items.`;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      GEMINI_MODEL
    )}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
    const apiRes = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }] }),
    });
    if (!apiRes.ok) {
      const errTxt = await apiRes.text();
      throw new Error(`Reviewer API ${apiRes.status}: ${errTxt.slice(0, 200)}`);
    }
    const data = await apiRes.json();
    const findings = (data?.candidates?.[0]?.content?.parts || [])
      .map((p) => p.text || '')
      .join('\n')
      .trim();
    const verdict = /^PASS\b/i.test(findings) ? 'PASS' : 'FAIL';
    await logAuditEvent(user.email, 'FRESH_REVIEW', verdict === 'PASS' ? 'ALLOWED' : 'BLOCKED', `Verdict: ${verdict}`);
    res.json({ ok: true, verdict, model: GEMINI_MODEL, findings });
  } catch (err) {
    res.status(500).json({ error: 'Fresh reviewer failed', detail: err.message });
  }
});


// ============================================================================
// Stage 5B (v3.0.0): MCP Tool Bridge, Sandboxed Hermes Runner & Morning Report
// ============================================================================

async function triggerHermesCloudRunJob(runId, ticketId, projectSlug, providerBucket = 'ultra', ownerEmail = '', profileId = '') {
  const projectId = await resolveGcpProjectId();
  if (!projectId) {
    return { ok: false, executionName: null, notice: 'GCP_PROJECT_ID not resolved; run recorded in Firestore.' };
  }
  const token = await getGcpAccessToken();
  const url = `https://run.googleapis.com/v2/projects/${encodeURIComponent(projectId)}/locations/${encodeURIComponent(CLOUD_RUN_REGION)}/jobs/${encodeURIComponent(HERMES_JOB_NAME)}:run`;

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      overrides: {
        containerOverrides: [
          {
            env: [
              { name: 'YANTRA_HERMES_RUN_ID', value: runId },
              { name: 'YANTRA_TICKET_ID', value: ticketId },
              { name: 'YANTRA_PROJECT', value: projectSlug },
              { name: 'YANTRA_PROVIDER_BUCKET', value: providerBucket || 'ultra' },
              ...(ownerEmail ? [{ name: 'YANTRA_OWNER_EMAIL', value: ownerEmail }] : []),
              ...(profileId ? [{ name: 'YANTRA_PROFILE_ID', value: profileId }] : []),
            ],
          },
        ],
      },
    }),
  });
  if (!res.ok) {
    const errTxt = await res.text();
    return {
      ok: false,
      executionName: null,
      notice: `Hermes job "${HERMES_JOB_NAME}" not deployed yet or returned HTTP ${res.status}. Run queued in Firestore.`,
      detail: errTxt.slice(0, 200),
    };
  }
  const data = await res.json();
  return { ok: true, executionName: data?.metadata?.name || data?.name || null };
}

function authorizeMcpRequest(req) {
  const headerToken = String(req.header('x-yantra-mcp-token') || '').trim();
  if (YANTRA_MCP_TOKEN && headerToken && headerToken === YANTRA_MCP_TOKEN) {
    return { authorized: true, email: req.header('x-yantra-owner-email') || getIapUser(req).email };
  }
  const iapUser = getIapUser(req);
  if (iapUser.authenticated) {
    return { authorized: true, email: iapUser.email };
  }
  return { authorized: false, email: '' };
}

app.get('/api/mcp/tools', (req, res) => {
  const auth = authorizeMcpRequest(req);
  if (!auth.authorized) return res.status(401).json({ error: 'Unauthorized MCP request' });
  res.json({
    ok: true,
    protocol: 'yantra-mcp-v1',
    tools: [
      { name: 'get_ticket', description: 'Fetch full 4-Field Ticket details by ticketId' },
      { name: 'search_warm_memory', description: 'Semantic cosine recall over Firestore Warm Memory (read-only)' },
      { name: 'save_warm_memory', description: 'Persist locked decisions/canons into Firestore Warm Memory' },
      { name: 'commit_to_agent_branch', description: 'Commit file to agent/* or night/* branch (secret-scanned, main hard-denied)' },
      { name: 'report_ticket_status', description: 'Update Hermes run status and NOTES.md parking summary' },
      { name: 'llm_complete', description: 'Brokered LLM completion via Ultra Bucket (Gemini) or OpenRouter (zero raw keys in Hermes)' },
      { name: 'list_drive_folder', description: 'List files/folders inside Sutra_Workspace or read-only Working Files' },
      { name: 'save_to_drive', description: 'Save Markdown/HTML/text artifact into Sutra_Workspace (read-only Working Files hard-denied)' },
      { name: 'run_python_worker', description: 'Chief Hermes only: dispatch stateless document/rendering script to yantra-python-worker' },
      { name: 'dispatch_sub_agent', description: 'Chief Hermes only: delegate Maker or Checker task to claude-runner (Claude Pro SDK) or goose-runner (AAIF Goose)' },
    ],
  });
});

app.post('/api/mcp/call', async (req, res) => {
  try {
    const auth = authorizeMcpRequest(req);
    if (!auth.authorized) return res.status(401).json({ error: 'Unauthorized MCP request' });

    const headerProfileId = String(req.header('x-yantra-profile-id') || '').trim();
    if (headerProfileId) {
      const resolvedEmail = await resolveProfileEmailById(headerProfileId);
      if (resolvedEmail) auth.email = resolvedEmail;
    }

    const { tool = '', args = {} } = req.body || {};

    if (tool === 'get_ticket') {
      const ticketId = String(args.ticketId || '').trim();
      if (!ticketId) return res.status(400).json({ ok: false, error: 'Missing ticketId' });
      const snap = await db.collection(TICKETS_COL).doc(ticketId).get();
      if (!snap.exists) return res.status(404).json({ ok: false, error: `Ticket ${ticketId} not found` });
      return res.json({ ok: true, ticket: snap.data() });
    }
    const ctrl = await getUserControls(auth.email);
    if (ctrl.stopAll && tool !== 'report_ticket_status') {
      await logAuditEvent(auth.email, `MCP_${tool}`, 'BLOCKED', 'Kill switch active');
      return res.status(423).json({ ok: false, error: 'Guardrail: STOP kill switch is active.' });
    }

    if (tool === 'search_warm_memory') {
      const hits = await recallWarmMemoryForChat(auth.email, args.project || 'general', args.query || '', 5);
      await logAuditEvent(auth.email, 'MCP_SEARCH_MEMORY', 'ALLOWED', `${args.project || 'general'} (${hits.length} hits)`);
      return res.json({
        ok: true,
        results: hits.map((h) => ({ title: h.title, content: h.content, tags: h.tags || [] })),
      });
    }

    if (tool === 'save_warm_memory') {
      const saved = await saveWarmMemoryFromChat(auth.email, args.project || 'general', args.title || 'Hermes Note', args.content || '', args.tags || ['hermes']);
      await logAuditEvent(auth.email, 'MCP_SAVE_MEMORY', 'ALLOWED', saved.title);
      return res.json({ ok: true, ...saved });
    }

    if (tool === 'commit_to_agent_branch') {
      const result = await commitFileToAgentBranch({
        userEmail: auth.email,
        repo: args.repo,
        branch: args.branch,
        path: args.path,
        content: args.content,
        message: args.message,
      });
      return res.json(result);
    }

    if (tool === 'llm_complete') {
      const bucket = args.bucket === 'openrouter' ? 'openrouter' : 'ultra';
      const prompt = String(args.prompt || '').trim();
      if (!prompt) return res.status(400).json({ ok: false, error: 'Missing prompt for llm_complete' });
      if (bucket === 'openrouter') {
        if (!OPENROUTER_API_KEY) return res.status(503).json({ ok: false, error: 'OPENROUTER_API_KEY not configured on Command.' });
        const model = String(args.model || 'google/gemini-2.5-flash').trim();
        const orRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${OPENROUTER_API_KEY}`,
            'HTTP-Referer': 'https://yantra-command.local',
            'X-Title': 'Yantra Command MCP Bridge',
          },
          body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }] }),
        });
        const orData = await orRes.json();
        if (!orRes.ok) return res.status(502).json({ ok: false, error: orData?.error?.message || `OpenRouter HTTP ${orRes.status}` });
        const text = orData?.choices?.[0]?.message?.content || '';
        await logAuditEvent(auth.email, 'MCP_LLM_OPENROUTER', 'ALLOWED', `${model} (${text.length} chars)`);
        return res.json({ ok: true, bucket: 'openrouter', model, text });
      } else {
        if (!GEMINI_API_KEY) return res.status(503).json({ ok: false, error: 'GEMINI_API_KEY not configured on Command.' });
        const model = String(args.model || GEMINI_MODEL).trim();
        const gRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }] }),
          }
        );
        const gData = await gRes.json();
        if (!gRes.ok) return res.status(502).json({ ok: false, error: gData?.error?.message || `Gemini HTTP ${gRes.status}` });
        const text = gData?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
        await logAuditEvent(auth.email, 'MCP_LLM_ULTRA', 'ALLOWED', `${model} (${text.length} chars)`);
        return res.json({ ok: true, bucket: 'ultra', model, text });
      }
    }

    if (tool === 'list_drive_folder') {
      const root = args.root === 'working' ? 'working' : 'workspace';
      const subpath = String(args.subpath || '').trim();
      const accessToken = await getValidDriveAccessToken(auth.email);
      const targetId = args.folderId
        ? String(args.folderId).trim()
        : await resolveDriveSubpath(accessToken, resolveDriveRootId(root), subpath, false);
      const items = await listDriveFolderItems(accessToken, targetId, Number(args.limit || 50));
      await logAuditEvent(auth.email, 'MCP_DRIVE_LIST', 'ALLOWED', `${root}/${subpath || '.'} (${items.length} items)`);
      return res.json({ ok: true, root, subpath, count: items.length, items });
    }

    if (tool === 'save_to_drive') {
      if (args.root === 'working') {
        await logAuditEvent(auth.email, 'MCP_DRIVE_SAVE', 'BLOCKED', 'Write attempt to read-only Working Files');
        return res.status(403).json({ ok: false, error: 'Guardrail: Working Files folder is strictly read-only.' });
      }
      const subpath = String(args.subpath || '03_Artifacts_Library').trim();
      const filename = String(args.filename || 'deliverable.md').trim();
      const content = String(args.content || '');
      const mimeType = String(args.mimeType || 'text/markdown').trim();
      if (!content.trim()) {
        return res.status(400).json({ ok: false, error: 'Missing content for save_to_drive' });
      }
      const accessToken = await getValidDriveAccessToken(auth.email);
      const targetId = await resolveDriveSubpath(accessToken, DRIVE_WORKSPACE_ROOT_ID, subpath, true);
      const uploaded = await uploadTextFileToDrive(accessToken, targetId, filename, content, mimeType);
      await logAuditEvent(auth.email, 'MCP_DRIVE_SAVE', 'ALLOWED', `${subpath}/${uploaded.name}`);
      return res.json(uploaded);
    }

    if (tool === 'run_python_worker') {
      const title = String(args.title || 'Hermes Document Build').trim();
      const script = String(args.script || '').trim();
      const project = String(args.project || 'general').trim();
      if (!script) return res.status(400).json({ ok: false, error: 'Missing script for run_python_worker' });
      const workerRes = await dispatchWorkerFromChat(auth.email, project, title, script);
      await logAuditEvent(auth.email, 'MCP_PYTHON_WORKER', workerRes.ok ? 'ALLOWED' : 'FAILED', `${workerRes.jobId}: ${title}`);
      return res.json(workerRes);
    }

    if (tool === 'dispatch_sub_agent') {
      const runner = String(args.runner || 'claude-runner').trim();
      const role = args.role === 'checker' ? 'checker' : 'maker';
      const parentRunId = String(args.parentRunId || '').trim();
      const ticketId = String(args.ticketId || '').trim();
      const prompt = String(args.prompt || '').trim();
      if (!['claude-runner', 'goose-runner'].includes(runner)) {
        return res.status(400).json({ ok: false, error: 'runner must be claude-runner or goose-runner' });
      }
      if (!prompt) {
        return res.status(400).json({ ok: false, error: 'Missing prompt for dispatch_sub_agent' });
      }
      const subRunId = `SUB-${Date.now().toString().slice(-6)}`;
      const now = new Date().toISOString();
      await db.collection(HERMES_RUNS_COL).doc(subRunId).set({
        runId: subRunId,
        parentRunId,
        ticketId,
        owner: auth.email,
        runner,
        role,
        bucket: runner === 'claude-runner' ? 'claude_pro' : 'openrouter',
        status: 'queued',
        notes: `Dispatched by Chief Hermes (${role.toUpperCase()})`,
        createdAt: now,
        updatedAt: now,
      });
      await logAuditEvent(auth.email, `MCP_SUBAGENT_${runner.toUpperCase()}`, 'ALLOWED', `${subRunId} (${role}) for ${ticketId || parentRunId}`);
      return res.json({ ok: true, subRunId, runner, role, status: 'queued' });
    }

    if (tool === 'report_ticket_status') {
      const { runId = '', ticketId = '', status = 'completed', notes = '' } = args;
      const now = new Date().toISOString();
      if (runId) {
        await db.collection(HERMES_RUNS_COL).doc(runId).set({ status, notes, updatedAt: now }, { merge: true });
      }
      if (ticketId) {
        const mapped = status === 'parked' ? 'parked' : status === 'completed' ? 'passed' : 'running';
        await db.collection(TICKETS_COL).doc(ticketId).set({ status: mapped, updatedAt: now }, { merge: true });
      }
      await logAuditEvent(auth.email, 'HERMES_REPORT', 'INFO', `${ticketId || runId} → ${status}`);
      return res.json({ ok: true, runId, ticketId, status });
    }

    return res.status(400).json({ ok: false, error: `Unknown MCP tool: ${tool}` });
  } catch (err) {
    res.status(500).json({ ok: false, error: 'MCP call failed', detail: err.message });
  }
});

app.get('/api/hermes/runs', async (req, res) => {
  try {
    const user = getIapUser(req);
    const snap = await db.collection(HERMES_RUNS_COL).where('owner', '==', user.email).limit(50).get();
    const runs = snap.docs
      .map((d) => d.data())
      .filter((r) => !r.archived)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    res.json({
      ok: true,
      hermesJobName: HERMES_JOB_NAME,
      mcpConfigured: Boolean(YANTRA_MCP_TOKEN),
      runs,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to list Hermes runs', detail: err.message });
  }
});

app.post('/api/hermes/runs/prune', async (req, res) => {
  try {
    const user = getIapUser(req);
    const mode = String(req.body?.mode || 'finished').trim();
    const runId = String(req.body?.runId || '').trim();
    const now = new Date().toISOString();

    if (mode === 'single' && runId) {
      await db.collection(HERMES_RUNS_COL).doc(runId).set({ archived: true, archivedAt: now }, { merge: true });
      return res.json({ ok: true, prunedCount: 1 });
    }

    const snap = await db.collection(HERMES_RUNS_COL).where('owner', '==', user.email).limit(100).get();
    const toArchive = snap.docs.filter((d) => {
      const data = d.data();
      if (data.archived) return false;
      const st = String(data.status || '').toLowerCase();
      return st !== 'running';
    });
    await Promise.all(
      toArchive.map((d) => d.ref.set({ archived: true, archivedAt: now }, { merge: true }))
    );
    res.json({ ok: true, prunedCount: toArchive.length });
  } catch (err) {
    res.status(500).json({ error: 'Failed to prune Hermes runs', detail: err.message });
  }
});

app.post('/api/hermes/run', async (req, res) => {
  try {
    const user = getIapUser(req);
    const ctrl = await getUserControls(user.email);
    if (ctrl.stopAll) {
      await logAuditEvent(user.email, 'HERMES_DISPATCH', 'BLOCKED', 'Kill switch active');
      return res.status(423).json({ error: 'Guardrail: STOP kill switch is active.' });
    }
    const { ticketId = '' } = req.body || {};
    if (!ticketId) return res.status(400).json({ error: 'Missing ticketId' });

    const tSnap = await db.collection(TICKETS_COL).doc(ticketId).get();
    if (!tSnap.exists) return res.status(404).json({ error: `Ticket ${ticketId} not found` });
    const ticket = tSnap.data();

    const runId = `hrm_${Date.now().toString().slice(-6)}`;
    const now = new Date().toISOString();
    const profile = await resolveUserProfile(user.email);
    const trigger = await triggerHermesCloudRunJob(runId, ticketId, ticket.project || 'general', ticket.providerBucket || 'ultra', user.email, profile.profileId);

    const runDoc = {
      runId,
      owner: user.email,
      ownerProfileId: profile.profileId,
      ticketId,
      project: ticket.project || 'general',
      title: ticket.title || ticketId,
      status: trigger.ok ? 'running' : 'queued',
      notes: trigger.ok ? `Triggered Cloud Run Job ${HERMES_JOB_NAME}` : (trigger.notice || 'Queued in Firestore'),
      executionName: trigger.executionName || null,
      createdAt: now,
      updatedAt: now,
    };

    await db.collection(HERMES_RUNS_COL).doc(runId).set(runDoc);
    await db.collection(TICKETS_COL).doc(ticketId).set({ status: 'running', updatedAt: now }, { merge: true });
    await logAuditEvent(user.email, 'HERMES_DISPATCH', 'ALLOWED', `${runId} for ${ticketId}`);

    res.status(202).json({ ok: true, run: runDoc, notice: trigger.notice });
  } catch (err) {
    res.status(500).json({ error: 'Failed to dispatch Hermes run', detail: err.message });
  }
});

app.post('/api/factory/morning-report', async (req, res) => {
  try {
    const user = getIapUser(req);
    const [tSnap, hSnap, wSnap, aSnap] = await Promise.all([
      db.collection(TICKETS_COL).where('owner', '==', user.email).limit(40).get(),
      db.collection(HERMES_RUNS_COL).where('owner', '==', user.email).limit(30).get(),
      db.collection(WORKER_JOBS_COL).where('owner', '==', user.email).limit(30).get(),
      db.collection(AUDIT_COL).where('owner', '==', user.email).limit(40).get(),
    ]);

    const tickets = tSnap.docs.map((d) => d.data());
    const runs = hSnap.docs.map((d) => d.data());
    const workers = wSnap.docs.map((d) => d.data());
    const audits = aSnap.docs.map((d) => d.data());

    const parked = tickets.filter((t) => t.status === 'parked');
    const passed = tickets.filter((t) => t.status === 'passed');
    const blocked = audits.filter((a) => a.status === 'BLOCKED');

    const lines = [
      `YANTRA COMMAND MORNING REPORT (${new Date().toISOString().slice(0, 10)})`,
      `1) PARKED DECISIONS (${parked.length}):`,
      ...(parked.length > 0
        ? parked.slice(0, 5).map((p) => `   - ${p.ticketId} [${p.project}]: ${p.title} (check NOTES.md)`)
        : ['   - None parked.']),
      `2) READY TICKETS & ARTIFACTS (${passed.length} passed, ${workers.length} worker jobs):`,
      ...(passed.length > 0
        ? passed.slice(0, 5).map((p) => `   - ${p.ticketId} [${p.project}]: ${p.title}`)
        : ['   - No passed factory tickets yet.']),
      `3) HERMES RUNS & GUARDRAILS:`,
      `   - Hermes Runs: ${runs.length} | Worker Jobs: ${workers.length} | Guardrail Blocks: ${blocked.length}`,
      `   - Totals: ${tickets.length} tickets tracked in Firestore ledger.`,
    ].slice(0, 25);

    res.json({
      ok: true,
      generatedAt: new Date().toISOString(),
      reportText: lines.join('\n'),
      stats: {
        ticketsTotal: tickets.length,
        parkedCount: parked.length,
        hermesRuns: runs.length,
        workerJobs: workers.length,
        blockedEvents: blocked.length,
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Morning report failed', detail: err.message });
  }
});


// ============================================================================
// Stage 5B (v3.1.0): 1-Tap Google Cloud Build Deployments (Zero Cloud Shell)
// ============================================================================

app.get('/api/mudra/quotas', async (req, res) => {
  try {
    const user = getIapUser(req);
    const nowMs = Date.now();
    const fiveHoursAgo = nowMs - 5 * 60 * 60 * 1000;
    const sevenDaysAgo = nowMs - 7 * 24 * 60 * 60 * 1000;

    const runsSnap = await db.collection(HERMES_RUNS_COL).where('owner', '==', user.email).limit(100).get();
    const runs = runsSnap.docs.map((d) => d.data());

    const tally = (predicate) => {
      let runs5h = 0;
      let runs7d = 0;
      for (const r of runs) {
        if (!predicate(r)) continue;
        const ts = Date.parse(r.createdAt || r.updatedAt || '') || 0;
        if (ts >= fiveHoursAgo) runs5h += 1;
        if (ts >= sevenDaysAgo) runs7d += 1;
      }
      return { runs5h, runs7d };
    };

    const ultraStats = tally((r) => !r.bucket || r.bucket === 'ultra' || r.providerBucket === 'ultra');
    const claudeStats = tally((r) => r.bucket === 'claude_pro' || r.runner === 'claude-runner');
    const openrouterStats = tally((r) => r.bucket === 'openrouter' || r.providerBucket === 'openrouter' || r.runner === 'goose-runner');

    res.json({
      ok: true,
      generatedAt: new Date().toISOString(),
      subscriptions: {
        googleUltra: {
          label: 'Google AI Ultra (Agy / Gemini)',
          runs5h: ultraStats.runs5h,
          runs7d: ultraStats.runs7d,
          windowNote: 'Rolling 5h + 7d Command burn (no dollar bill)',
        },
        claudePro: {
          label: 'Claude Pro (Agent SDK OAuth)',
          runs5h: claudeStats.runs5h,
          runs7d: claudeStats.runs7d,
          windowNote: 'Rolling 5h + 7d Command burn (OAuth subscription)',
        },
      },
      apis: {
        geminiApi: {
          label: 'Gemini Direct API',
          configured: Boolean(GEMINI_API_KEY),
          runs7d: ultraStats.runs7d,
        },
        openrouter: {
          label: 'OpenRouter / Goose Pool',
          configured: Boolean(process.env.OPENROUTER_API_KEY),
          runs7d: openrouterStats.runs7d,
        },
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load Mudra quotas', detail: err.message });
  }
});

app.get('/api/deploy/list', async (req, res) => {
  try {
    const user = getIapUser(req);
    const snap = await db.collection(DEPLOYS_COL).where('owner', '==', user.email).limit(50).get();
    const deploys = snap.docs
      .map((d) => d.data())
      .filter((d) => !d.archived)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

    // Auto-sync live Cloud Build status for any QUEUED/WORKING rows (up to 6) so stale locks clear automatically
    const activeRows = deploys
      .filter((d) => ['QUEUED', 'WORKING'].includes(String(d.status || '').toUpperCase()))
      .slice(0, 6);
    if (activeRows.length > 0) {
      try {
        const projectId = await resolveGcpProjectId();
        if (projectId) {
          const token = await getGcpAccessToken();
          await Promise.all(
            activeRows.map(async (row) => {
              try {
                const url = `https://cloudbuild.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/builds/${encodeURIComponent(row.buildId)}`;
                const cbRes = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
                if (cbRes.ok) {
                  const data = await cbRes.json();
                  const liveStatus = data.status || row.status;
                  const liveLogUrl = data.logUrl || row.logUrl || '';
                  if (liveStatus !== row.status || liveLogUrl !== row.logUrl) {
                    row.status = liveStatus;
                    row.logUrl = liveLogUrl;
                    await db.collection(DEPLOYS_COL).doc(row.buildId).set(
                      { status: liveStatus, logUrl: liveLogUrl, updatedAt: new Date().toISOString() },
                      { merge: true }
                    );
                  }
                }
              } catch {
                // ignore individual row sync error
              }
            })
          );
        }
      } catch {
        // non-fatal auto-sync error
      }
    }

    res.json({ ok: true, deploys });
  } catch (err) {
    res.status(500).json({ error: 'Failed to list deploys', detail: err.message });
  }
});

app.post('/api/deploy/cancel/:buildId', async (req, res) => {
  try {
    const user = getIapUser(req);
    const projectId = await resolveGcpProjectId();
    if (!projectId) return res.status(503).json({ error: 'GCP_PROJECT_ID not resolved' });
    const token = await getGcpAccessToken();
    const { buildId } = req.params;
    const url = `https://cloudbuild.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/builds/${encodeURIComponent(buildId)}:cancel`;
    const cbRes = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    });
    if (!cbRes.ok) {
      const errTxt = await cbRes.text();
      return res.status(cbRes.status).json({ error: 'Cloud Build cancel failed', detail: errTxt.slice(0, 200) });
    }
    const data = await cbRes.json();
    const status = data.status || 'CANCELLED';
    await db.collection(DEPLOYS_COL).doc(buildId).set(
      { status, updatedAt: new Date().toISOString() },
      { merge: true }
    );
    await logAuditEvent(user.email, 'CLOUD_DEPLOY_CANCEL', 'ALLOWED', `Cancelled build ${buildId}`);
    res.json({ ok: true, buildId, status });
  } catch (err) {
    res.status(500).json({ error: 'Failed to cancel build', detail: err.message });
  }
});

app.post('/api/deploy/prune', async (req, res) => {
  try {
    const user = getIapUser(req);
    const mode = String(req.body?.mode || 'finished').trim();
    const buildId = String(req.body?.buildId || '').trim();
    const now = new Date().toISOString();

    if (mode === 'single' && buildId) {
      await db.collection(DEPLOYS_COL).doc(buildId).set({ archived: true, archivedAt: now }, { merge: true });
      return res.json({ ok: true, prunedCount: 1 });
    }

    const snap = await db.collection(DEPLOYS_COL).where('owner', '==', user.email).limit(100).get();
    const toArchive = snap.docs.filter((d) => {
      const data = d.data();
      if (data.archived) return false;
      const st = String(data.status || '').toUpperCase();
      return !['QUEUED', 'WORKING'].includes(st);
    });
    await Promise.all(
      toArchive.map((d) => d.ref.set({ archived: true, archivedAt: now }, { merge: true }))
    );
    res.json({ ok: true, prunedCount: toArchive.length });
  } catch (err) {
    res.status(500).json({ error: 'Failed to prune deploy records', detail: err.message });
  }
});

app.get('/api/deploy/status/:buildId', async (req, res) => {
  try {
    const projectId = await resolveGcpProjectId();
    if (!projectId) return res.status(503).json({ error: 'GCP_PROJECT_ID not resolved' });
    const token = await getGcpAccessToken();
    const { buildId } = req.params;
    const url = `https://cloudbuild.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/builds/${encodeURIComponent(buildId)}`;
    const cbRes = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!cbRes.ok) {
      const errTxt = await cbRes.text();
      return res.status(cbRes.status).json({ error: 'Cloud Build status check failed', detail: errTxt.slice(0, 200) });
    }
    const data = await cbRes.json();
    const status = data.status || 'UNKNOWN';
    const logUrl = data.logUrl || '';
    await db.collection(DEPLOYS_COL).doc(buildId).set({ status, logUrl, updatedAt: new Date().toISOString() }, { merge: true });
    res.json({ ok: true, buildId, status, logUrl });
  } catch (err) {
    res.status(500).json({ error: 'Failed to check build status', detail: err.message });
  }
});

app.post('/api/deploy/trigger', async (req, res) => {
  try {
    const user = getIapUser(req);
    const ctrl = await getUserControls(user.email);
    if (ctrl.stopAll) {
      await logAuditEvent(user.email, 'CLOUD_DEPLOY', 'BLOCKED', 'Kill switch active');
      return res.status(423).json({ error: 'Guardrail: STOP kill switch is active.' });
    }

    const target = String(req.body?.target || 'command').trim();
    const branch = sanitizeRepoSlug(req.body?.branch, GITHUB_DEFAULT_BRANCH);
    const pruneOldImages = req.body?.pruneOldImages !== false;
    if (!['command', 'hermes', 'python-worker', 'claude-runner', 'goose-runner'].includes(target)) {
      return res.status(400).json({ error: 'Invalid deploy target. Expected command, hermes, python-worker, claude-runner, or goose-runner.' });
    }

    const projectId = await resolveGcpProjectId();
    if (!projectId) {
      return res.status(503).json({ error: 'GCP_PROJECT_ID could not be resolved.' });
    }
    const ghToken = getGitHubToken();
    const accessToken = await getGcpAccessToken();

    // Duplicate-Fire Lock: prevent accidental re-trigger while same target is QUEUED or WORKING
    try {
      const activeSnap = await db.collection(DEPLOYS_COL).where('owner', '==', user.email).limit(30).get();
      const candidates = activeSnap.docs
        .map((d) => d.data())
        .filter((d) => !d.archived && d.target === target && ['QUEUED', 'WORKING'].includes(String(d.status || '').toUpperCase()));
      for (const c of candidates) {
        let liveStatus = String(c.status || '').toUpperCase();
        try {
          const checkUrl = `https://cloudbuild.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/builds/${encodeURIComponent(c.buildId)}`;
          const checkRes = await fetch(checkUrl, { headers: { Authorization: `Bearer ${accessToken}` } });
          if (checkRes.ok) {
            const checkData = await checkRes.json();
            liveStatus = String(checkData.status || liveStatus).toUpperCase();
            if (liveStatus !== String(c.status || '').toUpperCase()) {
              await db.collection(DEPLOYS_COL).doc(c.buildId).set(
                { status: liveStatus, logUrl: checkData.logUrl || c.logUrl || '', updatedAt: new Date().toISOString() },
                { merge: true }
              );
            }
          }
        } catch {
          // keep stored status if live check fails
        }
        if (['QUEUED', 'WORKING'].includes(liveStatus)) {
          await logAuditEvent(user.email, 'CLOUD_DEPLOY', 'BLOCKED', `Duplicate-fire lock active for ${target} (${c.buildId})`);
          return res.status(409).json({
            error: `Deploy already ${liveStatus} for ${target.toUpperCase()} (${String(c.buildId).slice(0, 8)}). Wait for it to finish before triggering another.`,
          });
        }
      }
    } catch {
      // non-fatal guard check
    }

    const repoSlug = `${GITHUB_DEFAULT_OWNER}/${GITHUB_DEFAULT_REPO}`;
    const cloneScript = ghToken
      ? `git clone --depth 1 --branch ${branch} "https://x-access-token:${ghToken}@github.com/${repoSlug}.git" /workspace/repo`
      : `git clone --depth 1 --branch ${branch} "https://github.com/${repoSlug}.git" /workspace/repo`;

    let steps = [];
    let notice = '';

    if (target === 'command') {
      steps = [
        {
          name: 'gcr.io/cloud-builders/git',
          entrypoint: 'bash',
          args: ['-c', cloneScript],
        },
        {
          name: 'node:20-slim',
          dir: '/workspace/repo',
          entrypoint: 'bash',
          args: ['-c', 'if [ -f package-lock.json ]; then npm ci; else npm install --no-audit --no-fund; fi && npm run build'],
        },
        {
          name: 'gcr.io/google.com/cloudsdktool/cloud-sdk:slim',
          entrypoint: 'bash',
          args: [
            '-c',
            `gcloud run deploy yantra-command --source /workspace/repo --region ${CLOUD_RUN_REGION} --quiet`,
          ],
        },
      ];
      notice = 'Triggered Cloud Build: git clone → npm run build gate → Cloud Run deploy (yantra-command).';
    } else if (target === 'hermes') {
      const tokenAlreadyArmed = Boolean(YANTRA_MCP_TOKEN);
      const mcpToken = YANTRA_MCP_TOKEN || crypto.randomBytes(24).toString('hex');
      const hermesCmds = [
        `COMMAND_URL=$$(gcloud run services describe yantra-command --region ${CLOUD_RUN_REGION} --format='value(status.url)')`,
      ];
      if (!tokenAlreadyArmed) {
        hermesCmds.push(
          `gcloud run services update yantra-command --region ${CLOUD_RUN_REGION} --update-env-vars YANTRA_MCP_TOKEN="${mcpToken}" --quiet`
        );
      }
      hermesCmds.push(
        `gcloud run jobs deploy ${HERMES_JOB_NAME} --source /workspace/repo/hermes --region ${CLOUD_RUN_REGION} --memory 2Gi --task-timeout 3600 --set-env-vars YANTRA_COMMAND_URL="$$COMMAND_URL",YANTRA_MCP_TOKEN="${mcpToken}" --quiet`
      );
      steps = [
        {
          name: 'gcr.io/cloud-builders/git',
          entrypoint: 'bash',
          args: ['-c', cloneScript],
        },
        {
          name: 'gcr.io/google.com/cloudsdktool/cloud-sdk:slim',
          entrypoint: 'bash',
          args: ['-c', hermesCmds.join(' && ')],
        },
      ];
      notice = 'Triggered Cloud Build: auto-arming YANTRA_MCP_TOKEN + deploying yantra-hermes-runner Cloud Run Job.';
    } else if (target === 'claude-runner') {
      const mcpToken = YANTRA_MCP_TOKEN || '';
      steps = [
        {
          name: 'gcr.io/cloud-builders/git',
          entrypoint: 'bash',
          args: ['-c', cloneScript],
        },
        {
          name: 'gcr.io/google.com/cloudsdktool/cloud-sdk:slim',
          entrypoint: 'bash',
          args: [
            '-c',
            `COMMAND_URL=$$(gcloud run services describe yantra-command --region ${CLOUD_RUN_REGION} --format='value(status.url)') && ` +
            `gcloud run jobs deploy ${CLAUDE_RUNNER_JOB_NAME} --source /workspace/repo/claude-runner --region ${CLOUD_RUN_REGION} --memory 2Gi --task-timeout 3600 --update-env-vars YANTRA_COMMAND_URL="$$COMMAND_URL",YANTRA_MCP_TOKEN="${mcpToken}" --quiet`,
          ],
        },
      ];
      notice = `Triggered Cloud Build: deploying ${CLAUDE_RUNNER_JOB_NAME} (Claude Pro Agent SDK Runner).`;
    } else if (target === 'goose-runner') {
      const mcpToken = YANTRA_MCP_TOKEN || '';
      steps = [
        {
          name: 'gcr.io/cloud-builders/git',
          entrypoint: 'bash',
          args: ['-c', cloneScript],
        },
        {
          name: 'gcr.io/google.com/cloudsdktool/cloud-sdk:slim',
          entrypoint: 'bash',
          args: [
            '-c',
            `COMMAND_URL=$$(gcloud run services describe yantra-command --region ${CLOUD_RUN_REGION} --format='value(status.url)') && ` +
            `gcloud run jobs deploy ${GOOSE_RUNNER_JOB_NAME} --source /workspace/repo/goose-runner --region ${CLOUD_RUN_REGION} --memory 2Gi --task-timeout 3600 --update-env-vars YANTRA_COMMAND_URL="$$COMMAND_URL",YANTRA_MCP_TOKEN="${mcpToken}" --quiet`,
          ],
        },
      ];
      notice = `Triggered Cloud Build: deploying ${GOOSE_RUNNER_JOB_NAME} (AAIF Goose Autonomous Runner).`;
    } else {
      steps = [
        {
          name: 'gcr.io/cloud-builders/git',
          entrypoint: 'bash',
          args: ['-c', cloneScript],
        },
        {
          name: 'gcr.io/google.com/cloudsdktool/cloud-sdk:slim',
          entrypoint: 'bash',
          args: [
            '-c',
            `gcloud run jobs deploy ${WORKER_JOB_NAME} --source /workspace/repo/worker --region ${CLOUD_RUN_REGION} --memory 2Gi --task-timeout 3600 --quiet`,
          ],
        },
      ];
      notice = `Triggered Cloud Build: redeploying ${WORKER_JOB_NAME} Cloud Run Job.`;
    }

    if (pruneOldImages) {
      const imagePkg = target === 'command' ? 'yantra-command' : target === 'hermes' ? HERMES_JOB_NAME : target === 'claude-runner' ? CLAUDE_RUNNER_JOB_NAME : target === 'goose-runner' ? GOOSE_RUNNER_JOB_NAME : WORKER_JOB_NAME;
      const imagePath = `${CLOUD_RUN_REGION}-docker.pkg.dev/${projectId}/cloud-run-source-deploy/${imagePkg}`;
      steps.push({
        name: 'gcr.io/google.com/cloudsdktool/cloud-sdk:slim',
        entrypoint: 'bash',
        args: [
          '-c',
          `echo "Checking Artifact Registry (${imagePkg}) for old images to keep under 0.5 GB free tier..." && ` +
          `OLD_DIGESTS=$$(gcloud artifacts docker images list "${imagePath}" --include-tags --sort-by=~UPDATE_TIME --format="value(version)" 2>/dev/null | tail -n +3) && ` +
          `for d in $$OLD_DIGESTS; do gcloud artifacts docker images delete "${imagePath}@$$d" --delete-tags --async --quiet || true; done; true`,
        ],
      });
      notice += ' (Auto-pruning old Artifact Registry images, keeping last 2.)';
    }

    const cbUrl = `https://cloudbuild.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/builds`;
    const cbRes = await fetch(cbUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        steps,
        timeout: '900s',
        tags: ['yantra-command', `target-${target}`],
      }),
    });

    const cbText = await cbRes.text();
    let cbData = null;
    try {
      cbData = JSON.parse(cbText);
    } catch {
      cbData = { raw: cbText };
    }

    if (!cbRes.ok) {
      await logAuditEvent(user.email, `CLOUD_DEPLOY_${target.toUpperCase()}`, 'BLOCKED', cbData?.error?.message || `HTTP ${cbRes.status}`);
      return res.status(cbRes.status).json({
        error: 'Cloud Build API rejected trigger',
        detail: cbData?.error?.message || cbText.slice(0, 300),
      });
    }

    const buildObj = cbData?.metadata?.build || cbData || {};
    const buildId = buildObj.id || `bld_${Date.now()}`;
    const logUrl = buildObj.logUrl || '';
    const status = buildObj.status || 'QUEUED';
    const createdAt = new Date().toISOString();

    const autoHeal = typeof req.body?.autoHeal === 'boolean' ? req.body.autoHeal : Boolean(ctrl.autoHealOnFailure);
    const retryAttempt = Math.max(0, Math.min(3, Number(req.body?.retryAttempt) || 0));
    const record = {
      buildId,
      owner: user.email,
      target,
      branch,
      status,
      logUrl,
      autoHeal,
      retryAttempt,
      createdAt,
      updatedAt: createdAt,
    };

    await db.collection(DEPLOYS_COL).doc(buildId).set(record);
    await logAuditEvent(user.email, `CLOUD_DEPLOY_${target.toUpperCase()}`, 'ALLOWED', `Build ${buildId} (${status})`);

    res.status(202).json({ ok: true, deploy: record, notice });
  } catch (err) {
    res.status(500).json({ error: 'Deploy trigger failed', detail: err.message });
  }
});


// ============================================================================
// v3.2.0: Pluggable Agent Registry (/api/agents)
// ============================================================================

const BUILTIN_AGENTS = [
  {
    id: 'hermes',
    name: 'Hermes Runner',
    runtime: 'cloud-run-job',
    description: 'Autonomous sandboxed agent container (nousresearch/hermes-agent) bridged via MCP with zero raw credentials.',
    jobName: HERMES_JOB_NAME,
    enabled: true,
    createdAt: '2027-01-01T00:00:00.000Z',
  },
  {
    id: 'python-worker',
    name: 'Python Worker',
    runtime: 'cloud-run-job',
    description: 'Deterministic Python 3.12 container (2 GiB RAM, 60-min timeout) for HTML/ZIP/DOCX/PDF builds & data tasks.',
    jobName: WORKER_JOB_NAME,
    enabled: true,
    createdAt: '2027-01-01T00:00:00.000Z',
  },
];

app.get('/api/agents', async (req, res) => {
  try {
    const user = getIapUser(req);
    const snap = await db.collection(AGENTS_COL).where('owner', '==', user.email).limit(30).get();
    const custom = snap.docs.map((d) => d.data());
    res.json({ ok: true, agents: [...BUILTIN_AGENTS, ...custom] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to list agents', detail: err.message });
  }
});

app.post('/api/agents', async (req, res) => {
  try {
    const user = getIapUser(req);
    const { id = '', name = '', runtime = 'mcp-external', description = '', jobName = '' } = req.body || {};
    const cleanId = String(id || name).trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    if (!cleanId || !String(name).trim()) {
      return res.status(400).json({ error: 'Agent name is required.' });
    }
    const agent = {
      id: cleanId,
      owner: user.email,
      name: String(name).trim(),
      runtime: runtime === 'cloud-run-job' ? 'cloud-run-job' : 'mcp-external',
      description: String(description || 'Custom pluggable agent').trim(),
      ...(jobName ? { jobName: String(jobName).trim() } : {}),
      enabled: true,
      createdAt: new Date().toISOString(),
    };
    await db.collection(AGENTS_COL).doc(`${getWorkspaceDocId(user.email)}_${cleanId}`).set(agent);
    await logAuditEvent(user.email, 'AGENT_REGISTERED', 'INFO', `${agent.name} (${agent.id})`);
    res.status(201).json({ ok: true, agent });
  } catch (err) {
    res.status(500).json({ error: 'Failed to register agent', detail: err.message });
  }
});


// ============================================================================
// v3.2.1: Autonomous Self-Heal Toggle, In-App Build Log Viewer & Debug Loop
// ============================================================================

app.post('/api/guardrails/auto-heal', async (req, res) => {
  try {
    const user = getIapUser(req);
    const autoHealOnFailure = Boolean(req.body?.autoHealOnFailure);
    const autoHealMaxRetries = Math.max(1, Math.min(3, Number(req.body?.autoHealMaxRetries) || 3));
    const updatedAt = new Date().toISOString();
    await db.collection(CONTROLS_COL).doc(getWorkspaceDocId(user.email)).set(
      { owner: user.email, autoHealOnFailure, autoHealMaxRetries, updatedAt },
      { merge: true }
    );
    await logAuditEvent(
      user.email,
      'AUTO_HEAL_UPDATED',
      'INFO',
      `autoHealOnFailure=${autoHealOnFailure}, maxRetries=${autoHealMaxRetries}`
    );
    const fresh = await getUserControls(user.email);
    res.json({ ok: true, ...fresh, secretScannerEnabled: true, branchOnlyEnforced: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update auto-heal setting', detail: err.message });
  }
});

app.get('/api/deploy/logs/:buildId', async (req, res) => {
  try {
    const projectId = await resolveGcpProjectId();
    if (!projectId) return res.status(503).json({ error: 'GCP_PROJECT_ID not resolved' });
    const accessToken = await getGcpAccessToken();
    const { buildId } = req.params;

    // 1. Fetch build metadata (status, logUrl, logsBucket)
    const cbUrl = `https://cloudbuild.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/builds/${encodeURIComponent(buildId)}`;
    const cbRes = await fetch(cbUrl, { headers: { Authorization: `Bearer ${accessToken}` } });
    let status = 'UNKNOWN';
    let logUrl = '';
    let logsBucket = '';
    let stepSummary = '';
    if (cbRes.ok) {
      const cbData = await cbRes.json();
      status = cbData.status || status;
      logUrl = cbData.logUrl || '';
      logsBucket = cbData.logsBucket || '';
      if (Array.isArray(cbData.steps) && cbData.steps.length > 0) {
        stepSummary = cbData.steps
          .map((s, idx) => `Step #${idx} (${s.name || 'step'}): ${s.status || 'PENDING'}`)
          .join('\n');
      }
      await db.collection(DEPLOYS_COL).doc(buildId).set({ status, logUrl, updatedAt: new Date().toISOString() }, { merge: true });
    }

    // 2. Fetch log lines from Google Cloud Logging REST API v2 (entries:list)
    let logLines = [];
    let source = 'empty';
    try {
      const logRes = await fetch('https://logging.googleapis.com/v2/entries:list', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          resourceNames: [`projects/${projectId}`],
          filter: `resource.type="build" AND resource.labels.build_id="${buildId}"`,
          orderBy: 'timestamp desc',
          pageSize: 300,
        }),
      });
      if (logRes.ok) {
        const logJson = await logRes.json();
        const entries = Array.isArray(logJson.entries) ? logJson.entries.reverse() : [];
        for (const e of entries) {
          const line = e.textPayload || (e.jsonPayload ? JSON.stringify(e.jsonPayload) : '');
          if (line) logLines.push(line);
        }
        if (logLines.length > 0) source = 'cloud-logging';
      }
    } catch {
      // Fallback to GCS bucket below
    }

    // 3. Fallback: read log-<buildId>.txt directly from logsBucket if Cloud Logging returned empty
    if (logLines.length === 0 && logsBucket) {
      try {
        const cleanBucket = logsBucket.replace(/^gs:\/\//, '').split('/')[0];
        const objName = encodeURIComponent(`log-${buildId}.txt`);
        const gcsRes = await fetch(
          `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(cleanBucket)}/o/${objName}?alt=media`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        if (gcsRes.ok) {
          const txt = await gcsRes.text();
          logLines = txt.split('\n');
          if (logLines.length > 0) source = 'gcs-bucket';
        }
      } catch {
        // ignore fallback error
      }
    }

    const combinedLogs = logLines.slice(-250).join('\n');
    res.json({
      ok: true,
      buildId,
      status,
      logUrl,
      source,
      lineCount: logLines.length,
      logs: combinedLogs,
      stepSummary,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch build logs', detail: err.message });
  }
});

app.post('/api/deploy/diagnose', async (req, res) => {
  try {
    const user = getIapUser(req);
    const ctrl = await getUserControls(user.email);
    if (ctrl.stopAll) {
      return res.status(423).json({ error: 'Guardrail: STOP kill switch is active.' });
    }
    if (!GEMINI_API_KEY) {
      return res.status(400).json({ error: 'GEMINI_API_KEY is not configured on Cloud Run.' });
    }
    const { buildId = '', target = 'command', branch = 'main', logs = '' } = req.body || {};
    if (!String(logs).trim()) {
      return res.status(400).json({ error: 'Missing build logs to diagnose.' });
    }

    const repoSlug = `${GITHUB_DEFAULT_OWNER}/${GITHUB_DEFAULT_REPO}`;
    const safeAgentBranch = `agent/fix-${String(buildId || Date.now()).slice(0, 8)}`;

    const prompt = `You are Yantra Command's build debugger. Analyze this Google Cloud Build log for target "${target}" (repo: ${repoSlug}, branch: ${branch}).
Return ONLY valid JSON (no markdown fences) matching this schema:
{
  "summary": "1-sentence diagnosis",
  "rootCause": "exact failing step and error",
  "manualSteps": "concise steps if no single-file patch applies",
  "suggestedFix": null OR {
    "repo": "${repoSlug}",
    "branch": "${safeAgentBranch}",
    "path": "relative/path/to/file",
    "content": "full updated file content if confident",
    "message": "fix(build): short commit message"
  }
}
Important: Only populate suggestedFix if you are certain of the exact full file content to fix the error; otherwise set suggestedFix to null and put clear instructions in manualSteps. Never target branch main.

BUILD LOG:
${String(logs).slice(-16000)}`;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      GEMINI_MODEL
    )}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
    const apiRes = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }] }),
    });
    if (!apiRes.ok) {
      const errTxt = await apiRes.text();
      throw new Error(`Gemini API ${apiRes.status}: ${errTxt.slice(0, 200)}`);
    }
    const data = await apiRes.json();
    const rawText = (data?.candidates?.[0]?.content?.parts || [])
      .map((p) => p.text || '')
      .join('\n')
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = {
        summary: 'Analyzed build failure log.',
        rootCause: rawText.slice(0, 600),
        manualSteps: 'Review the root cause above and apply the fix.',
        suggestedFix: null,
      };
    }

    // Enforce agent/* branch on any proposed fix
    if (parsed.suggestedFix && parsed.suggestedFix.path && parsed.suggestedFix.content) {
      const b = String(parsed.suggestedFix.branch || safeAgentBranch);
      parsed.suggestedFix.branch = b.startsWith('agent/') || b.startsWith('night/') ? b : safeAgentBranch;
      parsed.suggestedFix.repo = parsed.suggestedFix.repo || repoSlug;
    } else {
      parsed.suggestedFix = null;
    }

    await logAuditEvent(user.email, 'DEPLOY_DIAGNOSED', 'INFO', `${buildId}: ${String(parsed.summary || '').slice(0, 120)}`);
    res.json({
      ok: true,
      buildId,
      summary: parsed.summary || 'Diagnosis complete.',
      rootCause: parsed.rootCause || '',
      manualSteps: parsed.manualSteps || '',
      suggestedFix: parsed.suggestedFix,
    });
  } catch (err) {
    res.status(500).json({ error: 'Deploy diagnosis failed', detail: err.message });
  }
});

app.post('/api/deploy/apply-fix', async (req, res) => {
  try {
    const user = getIapUser(req);
    const ctrl = await getUserControls(user.email);
    if (ctrl.stopAll) {
      await logAuditEvent(user.email, 'DEPLOY_APPLY_FIX', 'BLOCKED', 'Kill switch active');
      return res.status(423).json({ error: 'Guardrail: STOP kill switch is active.' });
    }
    const {
      buildId = '',
      target = 'command',
      repo = `${GITHUB_DEFAULT_OWNER}/${GITHUB_DEFAULT_REPO}`,
      branch = '',
      path: filePath = '',
      content = '',
      message = 'fix(build): automated build repair',
      rerun = false,
      retryAttempt = 1,
    } = req.body || {};

    if (retryAttempt > (ctrl.autoHealMaxRetries || 3)) {
      await logAuditEvent(user.email, 'DEPLOY_APPLY_FIX', 'BLOCKED', `Exceeded max retries (${ctrl.autoHealMaxRetries || 3})`);
      return res.status(400).json({ error: `Max auto-heal retries (${ctrl.autoHealMaxRetries || 3}) reached. Parked for manual review.` });
    }

    const commit = await commitFileToAgentBranch({
      userEmail: user.email,
      repo,
      branch,
      path: filePath,
      content,
      message,
    });
    if (!commit.ok) {
      return res.status(400).json({ error: commit.error || 'Branch commit failed' });
    }

    await logAuditEvent(user.email, 'DEPLOY_FIX_COMMITTED', 'ALLOWED', `${commit.path} → ${commit.branch}`);

    let rerunDeploy = null;
    if (rerun) {
      const projectId = await resolveGcpProjectId();
      const accessToken = await getGcpAccessToken();
      const ghToken = getGitHubToken();
      const cloneScript = ghToken
        ? `git clone --depth 1 --branch ${commit.branch} "https://x-access-token:${ghToken}@github.com/${repo}.git" /workspace/repo`
        : `git clone --depth 1 --branch ${commit.branch} "https://github.com/${repo}.git" /workspace/repo`;

      const steps = [
        { name: 'gcr.io/cloud-builders/git', entrypoint: 'bash', args: ['-c', cloneScript] },
        {
          name: 'node:20-slim',
          dir: '/workspace/repo',
          entrypoint: 'bash',
          args: ['-c', 'if [ -f package-lock.json ]; then npm ci; else npm install --no-audit --no-fund; fi && npm run build'],
        },
      ];

      const cbRes = await fetch(`https://cloudbuild.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/builds`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ steps, timeout: '900s', tags: ['yantra-command', 'auto-heal-verify'] }),
      });
      if (cbRes.ok) {
        const cbData = await cbRes.json();
        const b = cbData?.metadata?.build || cbData || {};
        const newId = b.id || `bld_${Date.now()}`;
        rerunDeploy = {
          buildId: newId,
          owner: user.email,
          target,
          branch: commit.branch,
          status: b.status || 'QUEUED',
          logUrl: b.logUrl || '',
          autoHeal: true,
          retryAttempt,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        await db.collection(DEPLOYS_COL).doc(newId).set(rerunDeploy);
        await logAuditEvent(user.email, 'DEPLOY_FIX_RERUN', 'ALLOWED', `Build ${newId} verifying ${commit.branch}`);
      }
    }

    res.json({
      ok: true,
      commit,
      rerunDeploy,
      notice: rerunDeploy
        ? `Committed fix to ${commit.branch} and triggered verification build ${rerunDeploy.buildId}.`
        : `Committed fix to ${commit.branch} (${commit.path}).`,
    });
  } catch (err) {
    res.status(500).json({ error: 'Apply fix failed', detail: err.message });
  }
});

app.get('*', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.sendFile(path.join(DIST_DIR, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Yantra Command v${APP_VERSION} listening on port ${PORT}`);
});
