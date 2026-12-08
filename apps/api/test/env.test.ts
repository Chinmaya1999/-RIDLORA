import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/env';

describe('environment', () => {
  it('parses origins and defaults the port', () => {
    const env = loadEnv({ DATABASE_URL: 'mongodb://localhost/x', CORS_ORIGINS: 'http://a.test, http://b.test' });
    expect(env.API_PORT).toBe(4000);
    expect(env.CORS_ORIGINS).toEqual(['http://a.test', 'http://b.test']);
  });

  it('refuses to start without a database and never echoes secrets', () => {
    expect(() => loadEnv({})).toThrow(/DATABASE_URL/);
    expect(() => loadEnv({ DATABASE_URL: 'postgres://u:hunter2@h/db' })).toThrow(/MongoDB/);
    try {
      loadEnv({ DATABASE_URL: 'postgres://u:hunter2@h/db' });
    } catch (error) {
      expect(String(error)).not.toContain('hunter2');
    }
  });
});
