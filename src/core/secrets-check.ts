import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathExists, readTextFile } from '../utils/fs.js';

export interface SecretRisk {
  level: 'error' | 'warn';
  code: string;
  message: string;
  path?: string;
}

const SENSITIVE_NAME =
  /(^|\/)(\.env|\.env\..+|credentials\.json|client_secret.*\.json|.*refresh.?token.*|.*api[_-]?secret.*)$/i;

const SENSITIVE_CONTENT =
  /(client_secret|refresh_token|CWS_CLIENT_SECRET|CWS_REFRESH_TOKEN|CWS_FIREFOX_API_SECRET|CWS_EDGE_CLIENT_SECRET)\s*[:=]/i;

function runGit(args: string[], cwd: string): Promise<string> {
  return new Promise((resolve) => {
    const child = spawn('git', args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.on('close', (code) => resolve(code === 0 ? out : ''));
    child.on('error', () => resolve(''));
  });
}

export async function checkSecretsInGit(
  cwd = process.cwd(),
): Promise<SecretRisk[]> {
  const risks: SecretRisk[] = [];
  if (!(await pathExists(path.join(cwd, '.git')))) {
    return risks;
  }

  const tracked = await runGit(['ls-files'], cwd);
  if (!tracked.trim()) return risks;

  const files = tracked.split(/\r?\n/).filter(Boolean);
  for (const file of files) {
    if (SENSITIVE_NAME.test(file)) {
      risks.push({
        level: 'error',
        code: 'secret-tracked',
        message: `Sensitive file is tracked by git: ${file}`,
        path: file,
      });
      continue;
    }
    if (!/\.(json|js|ts|mjs|cjs|env|yml|yaml|md|txt)$/i.test(file)) continue;
    if (file.includes('node_modules/') || file.startsWith('dist/')) continue;
    try {
      const abs = path.join(cwd, file);
      if (!(await pathExists(abs))) continue;
      const text = await readTextFile(abs);
      // skip huge files
      if (text.length > 200_000) continue;
      if (SENSITIVE_CONTENT.test(text) && !file.includes('credentials.md') && !file.includes('.env.example')) {
        // ignore placeholders
        if (/your-|xxxx|example\.com|\*\*\*\*/i.test(text) && !/["']ya29\.|["']1\//.test(text)) {
          continue;
        }
        if (
          /CWS_CLIENT_SECRET\s*=\s*.+/m.test(text) ||
          /"clientSecret"\s*:\s*"[^"]+"/m.test(text) ||
          /"refreshToken"\s*:\s*"[^"]+"/m.test(text)
        ) {
          const looksEmpty =
            /"clientSecret"\s*:\s*""/.test(text) &&
            /"refreshToken"\s*:\s*""/.test(text);
          if (looksEmpty && !/CWS_CLIENT_SECRET\s*=\s*\S+/.test(text)) continue;
          if (/"clientSecret"\s*:\s*""/.test(text) && !/"refreshToken"\s*:\s*"[^"]+"/.test(text.replace(/""/g, ''))) {
            // empty strings in template config are ok
            if (/"clientSecret"\s*:\s*""/.test(text) && /"refreshToken"\s*:\s*""/.test(text)) {
              continue;
            }
          }
          if (
            (/"clientSecret"\s*:\s*"[^"]+"/.test(text) &&
              !/"clientSecret"\s*:\s*""/.test(text)) ||
            (/"refreshToken"\s*:\s*"[^"]+"/.test(text) &&
              !/"refreshToken"\s*:\s*""/.test(text)) ||
            /CWS_CLIENT_SECRET\s*=\s*\S+/.test(text) ||
            /CWS_REFRESH_TOKEN\s*=\s*\S+/.test(text)
          ) {
            risks.push({
              level: 'error',
              code: 'secret-in-tracked-file',
              message: `Possible secret value in tracked file: ${file}`,
              path: file,
            });
          }
        }
      }
    } catch {
      /* ignore unreadable */
    }
  }

  // .gitignore should mention .env
  const gi = path.join(cwd, '.gitignore');
  if (await pathExists(gi)) {
    const text = await readTextFile(gi);
    if (!text.split(/\r?\n/).some((l) => l.trim() === '.env' || l.trim() === '.env*')) {
      risks.push({
        level: 'warn',
        code: 'gitignore-env',
        message: '.gitignore does not ignore .env — add `.env` to avoid accidental commits',
      });
    }
  } else {
    risks.push({
      level: 'warn',
      code: 'no-gitignore',
      message: 'No .gitignore found — create one and ignore .env / secrets',
    });
  }

  return risks;
}
