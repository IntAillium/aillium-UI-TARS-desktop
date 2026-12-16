/**
 * Offline shell for AilliumOS.
 *
 * Every successful GET for the AilliumOS app itself (HTML, scripts, styles,
 * fonts, images) is saved to disk. When the network is gone, the saved copy
 * is served instead, so the desktop opens and the productivity apps keep
 * working from their local drafts. API calls (/api) and live channels are
 * never cached: they go straight to the VPS and fail honestly when offline.
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { net, type Session } from 'electron';

import { logger } from '@main/logger';

const NEVER_CACHE = [/^\/api(\/|$)/, /^\/socket/, /^\/ws(\/|$)/, /^\/livekit/];
const CACHEABLE_TYPES = [
  'text/html',
  'text/css',
  'javascript',
  'application/json',
  'font/',
  'image/',
  'application/wasm',
  'application/manifest+json',
];

type CachedEntry = { status: number; headers: Record<string, string> };

export function cacheKey(url: URL): string {
  return createHash('sha256').update(url.origin + url.pathname + url.search).digest('hex');
}

export function isShellRequest(url: URL, origin: string, method: string): boolean {
  if (method !== 'GET' || url.origin !== origin) return false;
  return !NEVER_CACHE.some((rule) => rule.test(url.pathname));
}

/** An app route (no file extension) falls back to the saved app page, the
 * way the server's single-page fallback does. */
export function isAppRoute(url: URL): boolean {
  return !path.posix.basename(url.pathname).includes('.');
}

function isCacheableType(contentType: string | null): boolean {
  if (!contentType) return false;
  return CACHEABLE_TYPES.some((type) => contentType.includes(type));
}

export function installOfflineShell(target: Session, origin: string, dir: string) {
  const ready = mkdir(dir, { recursive: true });

  const save = async (url: URL, response: Response) => {
    try {
      await ready;
      const body = Buffer.from(await response.arrayBuffer());
      const headers: Record<string, string> = {};
      response.headers.forEach((value, name) => {
        if (!['set-cookie', 'content-encoding', 'content-length'].includes(name)) {
          headers[name] = value;
        }
      });
      const meta: CachedEntry = { status: response.status, headers };
      const key = cacheKey(url);
      await writeFile(path.join(dir, `${key}.body`), body);
      await writeFile(path.join(dir, `${key}.json`), JSON.stringify(meta));
    } catch (error) {
      logger.warn('[aillium-offline] could not save', url.pathname, error);
    }
  };

  const load = async (url: URL): Promise<Response | null> => {
    try {
      const key = cacheKey(url);
      const meta = JSON.parse(
        await readFile(path.join(dir, `${key}.json`), 'utf8'),
      ) as CachedEntry;
      const body = await readFile(path.join(dir, `${key}.body`));
      return new Response(body, {
        status: meta.status,
        headers: { ...meta.headers, 'x-aillium-offline': '1' },
      });
    } catch {
      return null;
    }
  };

  target.protocol.handle('https', async (request) => {
    const url = new URL(request.url);
    if (!isShellRequest(url, origin, request.method)) {
      return net.fetch(request, { bypassCustomProtocolHandlers: true });
    }
    try {
      const response = await net.fetch(request, { bypassCustomProtocolHandlers: true });
      if (response.ok && isCacheableType(response.headers.get('content-type'))) {
        void save(url, response.clone());
      }
      return response;
    } catch (error) {
      const cached =
        (await load(url)) ??
        (isAppRoute(url) ? await load(new URL('/', origin)) : null);
      if (cached) return cached;
      throw error;
    }
  });

  logger.info('[aillium-offline] shell cache on for', origin);
}
