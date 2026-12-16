/**
 * Aillium desktop: where AilliumOS lives.
 *
 * The app is a 1:1 copy of AilliumOS, so it loads the same portal the browser
 * does. The address can be overridden for staging with AILLIUM_OS_URL.
 */
import { app } from 'electron';
import path from 'node:path';

export const DEFAULT_AILLIUM_OS_URL = 'https://app.aillium.cloud';

/** Session partition shared by every AilliumOS window, so sign-in, drafts and
 * offline data (IndexedDB, localStorage) survive restarts. */
export const AILLIUM_OS_PARTITION = 'persist:aillium-os';

export function ailliumOsUrl(): URL {
  const raw = process.env.AILLIUM_OS_URL?.trim() || DEFAULT_AILLIUM_OS_URL;
  const url = new URL(raw);
  if (url.protocol !== 'https:' && url.hostname !== 'localhost') {
    throw new Error(`AILLIUM_OS_URL must use https: ${raw}`);
  }
  return url;
}

export function shellCacheDir(): string {
  return path.join(app.getPath('userData'), 'aillium-os-shell');
}
