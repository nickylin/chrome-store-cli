import path from 'node:path';
import fs from 'fs-extra';

export async function pathExists(target: string): Promise<boolean> {
  return fs.pathExists(target);
}

export async function ensureDir(target: string): Promise<void> {
  await fs.ensureDir(target);
}

export async function readJsonFile<T>(filePath: string): Promise<T> {
  return fs.readJson(filePath) as Promise<T>;
}

export async function writeJsonFile(
  filePath: string,
  data: unknown,
  spaces = 2,
): Promise<void> {
  await fs.writeJson(filePath, data, { spaces });
}

export async function readTextFile(filePath: string): Promise<string> {
  return fs.readFile(filePath, 'utf8');
}

export async function writeTextFile(filePath: string, content: string): Promise<void> {
  await fs.ensureDir(path.dirname(filePath));
  await fs.writeFile(filePath, content, 'utf8');
}

export async function copyFile(src: string, dest: string): Promise<void> {
  await fs.ensureDir(path.dirname(dest));
  await fs.copy(src, dest);
}

export function resolveFromCwd(...segments: string[]): string {
  return path.resolve(process.cwd(), ...segments);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
