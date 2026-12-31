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
const APP_VERSION = '2.0.0';

// Initialize Firestore using Cloud Run's attached service account (ADC).
// Connects automatically to the (default) database in asia-south1.
const db = new Firestore();
const WORKSPACES_COL = 'yantra_command_workspaces';
const QUEUE_COL = 'yantra_command_queue';

// Security headers (configured to allow PWA manifest, service workers, and inline styles)
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);
app.use(compression());
app.use(express.json({ limit: '5mb' }));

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
 * Records a compiled Run Packet (.md) for Antigravity Drive Queue pickup
 * (/Yantra_Command/Queue/<project>/) and returns the packet metadata.
 */
app.post('/api/queue/export', async (req, res) => {
  try {
    const user = getIapUser(req);
    const { project = 'general', title = 'Run Packet', markdown = '', metadata = {} } = req.body || {};

    if (!markdown || typeof markdown !== 'string') {
      return res.status(400).json({ error: 'Missing markdown content for Run Packet' });
    }

    const safeProject = String(project).replace(/[^a-zA-Z0-9_-]/g, '_');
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
      targetDrivePath,
      status: 'queued',
      createdAt,
      serverTimestamp: FieldValue.serverTimestamp(),
    });

    return res.status(201).json({
      ok: true,
      packetId,
      targetDrivePath,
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
 */
app.get('/api/queue', async (req, res) => {
  try {
    const user = getIapUser(req);
    const snapshot = await db
      .collection(QUEUE_COL)
      .where('owner', '==', user.email)
      .orderBy('createdAt', 'desc')
      .limit(25)
      .get();

    const packets = snapshot.docs.map((doc) => {
      const d = doc.data();
      return {
        packetId: d.packetId,
        project: d.project,
        title: d.title,
        targetDrivePath: d.targetDrivePath,
        status: d.status,
        createdAt: d.createdAt,
      };
    });

    return res.json({ ok: true, packets });
  } catch (err) {
    console.error('[GET /api/queue] Firestore error:', err);
    return res.status(500).json({
      error: 'Failed to list queue packets',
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
