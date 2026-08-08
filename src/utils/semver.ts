export function bumpVersion(
  version: string,
  part: 'major' | 'minor' | 'patch',
): string {
  const parts = version.split('.').map((p) => Number(p));
  while (parts.length < 3) parts.push(0);
  if (parts.some((n) => Number.isNaN(n))) {
    throw new Error(`Cannot bump non-numeric version: ${version}`);
  }
  if (part === 'major') {
    parts[0] += 1;
    parts[1] = 0;
    parts[2] = 0;
  } else if (part === 'minor') {
    parts[1] += 1;
    parts[2] = 0;
  } else {
    parts[2] += 1;
  }
  return parts.slice(0, 3).join('.');
}

export function isValidChromeVersion(version: string): boolean {
  return /^\d+(\.\d+){0,3}$/.test(version);
}
