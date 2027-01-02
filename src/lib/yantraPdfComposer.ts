export interface YantraPdfDocOptions {
  title: string;
  project?: string;
  dateIso?: string;
  author?: string;
  includeCover?: boolean;
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function markdownToYantraHtml(markdown: string): string {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let inList = false;
  let inCode = false;

  const flushList = () => {
    if (inList) {
      out.push('</ul>');
      inList = false;
    }
  };

  const inline = (s: string) =>
    escapeHtml(s)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');

  for (const raw of lines) {
    if (raw.trim().startsWith('```')) {
      flushList();
      if (!inCode) {
        out.push('<pre><code>');
        inCode = true;
      } else {
        out.push('</code></pre>');
        inCode = false;
      }
      continue;
    }
    if (inCode) {
      out.push(escapeHtml(raw));
      continue;
    }
    const trimmed = raw.trim();
    if (!trimmed) {
      flushList();
      continue;
    }
    if (trimmed === '---' || trimmed === '***') {
      flushList();
      out.push('<hr />');
    } else if (trimmed.startsWith('### ')) {
      flushList();
      out.push(`<h3>${inline(trimmed.slice(4))}</h3>`);
    } else if (trimmed.startsWith('## ')) {
      flushList();
      out.push(`<h2>${inline(trimmed.slice(3))}</h2>`);
    } else if (trimmed.startsWith('# ')) {
      flushList();
      out.push(`<h1>${inline(trimmed.slice(2))}</h1>`);
    } else if (trimmed.startsWith('> ')) {
      flushList();
      out.push(`<blockquote>${inline(trimmed.slice(2))}</blockquote>`);
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      if (!inList) {
        out.push('<ul>');
        inList = true;
      }
      out.push(`<li>${inline(trimmed.slice(2))}</li>`);
    } else {
      flushList();
      out.push(`<p>${inline(trimmed)}</p>`);
    }
  }
  flushList();
  return out.join('\n');
}

export function composeYantraPdfHtml(markdown: string, opts: YantraPdfDocOptions): string {
  const dateLabel = opts.dateIso || new Date().toISOString().slice(0, 10);
  const projectLabel = (opts.project || 'SUTRA').toUpperCase();
  const bodyHtml = markdownToYantraHtml(markdown);

  const coverHtml =
    opts.includeCover !== false
      ? `<section class="yantra-cover">
          <div class="yantra-kicker">${escapeHtml(projectLabel)} &bull; ${escapeHtml(dateLabel)}</div>
          <h1 class="yantra-cover-title">${escapeHtml(opts.title)}</h1>
          <div class="yantra-cover-meta">Published via Yantra PDF &bull; Sutra Dhyan Print Standard</div>
        </section>`
      : '';

  return `<!doctype html>
<html lang="en" data-yantra-theme="sutra-print">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(opts.title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,600;0,700;1,400&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: A4;
      margin: 22mm 20mm 22mm 20mm;
      background: #FFFFFF;
      @bottom-left {
        content: "${escapeHtml(opts.title).replace(/"/g, '')}";
        font-family: "Space Mono", monospace;
        font-size: 8pt;
        color: #5C5852;
      }
      @bottom-right {
        content: "Page " counter(page) " of " counter(pages);
        font-family: "Space Mono", monospace;
        font-size: 8pt;
        color: #5C5852;
      }
    }
    @page :first {
      @bottom-left { content: none; }
      @bottom-right { content: none; }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      background: #FFFFFF;
      color: #1C1E21;
      font-family: "EB Garamond", Garamond, Georgia, serif;
      font-size: 11.5pt;
      line-height: 1.58;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .yantra-cover {
      page-break-after: always;
      min-height: 235mm;
      display: flex;
      flex-direction: column;
      justify-content: center;
      border-left: 3pt solid #B85A3A;
      padding-left: 16mm;
    }
    .yantra-kicker {
      font-family: "Space Mono", monospace;
      font-size: 9pt;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #B85A3A;
      margin-bottom: 6mm;
    }
    .yantra-cover-title {
      font-size: 28pt;
      line-height: 1.2;
      margin: 0 0 8mm 0;
      color: #1C1E21;
    }
    .yantra-cover-meta {
      font-family: "Space Mono", monospace;
      font-size: 8.5pt;
      color: #4A6B5D;
    }
    main { max-width: 170mm; margin: 0 auto; }
    h1 { font-size: 20pt; color: #1C1E21; border-bottom: 0.75pt solid #D9D4CC; padding-bottom: 2mm; margin-top: 8mm; }
    h2 { font-size: 15pt; color: #B85A3A; margin-top: 7mm; }
    h3 { font-size: 12.5pt; color: #4A6B5D; margin-top: 5mm; }
    p { margin: 0 0 3.5mm 0; }
    ul { margin: 0 0 4mm 0; padding-left: 6mm; }
    li { margin-bottom: 1.5mm; }
    blockquote {
      margin: 4mm 0;
      padding: 2mm 4mm;
      border-left: 2pt solid #D49B35;
      background: #F8F7F4;
      color: #4A4A4A;
    }
    code {
      font-family: "Space Mono", monospace;
      font-size: 9pt;
      background: #F3EFE6;
      padding: 0.4mm 1.2mm;
      border-radius: 2pt;
    }
    pre {
      background: #F8F7F4;
      border: 0.5pt solid #D9D4CC;
      padding: 3mm 4mm;
      overflow-x: auto;
      font-family: "Space Mono", monospace;
      font-size: 8.5pt;
      line-height: 1.45;
    }
    pre code { background: none; padding: 0; }
    hr { border: none; border-top: 0.5pt solid #D9D4CC; margin: 6mm 0; }
    @media screen {
      body { padding: 14mm; background: #F3EFE6; }
      .yantra-cover, main { background: #FFFFFF; padding: 16mm; box-shadow: 0 2px 12px rgba(28,30,33,0.08); margin-bottom: 10mm; }
    }
  </style>
</head>
<body>
  ${coverHtml}
  <main>${bodyHtml}</main>
</body>
</html>`;
}

export function openYantraPdfPrintWindow(markdown: string, opts: YantraPdfDocOptions): void {
  const html = composeYantraPdfHtml(markdown, opts);
  const win = window.open('', '_blank');
  if (!win) {
    throw new Error('Popup blocked. Please allow popups for Command to open Yantra PDF Print.');
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    try {
      win.print();
    } catch {
      // ignore
    }
  }, 500);
}
