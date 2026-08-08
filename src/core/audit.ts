import path from 'node:path';
import { appendFile, mkdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { pathExists } from '../utils/fs.js';

export interface AuditEntry {
  action: string;
  ok: boolean;
  detail?: Record<string, unknown>;
  cwd?: string;
}

function auditDir(): string {
  return process.env.CWS_AUDIT_DIR || path.join(homedir(), '.cws');
}

export function auditLogPath(): string {
  return path.join(auditDir(), 'audit.log');
}

export async function writeAudit(entry: AuditEntry): Promise<void> {
  if (process.env.CWS_AUDIT === '0') return;
  try {
    const dir = auditDir();
    await mkdir(dir, { recursive: true });
    const line = JSON.stringify({
      ts: new Date().toISOString(),
      user: process.env.USER || process.env.USERNAME || 'unknown',
      cwd: entry.cwd ?? process.cwd(),
      action: entry.action,
      ok: entry.ok,
      detail: entry.detail ?? {},
    });
    await appendFile(auditLogPath(), `${line}\n`, 'utf8');
  } catch {
    // never fail the main command because of audit logging
  }
}

export async function auditEnabled(): Promise<boolean> {
  if (process.env.CWS_AUDIT === '0') return false;
  return pathExists(auditDir()).catch(() => false);
}
