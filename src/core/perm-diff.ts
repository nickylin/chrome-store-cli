import path from 'node:path';
import type { ManifestV3 } from '../types.js';
import {
  ensureDir,
  pathExists,
  readJsonFile,
  writeJsonFile,
} from '../utils/fs.js';
import { loadManifest } from '../utils/manifest.js';

export interface PermissionSnapshot {
  savedAt: string;
  version?: string;
  permissions: string[];
  host_permissions: string[];
  optional_permissions: string[];
}

export interface PermissionDiff {
  added: string[];
  removed: string[];
  unchanged: string[];
  baseline?: PermissionSnapshot;
  current: PermissionSnapshot;
}

function snapshotPath(cwd = process.cwd()): string {
  return path.join(cwd, '.cws', 'last-manifest.json');
}

function collect(manifest: ManifestV3): string[] {
  return [
    ...(manifest.permissions ?? []),
    ...(manifest.host_permissions ?? []),
    ...(manifest.optional_permissions ?? []),
  ].sort();
}

export function toSnapshot(manifest: ManifestV3): PermissionSnapshot {
  return {
    savedAt: new Date().toISOString(),
    version: manifest.version,
    permissions: [...(manifest.permissions ?? [])].sort(),
    host_permissions: [...(manifest.host_permissions ?? [])].sort(),
    optional_permissions: [...(manifest.optional_permissions ?? [])].sort(),
  };
}

export async function savePermissionSnapshot(
  manifest: ManifestV3,
  cwd = process.cwd(),
): Promise<string> {
  const file = snapshotPath(cwd);
  await ensureDir(path.dirname(file));
  await writeJsonFile(file, toSnapshot(manifest));
  return file;
}

export async function loadPermissionSnapshot(
  cwd = process.cwd(),
): Promise<PermissionSnapshot | undefined> {
  const file = snapshotPath(cwd);
  if (!(await pathExists(file))) return undefined;
  return readJsonFile<PermissionSnapshot>(file);
}

export function diffPermissionLists(
  previous: string[],
  current: string[],
): Pick<PermissionDiff, 'added' | 'removed' | 'unchanged'> {
  const prev = new Set(previous);
  const curr = new Set(current);
  const added = [...curr].filter((p) => !prev.has(p)).sort();
  const removed = [...prev].filter((p) => !curr.has(p)).sort();
  const unchanged = [...curr].filter((p) => prev.has(p)).sort();
  return { added, removed, unchanged };
}

export async function diffPermissionsAgainstSnapshot(
  sourceDir: string,
  cwd = process.cwd(),
): Promise<PermissionDiff> {
  const manifest = await loadManifest(path.resolve(cwd, sourceDir));
  const current = toSnapshot(manifest);
  const baseline = await loadPermissionSnapshot(cwd);
  const previous = baseline
    ? [
        ...baseline.permissions,
        ...baseline.host_permissions,
        ...baseline.optional_permissions,
      ]
    : [];
  const { added, removed, unchanged } = diffPermissionLists(
    previous,
    collect(manifest),
  );
  return { added, removed, unchanged, baseline, current };
}
