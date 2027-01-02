import React, { useEffect, useState } from 'react';
import {
  deleteWarmMemoryDoc,
  getWarmMemoryDoc,
  importChatbotMemory,
  indexWarmMemory,
  listWarmMemoryDocs,
  searchWarmMemory,
  WarmMemoryDocSummary,
  WarmMemoryFullDoc,
  WarmMemoryHit,
} from '../lib/warmMemoryBridge';
import { uploadToDrive } from '../lib/driveBridge';
import { composeYantraPdfHtml, openYantraPdfPrintWindow } from '../lib/yantraPdfComposer';
import {
  ArrowLeft,
  Check,
  Copy,
  Database,
  Download,
  Eye,
  FileText,
  HardDrive,
  Loader2,
  Printer,
  PlusCircle,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';

interface WarmMemoryModalProps {
  onClose: () => void;
}

type MemoryTab = 'SEARCH' | 'INDEX' | 'IMPORT' | 'DOCS';

export const WarmMemoryModal: React.FC<WarmMemoryModalProps> = ({ onClose }) => {
  const [tab, setTab] = useState<MemoryTab>('SEARCH');
  const [error, setError] = useState<string | null>(null);

  // Search state
  const [query, setQuery] = useState('');
  const [searchProject, setSearchProject] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchMode, setSearchMode] = useState<string | null>(null);
  const [embeddingMode, setEmbeddingMode] = useState<string | null>(null);
  const [indexNotice, setIndexNotice] = useState<string | null>(null);
  const [hits, setHits] = useState<WarmMemoryHit[]>([]);

  // Import Chatbot Memory state (v2.8.0)
  const [importProject, setImportProject] = useState('sutra-intranet');
  const [importFormat, setImportFormat] = useState<'gemini' | 'claude' | 'chatgpt' | 'markdown'>('gemini');
  const [importFilename, setImportFilename] = useState('');
  const [importRawText, setImportRawText] = useState('');
  const [importDistill, setImportDistill] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<string | null>(null);

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFilename(file.name);
    if (file.name.toLowerCase().endsWith('.md') || file.name.toLowerCase().endsWith('.txt')) {
      setImportFormat('markdown');
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImportRawText(String(reader.result || '').slice(0, 1500000));
    };
    reader.readAsText(file);
  };

  const handleRunImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importRawText.trim()) {
      setError('Upload a Gemini Takeout JSON, Claude conversations.json, or paste a transcript first.');
      return;
    }
    setImporting(true);
    setError(null);
    setImportResult(null);
    try {
      const res = await importChatbotMemory({
        project: importProject.trim() || 'general',
        sourceFormat: importFormat,
        filename: importFilename || `${importFormat}-export`,
        rawText: importRawText,
        distillWithAi: importDistill,
      });
      setImportResult(
        `Imported ${res.conversationsParsed} conversation(s) → indexed ${res.chunksIndexed} distilled chunk(s) into "${res.project}".`
      );
      setImportRawText('');
      setImportFilename('');
      loadDocs();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  // Index state
  const [title, setTitle] = useState('');
  const [project, setProject] = useState('general');
  const [tagsInput, setTagsInput] = useState('');
  const [content, setContent] = useState('');
  const [indexing, setIndexing] = useState(false);
  const [indexSuccess, setIndexSuccess] = useState<string | null>(null);

  // Docs list state
  const [docs, setDocs] = useState<WarmMemoryDocSummary[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [viewingDoc, setViewingDoc] = useState<WarmMemoryFullDoc | null>(null);
  const [busyDocId, setBusyDocId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [driveNotice, setDriveNotice] = useState<string | null>(null);

  const buildMarkdownExport = (full: WarmMemoryFullDoc): string => {
    const body = (full.stitchedContent || full.content || '').trim();
    if (body.startsWith('#')) return body + '\n';
    return `# ${full.title}\n\n> Project: ${full.project} • Indexed: ${full.createdAt}\n\n${body}\n`;
  };

  const slugifyFilename = (title: string): string => {
    const base = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 70);
    return `${base || 'warm-memory-doc'}.md`;
  };

  const triggerMarkdownDownload = (full: WarmMemoryFullDoc) => {
    const md = buildMarkdownExport(full);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = slugifyFilename(full.title);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleViewFull = async (docId: string) => {
    setBusyDocId(docId);
    setError(null);
    try {
      const full = await getWarmMemoryDoc(docId);
      setViewingDoc(full);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load full document');
    } finally {
      setBusyDocId(null);
    }
  };

  const handleCopyFull = async (docId: string, preloaded?: WarmMemoryFullDoc) => {
    setBusyDocId(docId);
    setError(null);
    try {
      const full = preloaded || (await getWarmMemoryDoc(docId));
      await navigator.clipboard.writeText(buildMarkdownExport(full));
      setCopiedId(docId);
      setTimeout(() => setCopiedId((prev) => (prev === docId ? null : prev)), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to copy document');
    } finally {
      setBusyDocId(null);
    }
  };

  const handleExportYantraPdf = async (docId: string, preloaded?: WarmMemoryFullDoc) => {
    setBusyDocId(docId);
    setError(null);
    try {
      const full = preloaded || (await getWarmMemoryDoc(docId));
      openYantraPdfPrintWindow(full.stitchedContent || full.content, {
        title: full.title,
        project: full.project,
        dateIso: (full.createdAt || '').slice(0, 10) || undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to open Yantra PDF');
    } finally {
      setBusyDocId(null);
    }
  };

  const handleSaveYantraPdfHtmlToDrive = async (docId: string, preloaded?: WarmMemoryFullDoc) => {
    setBusyDocId(docId);
    setError(null);
    setDriveNotice(null);
    try {
      const full = preloaded || (await getWarmMemoryDoc(docId));
      const html = composeYantraPdfHtml(full.stitchedContent || full.content, {
        title: full.title,
        project: full.project,
        dateIso: (full.createdAt || '').slice(0, 10) || undefined,
      });
      const filename = slugifyFilename(full.title).replace(/\.md$/, '.yantra-pdf.html');
      const subpath = full.project === 'sutra-intranet' ? '02_Sutra_CMS/sutra-hub' : '03_Artifacts_Library';
      const res = await uploadToDrive({ subpath, filename, content: html, mimeType: 'text/html' });
      setDriveNotice(`Published Yantra PDF HTML to Sutra_Workspace/${subpath}/${res.name}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish Yantra PDF HTML to Drive');
    } finally {
      setBusyDocId(null);
    }
  };

  const handleSaveToDrive = async (docId: string, preloaded?: WarmMemoryFullDoc) => {
    setBusyDocId(docId);
    setError(null);
    setDriveNotice(null);
    try {
      const full = preloaded || (await getWarmMemoryDoc(docId));
      const md = buildMarkdownExport(full);
      const filename = slugifyFilename(full.title);
      const subpath = full.project === 'sutra-intranet' ? '02_Sutra_CMS/sutra-hub' : '03_Artifacts_Library';
      const res = await uploadToDrive({ subpath, filename, content: md, mimeType: 'text/markdown' });
      setDriveNotice(`Saved to Sutra_Workspace/${subpath}/${res.name}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save to Google Drive');
    } finally {
      setBusyDocId(null);
    }
  };

  const handleDownloadFull = async (docId: string, preloaded?: WarmMemoryFullDoc) => {
    setBusyDocId(docId);
    setError(null);
    try {
      const full = preloaded || (await getWarmMemoryDoc(docId));
      triggerMarkdownDownload(full);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download document');
    } finally {
      setBusyDocId(null);
    }
  };
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadDocs = async () => {
    setLoadingDocs(true);
    setError(null);
    try {
      const res = await listWarmMemoryDocs();
      setDocs(res.docs);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load Warm Memory docs');
    } finally {
      setLoadingDocs(false);
    }
  };

  useEffect(() => {
    if (tab === 'DOCS') {
      loadDocs();
    }
  }, [tab]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setError(null);
    setIndexNotice(null);
    try {
      const res = await searchWarmMemory({
        query: query.trim(),
        project: searchProject.trim() || undefined,
        limit: 8,
      });
      setHits(res.results);
      setSearchMode(res.searchMode);
      setEmbeddingMode(res.embeddingMode);
      if (res.indexNotice) setIndexNotice(res.indexNotice);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Search failed');
    } finally {
      setSearching(false);
    }
  };

  const handleIndex = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setIndexing(true);
    setError(null);
    setIndexSuccess(null);
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await indexWarmMemory({
        title: title.trim(),
        project: project.trim() || 'general',
        content: content.trim(),
        tags,
      });
      setIndexSuccess(
        `Indexed ${res.chunksIndexed} chunk(s) into "${res.project}" (${res.embeddingMode}).`
      );
      setTitle('');
      setContent('');
      setTagsInput('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to index document');
    } finally {
      setIndexing(false);
    }
  };

  const handleDelete = async (docId: string) => {
    setDeletingId(docId);
    setError(null);
    try {
      await deleteWarmMemoryDoc(docId);
      setDocs((prev) => prev.filter((d) => d.docId !== docId));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete chunk');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-masi/55 p-3 backdrop-blur-sm sm:p-5">
      <div className="flex h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-rudraksha/30 bg-shweta shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-rudraksha/20 bg-vibhuti px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-sage" />
            <div>
              <h2 className="font-serif text-lg font-semibold text-masi">
                Warm Memory Vector Search
              </h2>
              <p className="font-telemetry text-[10px] uppercase tracking-wider text-rudraksha">
                Firestore 768-Dim KNN • Reference Library On-Demand Retrieval
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-rudraksha hover:bg-rudraksha/10 hover:text-masi"
            title="Close Warm Memory"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1.5 border-b border-rudraksha/15 bg-shweta px-4 py-2">
          {(
            [
              { id: 'SEARCH', label: 'Search KNN' },
              { id: 'INDEX', label: 'Index Reference' },
              { id: 'IMPORT', label: 'Import Chat' },
              { id: 'DOCS', label: 'Indexed Chunks' },
            ] as Array<{ id: MemoryTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`rounded border px-3 py-1 font-telemetry text-xs transition ${
                tab === t.id
                  ? 'border-agni bg-agni font-bold text-shweta'
                  : 'border-rudraksha/20 bg-vibhuti/60 text-masi hover:border-sage'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="border-b border-agni/30 bg-agni/10 px-4 py-2 font-telemetry text-xs text-agni">
            {error}
          </div>
        )}

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {tab === 'SEARCH' && (
            <div className="space-y-4">
              <form onSubmit={handleSearch} className="flex flex-wrap gap-2">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ask or search across indexed specs, notes, and docs..."
                  className="min-w-[220px] flex-1 rounded border border-rudraksha/25 bg-shweta px-3 py-2 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
                />
                <input
                  value={searchProject}
                  onChange={(e) => setSearchProject(e.target.value)}
                  placeholder="Project filter (optional)"
                  className="w-44 rounded border border-rudraksha/25 bg-shweta px-3 py-2 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={searching || !query.trim()}
                  className="inline-flex items-center gap-1.5 rounded bg-agni px-4 py-2 font-telemetry text-xs font-bold uppercase text-shweta hover:opacity-90 disabled:opacity-50"
                >
                  {searching ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Search className="h-3.5 w-3.5" />
                  )}
                  Search
                </button>
              </form>

              {(searchMode || indexNotice) && (
                <div className="flex flex-wrap items-center gap-2 font-telemetry text-[11px] text-rudraksha">
                  {searchMode && (
                    <span className="rounded border border-sage/35 bg-sage/10 px-2 py-0.5 font-bold text-sage">
                      MODE: {searchMode}
                    </span>
                  )}
                  {embeddingMode && (
                    <span className="rounded border border-rudraksha/25 bg-vibhuti px-2 py-0.5">
                      EMBEDDING: {embeddingMode}
                    </span>
                  )}
                  {indexNotice && <span className="text-agni">{indexNotice}</span>}
                </div>
              )}

              {hits.length === 0 ? (
                <div className="rounded border border-dashed border-rudraksha/25 bg-vibhuti/40 p-8 text-center font-telemetry text-xs text-rudraksha">
                  {searchMode
                    ? 'No matching Warm Memory chunks found. Try indexing a reference document first.'
                    : 'Enter a query above to run a 768-dim Firestore KNN search.'}
                </div>
              ) : (
                <div className="space-y-3">
                  {hits.map((hit) => (
                    <div
                      key={hit.docId}
                      className="rounded border border-rudraksha/20 bg-vibhuti/35 p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-serif text-base font-semibold text-masi">
                            {hit.title}
                          </span>
                          <span className="rounded bg-sage/15 px-1.5 py-0.5 font-telemetry text-[10px] font-bold text-sage">
                            {hit.project}
                          </span>
                          <span className="font-telemetry text-[10px] text-rudraksha">
                            chunk {hit.chunkIndex + 1}/{hit.totalChunks}
                          </span>
                        </div>
                        {hit.distance !== null && (
                          <span className="font-telemetry text-[10px] font-bold text-masi">
                            dist {hit.distance.toFixed(4)}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-masi">
                        {hit.content}
                      </p>
                      {hit.tags.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {hit.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded border border-rudraksha/20 bg-shweta px-1.5 py-0.5 font-telemetry text-[10px] text-rudraksha"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'INDEX' && (
            <form onSubmit={handleIndex} className="space-y-3">
              {indexSuccess && (
                <div className="rounded border border-sage/40 bg-sage/10 px-3 py-2 font-telemetry text-xs font-bold text-sage">
                  {indexSuccess}
                </div>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                    Document Title
                  </label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Yantra Command Architecture Spec"
                    required
                    className="w-full rounded border border-rudraksha/25 bg-shweta px-3 py-2 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                    Project
                  </label>
                  <input
                    value={project}
                    onChange={(e) => setProject(e.target.value)}
                    placeholder="general"
                    className="w-full rounded border border-rudraksha/25 bg-shweta px-3 py-2 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                  Tags (comma-separated, optional)
                </label>
                <input
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="spec, architecture, stage3"
                  className="w-full rounded border border-rudraksha/25 bg-shweta px-3 py-2 font-telemetry text-xs text-masi focus:border-sage focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-telemetry text-[10px] font-bold uppercase text-rudraksha">
                  Content (auto-chunked into 1,200-char overlapping blocks)
                </label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={10}
                  required
                  placeholder="Paste spec text, meeting decisions, or reference documentation..."
                  className="w-full rounded border border-rudraksha/25 bg-shweta p-3 font-mono text-xs leading-relaxed text-masi focus:border-sage focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={indexing || !title.trim() || !content.trim()}
                className="inline-flex items-center gap-1.5 rounded bg-agni px-4 py-2 font-telemetry text-xs font-bold uppercase text-shweta hover:opacity-90 disabled:opacity-50"
              >
                {indexing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <PlusCircle className="h-3.5 w-3.5" />
                )}
                Index into Warm Memory
              </button>
            </form>
          )}

          {tab === 'IMPORT' && (
            <form onSubmit={handleRunImport} className="space-y-3">
              <div className="rounded border border-sage/30 bg-sage/5 p-3 text-xs text-masi">
                <p className="font-bold">Cross-Chatbot Memory Importer</p>
                <p className="mt-1 text-rudraksha">
                  Import Gemini Takeout (<code>My Activity → Gemini Apps → JSON</code>), Claude (<code>conversations.json</code>), ChatGPT exports, or Markdown transcripts. Command strips casual chatter and indexes locked decisions &amp; canons into Firestore Warm Memory.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs">
                  <span className="font-telemetry uppercase text-rudraksha">Source Format</span>
                  <select
                    value={importFormat}
                    onChange={(e) => setImportFormat(e.target.value as 'gemini' | 'claude' | 'chatgpt' | 'markdown')}
                    className="mt-1 w-full rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 text-sm text-masi"
                  >
                    <option value="gemini">Gemini Takeout JSON</option>
                    <option value="claude">Claude conversations.json</option>
                    <option value="chatgpt">ChatGPT conversations.json</option>
                    <option value="markdown">Markdown / Plain Text</option>
                  </select>
                </label>
                <label className="block text-xs">
                  <span className="font-telemetry uppercase text-rudraksha">Target Project Slug</span>
                  <input
                    value={importProject}
                    onChange={(e) => setImportProject(e.target.value)}
                    placeholder="e.g., sutra-intranet, sanchaya"
                    className="mt-1 w-full rounded border border-rudraksha/25 bg-shweta px-2.5 py-1.5 text-sm text-masi"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="file"
                  accept=".json,.md,.txt"
                  onChange={handleImportFile}
                  className="text-xs text-masi"
                />
                <label className="inline-flex items-center gap-1.5 text-xs text-masi">
                  <input
                    type="checkbox"
                    checked={importDistill}
                    onChange={(e) => setImportDistill(e.target.checked)}
                  />
                  Distill decisions &amp; canons with Gemini before indexing
                </label>
              </div>
              <textarea
                rows={5}
                value={importRawText}
                onChange={(e) => setImportRawText(e.target.value)}
                placeholder="Or paste raw transcript / JSON snippet here..."
                className="w-full rounded border border-rudraksha/25 bg-shweta p-2.5 font-telemetry text-xs text-masi"
              />
              {importResult && (
                <div className="rounded border border-sage/40 bg-sage/10 px-3 py-2 font-telemetry text-xs text-sage">
                  {importResult}
                </div>
              )}
              <button
                type="submit"
                disabled={importing}
                className="inline-flex items-center gap-1.5 rounded bg-masi px-4 py-2 font-telemetry text-xs font-bold uppercase text-shweta hover:bg-terracotta disabled:opacity-50"
              >
                {importing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PlusCircle className="h-3.5 w-3.5" />}
                {importing ? 'Distilling & Indexing...' : 'Distill & Index Into Warm Memory'}
              </button>
            </form>
          )}

          {tab === 'DOCS' && (
            viewingDoc ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rudraksha/20 pb-2.5">
                  <button
                    onClick={() => setViewingDoc(null)}
                    className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2.5 py-1 font-telemetry text-[11px] font-bold text-masi hover:border-terracotta"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to Chunks
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleCopyFull(viewingDoc.docId, viewingDoc)}
                      className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2.5 py-1 font-telemetry text-[11px] font-bold text-masi hover:border-sage hover:text-sage"
                    >
                      {copiedId === viewingDoc.docId ? (
                        <Check className="h-3.5 w-3.5 text-sage" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedId === viewingDoc.docId ? 'Copied' : 'Copy MD'}
                    </button>
                    <button
                      onClick={() => handleSaveToDrive(viewingDoc.docId, viewingDoc)}
                      disabled={busyDocId === viewingDoc.docId}
                      className="inline-flex items-center gap-1 rounded border border-sage/40 bg-sage/10 px-2.5 py-1 font-telemetry text-[11px] font-bold text-sage hover:bg-sage hover:text-shweta disabled:opacity-40"
                    >
                      <HardDrive className="h-3.5 w-3.5" />
                      Save to Drive
                    </button>
                    <button
                      onClick={() => handleExportYantraPdf(viewingDoc.docId, viewingDoc)}
                      disabled={busyDocId === viewingDoc.docId}
                      className="inline-flex items-center gap-1 rounded border border-terracotta/40 bg-terracotta/10 px-2.5 py-1 font-telemetry text-[11px] font-bold text-terracotta hover:bg-terracotta hover:text-shweta disabled:opacity-40"
                      title="Open Sutra Print Yantra PDF (EB Garamond + Space Mono)"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Yantra PDF
                    </button>
                    <button
                      onClick={() => handleSaveYantraPdfHtmlToDrive(viewingDoc.docId, viewingDoc)}
                      disabled={busyDocId === viewingDoc.docId}
                      className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2.5 py-1 font-telemetry text-[11px] font-bold text-masi hover:border-terracotta hover:text-terracotta disabled:opacity-40"
                      title="Save print-ready Yantra PDF HTML to Sutra_Workspace"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Save Print HTML
                    </button>
                    <button
                      onClick={() => handleDownloadFull(viewingDoc.docId, viewingDoc)}
                      className="inline-flex items-center gap-1 rounded bg-masi px-3 py-1 font-telemetry text-[11px] font-bold text-shweta hover:bg-terracotta"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download .md
                    </button>
                  </div>
                </div>

                {driveNotice && (
                  <div className="rounded border border-sage/40 bg-sage/10 px-3 py-2 font-telemetry text-xs text-sage">
                    {driveNotice}
                  </div>
                )}
                <div className="rounded border border-rudraksha/20 bg-vibhuti/40 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-serif text-base font-bold text-masi">{viewingDoc.title}</h3>
                    <span className="rounded bg-sage/15 px-1.5 py-0.5 font-telemetry text-[10px] font-bold text-sage">
                      {viewingDoc.project}
                    </span>
                    <span className="font-telemetry text-[10px] text-rudraksha">
                      Stitched {viewingDoc.chunksStitched}/{viewingDoc.totalChunks} chunk(s) • {(viewingDoc.stitchedContent || '').length.toLocaleString()} chars
                    </span>
                  </div>
                </div>

                <pre className="max-h-[52vh] overflow-y-auto whitespace-pre-wrap break-words rounded border border-rudraksha/25 bg-shweta p-4 font-mono text-xs leading-relaxed text-masi">
                  {viewingDoc.stitchedContent || viewingDoc.content}
                </pre>
              </div>
            ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-telemetry text-xs text-rudraksha">
                  Showing {docs.length} indexed chunk(s)
                </span>
                <button
                  onClick={loadDocs}
                  disabled={loadingDocs}
                  className="inline-flex items-center gap-1 rounded border border-sage/40 bg-sage/10 px-2.5 py-1 font-telemetry text-[11px] font-bold text-sage hover:bg-sage hover:text-shweta"
                >
                  <RefreshCw className={`h-3 w-3 ${loadingDocs ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              {loadingDocs ? (
                <div className="flex items-center justify-center gap-2 py-10 font-telemetry text-xs text-rudraksha">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading indexed chunks...
                </div>
              ) : docs.length === 0 ? (
                <div className="rounded border border-dashed border-rudraksha/25 bg-vibhuti/40 p-8 text-center font-telemetry text-xs text-rudraksha">
                  No Warm Memory chunks indexed yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {docs.map((doc) => (
                    <div
                      key={doc.docId}
                      className="flex items-start justify-between gap-3 rounded border border-rudraksha/20 bg-vibhuti/35 p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-serif text-sm font-semibold text-masi">
                            {doc.title}
                          </span>
                          <span className="rounded bg-sage/15 px-1.5 py-0.5 font-telemetry text-[10px] font-bold text-sage">
                            {doc.project}
                          </span>
                          <span className="font-telemetry text-[10px] text-rudraksha">
                            {doc.chunkIndex + 1}/{doc.totalChunks} • {doc.embeddingMode}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 font-sans text-xs text-rudraksha">
                          {doc.preview}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          onClick={() => handleViewFull(doc.docId)}
                          disabled={busyDocId === doc.docId}
                          className="inline-flex items-center gap-1 rounded border border-rudraksha/25 bg-shweta px-2 py-1 font-telemetry text-[10px] font-bold text-masi hover:border-terracotta disabled:opacity-40"
                          title="View full stitched document"
                        >
                          {busyDocId === doc.docId ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Eye className="h-3 w-3 text-terracotta" />
                          )}
                          <span className="hidden sm:inline">View</span>
                        </button>
                        <button
                          onClick={() => handleCopyFull(doc.docId)}
                          disabled={busyDocId === doc.docId}
                          className="rounded border border-rudraksha/25 bg-shweta p-1.5 text-rudraksha hover:border-sage hover:text-sage disabled:opacity-40"
                          title="Copy full stitched Markdown"
                        >
                          {copiedId === doc.docId ? (
                            <Check className="h-3.5 w-3.5 text-sage" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          onClick={() => handleDownloadFull(doc.docId)}
                          disabled={busyDocId === doc.docId}
                          className="rounded border border-rudraksha/25 bg-shweta p-1.5 text-masi hover:border-terracotta hover:text-terracotta disabled:opacity-40"
                          title="Download full stitched .md file"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(doc.docId)}
                          disabled={deletingId === doc.docId}
                          className="rounded p-1.5 text-rudraksha hover:bg-agni/10 hover:text-agni disabled:opacity-40"
                          title="Delete chunk"
                        >
                          {deletingId === doc.docId ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            )
          )}
        </div>
      </div>
    </div>
  );
};
