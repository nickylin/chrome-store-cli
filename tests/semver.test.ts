import { describe, expect, it } from 'vitest';
import { bumpVersion } from '../src/utils/semver.js';

describe('bumpVersion', () => {
  it('bumps patch/minor/major', () => {
    expect(bumpVersion('1.2.3', 'patch')).toBe('1.2.4');
    expect(bumpVersion('1.2.3', 'minor')).toBe('1.3.0');
    expect(bumpVersion('1.2.3', 'major')).toBe('2.0.0');
  });
});
