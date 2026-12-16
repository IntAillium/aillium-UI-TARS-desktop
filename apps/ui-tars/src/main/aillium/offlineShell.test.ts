import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({ net: { fetch: vi.fn() } }));
vi.mock('@main/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn() } }));

import { cacheKey, isAppRoute, isShellRequest } from './offlineShell';

const origin = 'https://app.aillium.cloud';

describe('offline shell', () => {
  it('caches AilliumOS pages and assets', () => {
    expect(isShellRequest(new URL(`${origin}/workspace/office`), origin, 'GET')).toBe(true);
    expect(isShellRequest(new URL(`${origin}/assets/index-abc.js`), origin, 'GET')).toBe(true);
  });

  it('never caches API calls, writes or other sites', () => {
    expect(isShellRequest(new URL(`${origin}/api/auth/me`), origin, 'GET')).toBe(false);
    expect(isShellRequest(new URL(`${origin}/api`), origin, 'GET')).toBe(false);
    expect(isShellRequest(new URL(`${origin}/workspace`), origin, 'POST')).toBe(false);
    expect(isShellRequest(new URL('https://example.com/app.js'), origin, 'GET')).toBe(false);
  });

  it('treats extension-less paths as app routes', () => {
    expect(isAppRoute(new URL(`${origin}/workspace/drive`))).toBe(true);
    expect(isAppRoute(new URL(`${origin}/assets/app.css`))).toBe(false);
  });

  it('keys the cache by path and query, not fragment', () => {
    expect(cacheKey(new URL(`${origin}/a?x=1#y`))).toBe(cacheKey(new URL(`${origin}/a?x=1`)));
    expect(cacheKey(new URL(`${origin}/a?x=1`))).not.toBe(cacheKey(new URL(`${origin}/a?x=2`)));
  });
});
