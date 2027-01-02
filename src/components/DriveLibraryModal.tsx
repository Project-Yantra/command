import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  Folder,
  FolderOpen,
  HardDrive,
  Link2,
  Loader2,
  Lock,
  RefreshCw,
  Sparkles,
  Unlink,
  X,
} from 'lucide-react';
import {
  auditWorkingFiles,
  disconnectDrive,
  DriveItem,
  DriveStatusResponse,
  getDriveAuthUrl,
  getDriveStatus,
  listDriveFolder,
} from '../lib/driveBridge';

interface DriveLibraryModalProps {
  onClose: () => void;
}

const WORKSPACE_QUICK_PATHS = [
  { label: 'Root', subpath: '' },
  { label: '00_Inbox', subpath: '00_Inbox' },
  { label: '01_Brand_Assets', subpath: '01_Brand_Assets' },
  { label: '02_Sutra_CMS', subpath: '02_Sutra_CMS' },
  { label: '02_Sutra_CMS/akrti', subpath: '02_Sutra_CMS/akrti' },
  { label: '03_Artifacts_Library', subpath: '03_Artifacts_Library' },
  { label: '99_Archive', subpath: '99_Archive' },
];

export const DriveLibraryModal: React.FC<DriveLibraryModalProps> = ({ onClose }) => {
  const [status, setStatus] = useState<DriveStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [root, setRoot] = useState<'workspace' | 'working'>('workspace');
  const [subpath, setSubpath] = useState('');
  const [folderStack, setFolderStack] = useState<Array<{ id: string; name: string }>>([]);
  const [items, setItems] = useState<DriveItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [auditing, setAuditing] = useState(false);
  const [auditResult, setAuditResult] = useState<{ itemsScanned: number; filename: string; webViewLink: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = async () => {
    setLoadingStatus(true);
    setError(null);
    try {
      const st = await getDriveStatus();
      setStatus(st);
      if (st.connected) {
        await loadFolder('workspace', '', []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Drive status');
    } finally {
      setLoadingStatus(false);
    }
  };

  const loadFolder = async (
    targetRoot: 'workspace' | 'working',
    targetSubpath: string,
    nextStack: Array<{ id: string; name: string }> = [],
    explicitFolderId?: string
  ) => {
    setLoadingItems(true);
    setError(null);
    try {
      const res = await listDriveFolder({
        root: targetRoot,
        subpath: explicitFolderId ? undefined : targetSubpath,
        folderId: explicitFolderId,
      });
      setRoot(targetRoot);
      setSubpath(targetSubpath);
      setFolderStack(nextStack);
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to list Drive folder');
      setItems([]);
    } finally {
      setLoadingItems(false);
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleConnect = async () => {
    setConnecting(true);
    setError(null);
    try {
      const res = await getDriveAuthUrl();
      window.location.href = res.authUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start Google Drive OAuth');
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    setError(null);
    try {
      await disconnectDrive();
      setItems([]);
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to disconnect Drive');
    }
  };

  const handleRunWorkingAudit = async () => {
    setAuditing(true);
    setError(null);
    setAuditResult(null);
    try {
      const res = await auditWorkingFiles();
      setAuditResult({
        itemsScanned: res.itemsScanned,
        filename: res.filename,
        webViewLink: res.webViewLink,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Working Files audit failed');
    } finally {
      setAuditing(false);
    }
  };

  const openChildFolder = (item: DriveItem) => {
    const nextStack = [...folderStack, { id: item.id, name: item.name }];
    loadFolder(root, '', nextStack, item.id);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-masi/55 p-3 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-rudraksha/30 bg-shweta shadow-2xl">
        <div className="flex items-center justify-between border-b border-rudraksha/20 bg-vibhuti px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <HardDrive className="h-5 w-5 text-sage" />
            <div>
              <h2 className="font-serif text-lg font-bold text-masi">Drive Artifact Library</h2>
              <p className="font-telemetry text-[10px] uppercase tracking-wider text-rudraksha">
                SUTRA_WORKSPACE (READ/WRITE) • WORKING FILES (READ-ONLY AUDIT)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-rudraksha hover:bg-shweta hover:text-masi"
            title="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="rounded border border-terracotta/40 bg-terracotta/10 px-3 py-2 font-telemetry text-xs text-terracotta">
              {error}
            </div>
          )}

          {loadingStatus ? (
            <div className="flex items-center justify-center gap-2 py-12 font-telemetry text-xs text-rudraksha">
              <Loader2 className="h-4 w-4 animate-spin" />
              Checking Google Drive connection...
            </div>
          ) : !status?.connected ? (
            <div className="space-y-4 rounded border border-rudraksha/25 bg-vibhuti/45 p-5">
              <div className="space-y-1">
                <h3 className="font-serif text-base font-bold text-masi">
                  Connect Your Personal Google Drive
                </h3>
                <p className="text-xs text-rudraksha">
                  Connecting via OAuth 2.0 lets Command and Hermes save deliverables directly into{' '}
                  <strong className="text-masi">Sutra_Workspace</strong> using your personal Google Drive storage quota, while keeping{' '}
                  <strong className="text-masi">Sutra Projects Working Files</strong> strictly read-only.
                </p>
              </div>

              {status?.oauthConfigured ? (
                <button
                  onClick={handleConnect}
                  disabled={connecting}
                  className="inline-flex items-center gap-2 rounded bg-masi px-4 py-2 font-telemetry text-xs font-bold uppercase text-shweta hover:bg-terracotta disabled:opacity-50"
                >
                  {connecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />}
                  Connect Google Drive
                </button>
              ) : (
                <div className="space-y-2 rounded border border-rudraksha/25 bg-shweta p-3 font-telemetry text-[11px] text-masi">
                  <div className="font-bold text-terracotta">One-Time Cloud Run Env Setup Needed:</div>
                  <ol className="list-decimal space-y-1 pl-4 text-rudraksha">
                    <li>
                      In Google Cloud Console → <strong>APIs &amp; Services → Credentials</strong>, add this Authorized Redirect URI to your Web OAuth Client:
                      <div className="mt-1 select-all rounded bg-vibhuti px-2 py-1 font-mono text-[10px] text-masi">
                        {status?.redirectUri}
                      </div>
                    </li>
                    <li>
                      In Cloud Run → <strong>yantra-command → Edit &amp; Deploy New Revision → Variables &amp; Secrets</strong>, add{' '}
                      <code>GOOGLE_OAUTH_CLIENT_ID</code> and <code>GOOGLE_OAUTH_CLIENT_SECRET</code>.
                    </li>
                    <li>Reload Command and tap <strong>Connect Google Drive</strong>.</li>
                  </ol>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-sage/35 bg-sage/10 px-3 py-2">
                <div className="flex items-center gap-2 font-telemetry text-xs text-sage">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    Connected as <strong>{status.connectedEmail || 'Owner'}</strong>
                  </span>
                </div>
                <button
                  onClick={handleDisconnect}
                  className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2 py-1 font-telemetry text-[10px] font-bold text-rudraksha hover:border-terracotta hover:text-terracotta"
                >
                  <Unlink className="h-3 w-3" />
                  Disconnect
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rudraksha/20 pb-2">
                <div className="flex gap-1.5">
                  <button
                    onClick={() => loadFolder('workspace', '', [])}
                    className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-telemetry text-[11px] font-bold transition ${
                      root === 'workspace'
                        ? 'bg-masi text-shweta'
                        : 'border border-rudraksha/25 bg-shweta text-masi hover:border-terracotta'
                    }`}
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    Sutra_Workspace
                  </button>
                  <button
                    onClick={() => loadFolder('working', '', [])}
                    className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 font-telemetry text-[11px] font-bold transition ${
                      root === 'working'
                        ? 'bg-masi text-shweta'
                        : 'border border-rudraksha/25 bg-shweta text-masi hover:border-terracotta'
                    }`}
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Working Files (Read-Only)
                  </button>
                </div>

                <button
                  onClick={() =>
                    loadFolder(
                      root,
                      subpath,
                      folderStack,
                      folderStack.length > 0 ? folderStack[folderStack.length - 1].id : undefined
                    )
                  }
                  disabled={loadingItems}
                  className="inline-flex items-center gap-1 rounded border border-sage/40 bg-sage/10 px-2.5 py-1 font-telemetry text-[11px] font-bold text-sage hover:bg-sage hover:text-shweta"
                >
                  <RefreshCw className={`h-3 w-3 ${loadingItems ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              {root === 'working' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-terracotta/30 bg-terracotta/5 px-3 py-2">
                  <div className="text-xs text-masi">
                    <strong className="font-telemetry text-[11px] uppercase text-terracotta">Read-Only Audit:</strong>{' '}
                    Scan up to 2 levels deep and generate a Keep / Move / Prune checklist into{' '}
                    <code>00_Inbox</code> &amp; Warm Memory.
                  </div>
                  <button
                    onClick={handleRunWorkingAudit}
                    disabled={auditing}
                    className="inline-flex items-center gap-1.5 rounded bg-masi px-3 py-1.5 font-telemetry text-[11px] font-bold uppercase text-shweta hover:bg-terracotta disabled:opacity-50"
                  >
                    {auditing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                    {auditing ? 'Auditing...' : 'Run Read-Only Audit'}
                  </button>
                </div>
              )}

              {auditResult && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-sage/40 bg-sage/10 px-3 py-2 font-telemetry text-xs text-sage">
                  <span>
                    Scanned <strong>{auditResult.itemsScanned}</strong> item(s) &rarr; saved{' '}
                    <strong>00_Inbox/{auditResult.filename}</strong> (also indexed in Warm Memory for Yantra PDF).
                  </span>
                  <a
                    href={auditResult.webViewLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded border border-sage/40 bg-shweta px-2 py-0.5 text-[10px] font-bold text-sage hover:bg-sage hover:text-shweta"
                  >
                    Open in Drive
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}

              {root === 'workspace' && (
                <div className="flex flex-wrap gap-1.5">
                  {WORKSPACE_QUICK_PATHS.map((qp) => (
                    <button
                      key={qp.label}
                      onClick={() => loadFolder('workspace', qp.subpath, [])}
                      className={`rounded border px-2 py-0.5 font-telemetry text-[10px] font-bold ${
                        subpath === qp.subpath && folderStack.length === 0
                          ? 'border-terracotta bg-terracotta/15 text-terracotta'
                          : 'border-rudraksha/20 bg-vibhuti/40 text-rudraksha hover:border-masi hover:text-masi'
                      }`}
                    >
                      {qp.label}
                    </button>
                  ))}
                </div>
              )}

              {folderStack.length > 0 && (
                <div className="flex flex-wrap items-center gap-1 font-telemetry text-[11px] text-rudraksha">
                  <button
                    onClick={() => loadFolder(root, '', [])}
                    className="underline hover:text-masi"
                  >
                    {root === 'workspace' ? 'Sutra_Workspace' : 'Working Files'}
                  </button>
                  {folderStack.map((crumb, idx) => (
                    <React.Fragment key={crumb.id}>
                      <span>/</span>
                      <button
                        onClick={() => loadFolder(root, '', folderStack.slice(0, idx + 1), crumb.id)}
                        className="underline hover:text-masi"
                      >
                        {crumb.name}
                      </button>
                    </React.Fragment>
                  ))}
                </div>
              )}

              {loadingItems ? (
                <div className="flex items-center justify-center gap-2 py-10 font-telemetry text-xs text-rudraksha">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Listing folder contents...
                </div>
              ) : items.length === 0 ? (
                <div className="rounded border border-dashed border-rudraksha/25 bg-vibhuti/40 p-8 text-center font-telemetry text-xs text-rudraksha">
                  This folder is currently empty.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded border border-rudraksha/20 bg-vibhuti/35 px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {item.isFolder ? (
                          <Folder className="h-4 w-4 shrink-0 text-terracotta" />
                        ) : (
                          <FileText className="h-4 w-4 shrink-0 text-sage" />
                        )}
                        {item.isFolder ? (
                          <button
                            onClick={() => openChildFolder(item)}
                            className="truncate text-left font-serif text-sm font-semibold text-masi hover:text-terracotta hover:underline"
                          >
                            {item.name}
                          </button>
                        ) : (
                          <span className="truncate font-serif text-sm font-semibold text-masi">
                            {item.name}
                          </span>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {item.modifiedTime && (
                          <span className="hidden font-telemetry text-[10px] text-rudraksha sm:inline">
                            {item.modifiedTime.slice(0, 10)}
                          </span>
                        )}
                        <a
                          href={item.webViewLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2 py-0.5 font-telemetry text-[10px] font-bold text-masi hover:border-terracotta hover:text-terracotta"
                        >
                          Open
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
