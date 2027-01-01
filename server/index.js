import express from 'express';
import compression from 'compression';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';
import { Firestore, FieldValue } from '@google-cloud/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '..', 'dist');

const app = express();
const PORT = parseInt(process.env.PORT || '8080', 10);
const APP_VERSION = '2.3.0';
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
app.get('*', (req, res) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.sendFile(path.join(DIST_DIR, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Yantra Command v${APP_VERSION} listening on port ${PORT}`);
});
