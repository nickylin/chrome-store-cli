#!/usr/bin/env node
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CLI = path.join(ROOT, 'dist/bin/cws.js');

const results = [];

function log(msg) {
  console.log(msg);
}

function createSolidPng(width, height, rgba = [37, 99, 235, 255]) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const rowSize = 1 + width * 4;
  const raw = Buffer.alloc(rowSize * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * rowSize;
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const i = rowStart + 1 + x * 4;
      raw[i] = rgba[0];
      raw[i + 1] = rgba[1];
      raw[i + 2] = rgba[2];
      raw[i + 3] = rgba[3];
    }
  }
  const compressed = deflateSync(raw);
  const chunk = (type, data) => {
    const typeBuf = Buffer.from(type, 'ascii');
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    let c = 0xffffffff;
    const buf = Buffer.concat([typeBuf, data]);
    for (let i = 0; i < buf.length; i++) {
      c ^= buf[i];
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE((c ^ 0xffffffff) >>> 0, 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  };
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

async function run(cwd, args, expectCode = 0) {
  const code = await new Promise((resolve) => {
    const child = spawn(process.execPath, [CLI, ...args], {
      cwd,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('close', (c) => resolve({ code: c ?? 1, out, err }));
  });
  const ok = code.code === expectCode;
  results.push({
    cmd: `cws ${args.join(' ')}`,
    expectCode,
    code: code.code,
    ok,
    out: code.out.slice(0, 800),
    err: code.err.slice(0, 400),
  });
  if (!ok) {
    log(`FAIL: cws ${args.join(' ')} exit=${code.code} expected=${expectCode}`);
    if (code.out) log(code.out);
    if (code.err) log(code.err);
  } else {
    log(`PASS: cws ${args.join(' ')}`);
  }
  return code;
}

async function main() {
  log('== chrome-store-cli selftest ==');
  const work = await mkdtemp(path.join(tmpdir(), 'cws-selftest-'));
  log(`WORKDIR=${work}`);

  await mkdir(path.join(work, 'extension/icons'), { recursive: true });
  await mkdir(path.join(work, 'store/screenshots'), { recursive: true });
  await writeFile(
    path.join(work, 'extension/manifest.json'),
    JSON.stringify(
      {
        manifest_version: 3,
        name: 'Selftest Ext',
        version: '1.0.0',
        description: 'Selftest extension',
        icons: { 128: 'icons/icon128.png' },
        permissions: ['storage', 'activeTab'],
        host_permissions: ['https://example.com/*'],
      },
      null,
      2,
    ),
  );
  await writeFile(
    path.join(work, 'extension/icons/icon128.png'),
    createSolidPng(128, 128),
  );
  await writeFile(
    path.join(work, 'store/screenshots/shot.png'),
    createSolidPng(1280, 800),
  );
  await writeFile(
    path.join(work, 'extension/popup.html'),
    '<html><body>hi</body></html>',
  );
  await writeFile(
    path.join(work, 'CHANGELOG.md'),
    '# Changelog\n\n## [1.0.0] — 2026-08-08\n\n- Selftest release notes\n',
  );
  // Ensure .gitignore exists so auth can append .env
  await writeFile(path.join(work, '.gitignore'), 'node_modules\n.env\n');

  await run(work, ['--version'], 0);
  await run(work, ['init', '-y'], 0);
  await run(work, ['config', 'set', 'sourceDir', './extension'], 0);
  await run(work, ['config', 'set', 'extensionId', 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'], 0);
  await run(work, ['config', 'set', 'publisherId', '1234567890'], 0);
  await run(work, ['config', 'set', 'firefox.addonId', '{selftest@example.com}'], 0);
  await run(work, ['config', 'set', 'firefox.apiKey', 'user:key'], 0);
  await run(work, ['config', 'set', 'firefox.apiSecret', 'secret'], 0);
  await run(work, ['config', 'set', 'edge.productId', 'product'], 0);
  await run(work, ['config', 'set', 'edge.clientId', 'client'], 0);
  await run(work, ['config', 'set', 'edge.clientSecret', 'secret'], 0);
  await run(work, ['config', 'set', 'edge.tenantId', 'tenant'], 0);

  // auth wizard non-interactive with env already empty → still writes nothing harmful;
  // seed env via --yes after exporting in child is hard; use print-env path instead
  await run(work, ['auth', 'chrome', '--print-env', '--yes'], 0);

  await run(work, ['prepare', '--force'], 0);
  await run(work, ['prepare', '--locales', 'en,zh_CN', '--description', '--force'], 0);
  await run(work, ['materials', 'generate', '--force'], 0);
  await run(work, ['materials', 'translate', '--locales', 'ja', '--force'], 0);
  await run(work, ['materials', 'check'], 0);
  await run(work, ['materials', 'check', '--requirements'], 0);
  await run(work, ['permissions'], 0);
  await run(work, ['scan'], 0);
  await run(work, ['list'], 0);
  await run(work, ['checklist'], 1); // missing oauth
  await run(work, ['doctor'], 1);
  await run(work, ['preflight', '--skip-checklist'], 0);
  await run(work, ['preflight'], 1); // checklist still fails oauth
  await run(work, ['pack', '--out', './out.zip'], 0);
  await run(work, ['permissions', '--diff'], 0);
  await run(work, ['whatsnew', '--stdout'], 0);
  await run(work, ['review-notes', '--stdout'], 0);
  await run(work, ['adapt', 'firefox', '--gecko-id', '{selftest@example.com}'], 0);
  await run(work, ['tutorial', '--dir', './.cws/tutorial-demo', '--skip-run'], 0);
  await run(work, ['reject-help', 'privacy'], 0);
  await run(work, ['reject-help', '--list'], 0);
  await run(work, ['action-init', '--force'], 0);
  await run(work, ['report', '--format', 'html', '--out', './store/report.html'], 0);
  await run(work, ['report', '--format', 'md', '--out', './store/report.md'], 0);
  await run(work, ['version', 'patch', '--dry-run'], 0);
  await run(work, ['version', 'patch', '--message', 'selftest bump'], 0);
  await run(work, ['release', '--bump', 'none', '--skip-build', '--dry-run', '--skip-preflight'], 0);
  await run(work, ['firefox', 'upload', '--zip', './out.zip', '--dry-run'], 0);
  await run(work, ['edge', 'upload', '--zip', './out.zip', '--dry-run'], 0);
  await run(work, ['multi', 'publish', '--stores', 'firefox,edge', '--zip', './out.zip', '--dry-run'], 0);
  await run(work, ['status'], 1); // no chrome oauth
  await run(work, ['upload', '--zip', './out.zip'], 1);
  await run(work, ['publish'], 1);

  const mono = path.join(work, 'mono');
  await mkdir(mono, { recursive: true });
  await run(mono, ['init', '-y', '--monorepo'], 0);

  const reportDir = path.join(ROOT, 'tests/reports');
  await mkdir(reportDir, { recursive: true });
  const passed = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok).length;
  const md = [
    '# chrome-store-cli Selftest Report',
    '',
    `Generated: ${new Date().toISOString()}`,
    '',
    `## Summary`,
    '',
    `- Total: ${results.length}`,
    `- Passed: ${passed}`,
    `- Failed: ${failed}`,
    `- Workdir: \`${work}\``,
    '',
    `## Cases`,
    '',
    '| Result | Command | Exit | Expected |',
    '|---|---|---:|---:|',
    ...results.map(
      (r) =>
        `| ${r.ok ? 'PASS' : 'FAIL'} | \`${r.cmd}\` | ${r.code} | ${r.expectCode} |`,
    ),
    '',
    failed
      ? '## Failures\n\n' +
        results
          .filter((r) => !r.ok)
          .map((r) => `### ${r.cmd}\n\n\`\`\`\n${r.out}\n${r.err}\n\`\`\`\n`)
          .join('\n')
      : '## Notes\n\nAll local/selftest cases passed. Live store API calls require real credentials; dry-run and expected credential failures are covered.\n',
    '',
  ].join('\n');

  const outPath = path.join(reportDir, 'latest-report.md');
  await writeFile(outPath, md);
  log(`\nReport written: ${outPath}`);
  log(`Passed ${passed}/${results.length}`);

  if (process.env.CLEAN === '1') await rm(work, { recursive: true, force: true });
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
