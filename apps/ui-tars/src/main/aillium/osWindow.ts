/**
 * The Aillium window: AilliumOS from the VPS in a native Mac window.
 *
 * Remote content gets no Node access and no preload, so the portal can never
 * reach the desktop-control IPC. Device features are added later through a
 * narrow, separate bridge.
 */
import path from 'node:path';

import { BrowserWindow, app, session, shell } from 'electron';

import { logger } from '@main/logger';

import { AILLIUM_OS_PARTITION, ailliumOsUrl, shellCacheDir } from './config';
import { installOfflineShell } from './offlineShell';

let osWindow: BrowserWindow | null = null;
let shellInstalled = false;

const OFFLINE_PAGE = path.join(__dirname, '../../resources/aillium-offline.html');

export function getAilliumWindow() {
  return osWindow && !osWindow.isDestroyed() ? osWindow : null;
}

export function createAilliumWindow(): BrowserWindow {
  const existing = getAilliumWindow();
  if (existing) {
    existing.show();
    existing.focus();
    return existing;
  }

  const osUrl = ailliumOsUrl();
  const osSession = session.fromPartition(AILLIUM_OS_PARTITION);
  if (!shellInstalled) {
    installOfflineShell(osSession, osUrl.origin, shellCacheDir());
    osSession.setPermissionRequestHandler((contents, permission, callback) => {
      const allowed = ['media', 'notifications', 'clipboard-sanitized-write', 'fullscreen'];
      const fromOs = new URL(contents.getURL()).origin === osUrl.origin;
      callback(fromOs && allowed.includes(permission));
    });
    shellInstalled = true;
  }

  osWindow = new BrowserWindow({
    title: 'Aillium',
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    show: false,
    backgroundColor: '#0b1020',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 12, y: 12 },
    webPreferences: {
      session: osSession,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: true,
    },
  });

  osWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      if (new URL(url).origin === osUrl.origin) return { action: 'allow' };
    } catch {
      // fall through to the browser
    }
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  osWindow.webContents.on('will-navigate', (event, url) => {
    if (new URL(url).origin !== osUrl.origin && !url.startsWith('file:')) {
      event.preventDefault();
      void shell.openExternal(url);
    }
  });

  osWindow.webContents.on(
    'did-fail-load',
    (_event, code, description, failedUrl, isMainFrame) => {
      if (!isMainFrame || code === -3) return; // -3 = navigation replaced
      logger.warn('[aillium-window] load failed', code, description, failedUrl);
      void osWindow?.loadFile(OFFLINE_PAGE, { query: { retry: osUrl.toString() } });
    },
  );

  osWindow.once('ready-to-show', () => {
    if (!app.getLoginItemSettings().wasOpenedAsHidden) osWindow?.show();
  });

  osWindow.on('close', (event) => {
    // Mac convention: closing the window keeps Aillium running in the menu bar.
    if (process.platform === 'darwin' && !quitting) {
      event.preventDefault();
      osWindow?.hide();
    }
  });

  void osWindow.loadURL(osUrl.toString());
  return osWindow;
}

let quitting = false;
app.on('before-quit', () => {
  quitting = true;
});
