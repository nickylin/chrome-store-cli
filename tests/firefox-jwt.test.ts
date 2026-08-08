import { describe, expect, it } from 'vitest';
import { createAmoJwt } from '../src/core/stores/firefox.js';

describe('createAmoJwt', () => {
  it('creates a 3-part JWT', () => {
    const jwt = createAmoJwt('user:key', 'secret');
    const parts = jwt.split('.');
    expect(parts).toHaveLength(3);
    const payload = JSON.parse(Buffer.from(parts[1]!, 'base64url').toString('utf8'));
    expect(payload.iss).toBe('user:key');
    expect(payload.exp).toBeGreaterThan(payload.iat);
  });
});
