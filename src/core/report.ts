import path from 'node:path';
import type { ChecklistResult, CwsConfig } from '../types.js';
import { summarizeChecklist } from './checklist/runner.js';
import { ensureDir, writeTextFile } from '../utils/fs.js';

export interface ReportOptions {
  format: 'html' | 'md' | 'json';
  outPath: string;
  title?: string;
}

export async function writeChecklistReport(
  results: ChecklistResult[],
  config: CwsConfig,
  options: ReportOptions,
): Promise<string> {
  const summary = summarizeChecklist(results);
  const title = options.title ?? 'chrome-store-cli checklist report';
  await ensureDir(path.dirname(path.resolve(options.outPath)));

  if (options.format === 'json') {
    const payload = {
      generatedAt: new Date().toISOString(),
      title,
      summary,
      config: {
        extensionId: config.extensionId,
        sourceDir: config.sourceDir,
        env: config.env,
        extension: config.defaultExtension,
      },
      results: results.map((r) => ({
        id: r.item.id,
        category: r.item.category,
        title: r.item.title,
        required: r.item.required,
        status: r.status,
        message: r.message,
      })),
    };
    await writeTextFile(options.outPath, JSON.stringify(payload, null, 2));
    return options.outPath;
  }

  if (options.format === 'md') {
    const lines = [
      `# ${title}`,
      '',
      `Generated: ${new Date().toISOString()}`,
      '',
      `## Summary`,
      '',
      `- Passed: ${summary.pass}`,
      `- Failed: ${summary.fail}`,
      `- Warnings: ${summary.warn}`,
      `- Manual: ${summary.manual}`,
      `- Required failed: ${summary.requiredFailed}`,
      '',
      `## Results`,
      '',
    ];
    let category = '';
    for (const r of results) {
      if (r.item.category !== category) {
        category = r.item.category;
        lines.push(`### ${category}`, '');
      }
      lines.push(
        `- **[${r.status.toUpperCase()}]** ${r.item.title}${r.item.required ? '' : ' _(optional)_'}${r.message ? ` — ${r.message}` : ''}`,
      );
    }
    lines.push('');
    await writeTextFile(options.outPath, lines.join('\n'));
    return options.outPath;
  }

  // HTML
  const rows = results
    .map((r) => {
      const cls = r.status;
      return `<tr class="${cls}"><td>${escapeHtml(r.item.category)}</td><td>${escapeHtml(r.item.title)}</td><td><span class="badge ${cls}">${r.status}</span></td><td>${escapeHtml(r.message ?? '')}</td></tr>`;
    })
    .join('\n');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>
    :root { --bg:#0f1419; --card:#1a2332; --text:#e7ecf3; --muted:#9aa7b8; --pass:#3dd68c; --fail:#f07178; --warn:#ffcc66; --manual:#59c2ff; }
    body { margin:0; font-family: "IBM Plex Sans", "Segoe UI", sans-serif; background: radial-gradient(1200px 600px at 10% -10%, #1b3a4b, transparent), var(--bg); color: var(--text); }
    main { max-width: 960px; margin: 40px auto; padding: 0 20px 60px; }
    h1 { font-size: 1.8rem; margin-bottom: 0.2rem; }
    .meta { color: var(--muted); margin-bottom: 1.5rem; }
    .cards { display:grid; grid-template-columns: repeat(4,1fr); gap:12px; margin-bottom: 24px; }
    .card { background: var(--card); border-radius: 12px; padding: 16px; }
    .card b { display:block; font-size: 1.4rem; }
    table { width:100%; border-collapse: collapse; background: var(--card); border-radius: 12px; overflow:hidden; }
    th, td { text-align:left; padding: 12px 14px; border-bottom: 1px solid #243044; font-size: 0.95rem; }
    th { color: var(--muted); font-weight: 600; }
    .badge { text-transform:uppercase; font-size: 0.72rem; letter-spacing: .04em; padding: 3px 8px; border-radius: 999px; }
    .badge.pass { background: color-mix(in oklab, var(--pass) 25%, transparent); color: var(--pass); }
    .badge.fail { background: color-mix(in oklab, var(--fail) 25%, transparent); color: var(--fail); }
    .badge.warn { background: color-mix(in oklab, var(--warn) 25%, transparent); color: var(--warn); }
    .badge.manual { background: color-mix(in oklab, var(--manual) 25%, transparent); color: var(--manual); }
    footer { margin-top: 24px; color: var(--muted); font-size: 0.85rem; }
    @media (max-width: 720px) { .cards { grid-template-columns: repeat(2,1fr); } }
  </style>
</head>
<body>
  <main>
    <h1>${escapeHtml(title)}</h1>
    <p class="meta">Generated ${escapeHtml(new Date().toISOString())}${config.extensionId ? ` · extension ${escapeHtml(config.extensionId)}` : ''}${config.env ? ` · env ${escapeHtml(config.env)}` : ''}</p>
    <div class="cards">
      <div class="card"><span>Passed</span><b>${summary.pass}</b></div>
      <div class="card"><span>Failed</span><b>${summary.fail}</b></div>
      <div class="card"><span>Warnings</span><b>${summary.warn}</b></div>
      <div class="card"><span>Manual</span><b>${summary.manual}</b></div>
    </div>
    <table>
      <thead><tr><th>Category</th><th>Item</th><th>Status</th><th>Detail</th></tr></thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
    <footer>Generated by chrome-store-cli · Unofficial tool, not affiliated with Google.</footer>
  </main>
</body>
</html>
`;
  await writeTextFile(options.outPath, html);
  return options.outPath;
}

function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
