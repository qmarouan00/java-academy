# Java Academy Desktop (Tauri v2 + Rust)

Lightweight native desktop wrapper for **Java Academy** (~5–10 MB, no Electron/Chromium bundle).
The Rust backend (`src-tauri/src/lib.rs`) replaces `server.js` and invokes your local `javac` / `java` directly via Tauri IPC.

## Prerequisites
- **Rust** (`rustup` / `cargo`)
- **Node.js ≥ 18**
- **JDK 17+** (`javac` & `java` in `PATH`)
- **Linux**: `webkit2gtk-4.1`, `libappindicator`, `librsvg`, `patchelf`

## Run in development
```bash
cd desktop
npm install
npm run dev
```

## Build native installers
- **Linux (`.AppImage`)**:
  ```bash
  cd desktop
  npm install
  npm run build:appimage
  ```
  Output: `desktop/src-tauri/target/release/bundle/appimage/*.AppImage`

- **Windows (`.exe` NSIS installer)** (run on Windows or via the GitHub Actions workflow `.github/workflows/release-desktop.yml`):
  ```bash
  cd desktop
  npm install
  npm run build:exe
  ```
  Output: `desktop/src-tauri/target/release/bundle/nsis/*-setup.exe`
