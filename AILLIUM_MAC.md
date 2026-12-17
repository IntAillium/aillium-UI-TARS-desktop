# Aillium for Mac: handoff notes

Branch: `claude/project-thread-mf6o32`. Read this first if you are another AI
or developer picking up the work.

## What the app is
Aillium is a Mac app (Electron, built on this UI-TARS Desktop fork) that shows
AilliumOS 1:1 in a native window and adds native device support. AilliumOS is
the web portal (repo `IntAillium/aillium-portal`) served from the VPS; data and
notifications sync through the VPS (repo `IntAillium/aillium-core`). There is no
direct link to the Illium phone app.

## Decisions (Antz, 16 Dec 2026)
- Mac (Apple Silicon, 16 GB M1 baseline) first; Windows after the Mac version is established.
- App name: Aillium. Bundle id `com.intaillium.aillium`.
- Agent control of the Mac is in v1, driven by UI-TARS-1.5-7B running locally. Every action needs approval; visible Stop.
- No Apple Developer account yet: builds are ad-hoc signed; auto-updates off (`AILLIUM_UPDATES_ENABLED=1` turns them on later).
- Productivity apps (Docs, Sheets, Slides, PDF, Notes, Drive) must work offline and sync to the VPS.
- Meeting voice: Light only (Whisper base.en + Kokoro-82M), offered per meeting when installed. Moshi on hold.
- UK formats everywhere (GBP, en-GB dates).

## Done (commit 00bb876)
- `apps/ui-tars/src/main/aillium/osWindow.ts`: AilliumOS window (sandboxed, no preload, persistent session `persist:aillium-os`). URL from `AILLIUM_OS_URL`, default `https://app.aillium.cloud`.
- `apps/ui-tars/src/main/aillium/offlineShell.ts`: saves AilliumOS pages/assets on load, serves them offline. Never caches `/api` or live channels.
- UI-TARS window starts hidden; menu bar: "Open Aillium" and "Desktop control".
- Rebrand (name, icon from AilliumOS mark, menus, mic/camera usage strings).
- CI: `.github/workflows/aillium-mac-build.yml` builds an ad-hoc signed arm64 DMG/ZIP on `macos-latest`.

## Next, in order
1. Antz confirms the test build loads AilliumOS and signs in.
2. Offline productivity: portal Office already keeps drafts in IndexedDB (`aillium-portal` `src/office/drafts.ts`, with `baseRevision`). Add pinned/recent file copies, an outbox that syncs on reconnect, and conflict copies (keep both).
3. Native: approval notifications, global Ask shortcut, drag-drop to Drive, Keychain session.
4. Fold in Chrome Bridge Local Models (Talk, Look, Hear, Do) from `IntAillium/aillium-openclaw` extension; Bridge extension stays for the user's own Chrome.
5. Two-way local voice (Whisper + Kokoro) and local UI-TARS-1.5-7B Mac control via the existing governed bridge (`apps/ui-tars/src/main/services/desktopRpcBridge.ts`).

## Rules
- Never deploy to the VPS or change live Core/Portal without Antz's go-ahead.
- Live Core carries hand-applied files not on GitHub; check before changing Core.
- Keep the Apache-2.0 licence notices from ByteDance's UI-TARS Desktop.
