<p align="center">
  <img src="src/assets/vanta-logo.png" width="82" alt="Vanta Crosshair">
</p>

<h1 align="center">Vanta Crosshair</h1>

<p align="center">
  A small Windows crosshair overlay that does one job and stays out of the way.
</p>

<p align="center">
  <a href="https://github.com/pyinstance/VantaCrosshairs/stargazers"><img src="https://img.shields.io/github/stars/pyinstance/VantaCrosshair?style=flat-square&label=stars" alt="GitHub stars"></a>
  <a href="https://github.com/pyinstance/VantaCrosshairs/network/members"><img src="https://img.shields.io/github/forks/pyinstance/VantaCrosshairs?style=flat-square&label=forks" alt="GitHub forks"></a>
  <a href="https://github.com/pyinstance/VantaCrosshairs/commits"><img src="https://img.shields.io/github/last-commit/pyinstance/VantaCrosshairs?style=flat-square&label=last%20commit" alt="Last commit"></a>
  <img src="https://img.shields.io/badge/Windows-10%20%2F%2011-111111?style=flat-square" alt="Windows">
  <img src="https://img.shields.io/badge/version-1.8.5-e63946?style=flat-square" alt="Version">
</p>

<p align="center">
  Created by <strong>@vgy7j</strong>
</p>

---

Vanta started as a simple crosshair overlay and stayed deliberately focused. There is no launcher, game library, social feed or pile of background services attached to it. The main window is for choosing and building a crosshair; the overlay window is transparent, click-through and always on top.

This repository contains the public client source only. The private admin tooling and backend management code are not included.

## What it does

- Local library for saved crosshairs
- Classic, dot, circle and image presets
- Transparent click-through overlay
- Crosshair creator with size, gap, thickness, colour and offset controls
- Image import for custom crosshairs
- Discover page for public crosshair assets
- Static crosshairs available as free content
- Animated crosshairs supported through Premium
- Global overlay toggle key, defaulting to `F8`
- Configurable toggle keys from `F6`–`F12`, `Insert` and `Home`
- Optional launch with Windows
- Key-only sign in with remembered local credentials
- First-device binding for access keys
- Clean shutdown: closing Vanta destroys the overlay and exits the Electron process

## UI

Vanta uses a compact desktop layout rather than a web-dashboard style interface. The visual language is mostly black, charcoal and white with restrained red accents. Navigation stays small, controls stay close to the thing they affect, and the overlay itself has no interaction surface.

## Built with

| Part | Technology |
| --- | --- |
| Desktop shell | Electron |
| Interface | React |
| Language | TypeScript |
| Bundler | Vite |
| Icons | Lucide |
| Motion | Motion |
| Licensing client | Supabase REST/RPC |
| Installer | Electron Builder + NSIS |

## How the overlay works

The Electron main process owns two windows.

The normal Vanta window renders the React interface. When the overlay is enabled, Electron creates a second transparent `BrowserWindow` sized to the primary display. That window ignores mouse input, stays above normal windows and renders only the selected crosshair plus the small Vanta watermark.

The global shortcut is registered by Electron rather than by the renderer, so the overlay can be toggled while Vanta is unfocused.

When the main window closes, Vanta destroys the overlay, unregisters its global shortcuts and quits the application.

## Source layout

```text
electron/
  main.ts       Electron lifecycle, overlay, shortcuts and IPC
  preload.ts    Safe renderer bridge
  store.ts      Local Vanta state
  types.ts      Electron-side types

src/
  app/
    App.tsx     Main interface
    styles.css  Full readable UI stylesheet
  assets/
    vanta-logo.png
  lib/
    supabase.ts Public licensing client
  types/
    vanta.d.ts  Renderer types

build-resources/
public/
```

There is intentionally no admin dashboard in this repository.

## Run it locally

Requirements:

- Windows 10 or 11
- Node.js 20+
- npm

Clone the repository, then:

```bash
npm install
```

Copy:

```text
.env.example
```

to:

```text
.env
```

and add the public Vanta Supabase values.

Start development:

```bash
npm run dev
```

or use:

```text
run.bat
```

The Vite renderer uses `127.0.0.1:5197`.

## Build the Windows installer

```bash
npm run dist
```

or:

```text
build.bat
```

Electron Builder writes the installer to:

```text
release/Vanta-Crosshair-Setup-1.8.5.exe
```

## Environment

The client expects:

```text
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY
```

Only a Supabase publishable key belongs in the public client.

Private service-role credentials, generated access keys, device records and admin tooling should never be committed to this repository.

## Privacy

Vanta's key flow can send device information used for licensing, device binding and active-session status. The client displays a disclosure before key activation. The public client source in this repository shows exactly what is collected and how it is sent.

## Creator

**@vgy7j**

Vanta is built around a simple rule: the crosshair should be useful without the application becoming the thing you notice.
