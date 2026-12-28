# Developer Guide — Sidecar

This document covers the architecture, local development setup, testing, and standalone packaging for **Sidecar**.

For end-user documentation, see [README.md](./README.md).

---

## Tech Stack

- **Desktop Shell & Backend:** [Tauri v2](https://v2.tauri.app/) (Rust)
- **Frontend UI:** React 19, TypeScript, Vite 6, Tailwind CSS v4, `lucide-react`
- **Metadata Engine:** [ExifTool](https://exiftool.org/) (bundled as a Tauri resource inside packaged builds; runs in persistent `-stay_open True -@ -` mode)
- **Testing:** Vitest (frontend) + `cargo test` (Rust backend)

```mermaid
flowchart LR
    UI["React + TypeScript UI\n(src/)"] <-->|Tauri IPC invoke/emit| RS["Rust Backend\n(src-tauri/src/)"]
    RS <-->|JSON / argfiles\n-stay_open True| ET["ExifTool Process\n(bundled or PATH)"]
    ET -->|read / write / strip| FS["Local Filesystem"]
```

---

## Project Structure

```text
Metadata_Viewer/
├── src/
│   ├── App.tsx                        # Main app shell, drag-and-drop, Undo/Redo, modals
│   ├── index.css                      # Tailwind v4 styles & dark mode variant
│   ├── lib/
│   │   ├── types.ts                   # Shared TypeScript interfaces
│   │   ├── lightroomDefaults.ts       # Curated XMP-crs field definitions & defaults
│   │   ├── lightroom.ts               # Read-only Lightroom edit parser & summary formatter
│   │   ├── aiCredentials.ts           # AI, XMP:FilterList, IPTC DigitalSourceType & C2PA parser
│   │   ├── metadataDiff.ts            # Pending diff engine, keyword sync, GPS validation
│   │   └── __tests__/                 # Vitest unit tests
│   └── components/
│       ├── Toolbar.tsx                # Top bar (Open, Undo/Redo, Batch Clean, Clean Copy, Save)
│       ├── Filmstrip.tsx              # Thumbnail queue with LR / unsaved / GPS indicators
│       ├── ImageCanvas.tsx            # Preview canvas, Fit/100%, crop overlay, EXIF strip
│       ├── Inspector.tsx              # Tabbed right sidebar (5 tabs)
│       ├── LightroomTab.tsx           # Read-only Lightroom Develop panels
│       ├── LightroomSlider.tsx        # Static Lightroom-style center-zero/gradient meter
│       ├── ToneCurveChart.tsx         # SVG RGB/R/G/B point curve chart
│       ├── ColorGradingWheels.tsx     # SVG Shadows/Midtones/Highlights/Global wheels
│       ├── AiCredentialsTab.tsx       # AI & Content Credentials (C2PA / Provenance) panel
│       ├── DescriptiveTab.tsx         # Editable Details, keywords, rating, GPS
│       ├── CameraTab.tsx              # Editable Camera / EXIF cards
│       ├── RawDiffTab.tsx             # Searchable raw tag table & pending diff view
│       ├── PrivacyStripModal.tsx      # Single-photo Clean Copy modal
│       ├── BatchCleanModal.tsx        # Folder Batch Clean modal with live progress
│       └── SaveConfirmModal.tsx       # Save confirmation with diff & .original backup toggle
└── src-tauri/
    ├── tauri.conf.json                # Bundle config, icons, resources/exiftool/**/*
    ├── capabilities/default.json      # Tauri v2 dialog & fs permissions
    ├── resources/exiftool/            # (gitignored) Local vendored ExifTool for bundling
    └── src/
        ├── main.rs                    # Entry point
        ├── lib.rs                     # Tauri setup, AppState, clean shutdown hook
        ├── commands.rs                # IPC command handlers
        ├── exiftool.rs                # Persistent ExifTool runner, read/write/strip, preview
        └── batch.rs                   # Recursive folder scanner & cancellable batch engine
```

---

## Prerequisites

- **Node.js** (v20+ recommended) and `npm`
- **Rust** (`rustup` / `cargo`)
- **ExifTool**
  - macOS: `brew install exiftool`
  - Windows: Download `exiftool.exe` and add it to `PATH` (or place it in `src-tauri/resources/exiftool/`)
- Platform prerequisites for [Tauri v2](https://v2.tauri.app/start/prerequisites/) (Xcode Command Line Tools on macOS; WebView2 + MSVC Build Tools on Windows)

---

## Local Development

```bash
npm install
npm run tauri dev
```

`find_exiftool()` in `src-tauri/src/exiftool.rs` searches in order:
1. Bundled app resources (`Contents/Resources/resources/exiftool/exiftool` on macOS, `resources/exiftool/exiftool.exe` on Windows)
2. Dev workspace path (`src-tauri/resources/exiftool/exiftool`)
3. `PATH`
4. Common OS locations (`/opt/homebrew/bin/exiftool`, `/usr/local/bin/exiftool`, etc.)

---

## Testing & Verification

```bash
# Frontend unit tests (Vitest)
npm test

# TypeScript check + Vite production build
npm run build

# Rust backend unit tests
cargo test --manifest-path src-tauri/Cargo.toml
```

---

## Packaging a Standalone Shareable App

### macOS (Apple Silicon `.app` + `.dmg`)

1. Copy Homebrew's ExifTool into `src-tauri/resources/exiftool/` (this folder is gitignored so vendored Perl modules don't bloat the repo):
   ```bash
   VERSION=$(brew list --versions exiftool | awk '{print $2}')
   mkdir -p src-tauri/resources/exiftool
   cp -R "/opt/homebrew/Cellar/exiftool/${VERSION}/libexec/bin/exiftool" src-tauri/resources/exiftool/exiftool
   cp -R "/opt/homebrew/Cellar/exiftool/${VERSION}/libexec/lib" src-tauri/resources/exiftool/lib
   mv src-tauri/resources/exiftool/lib/perl5/* src-tauri/resources/exiftool/lib/
   rmdir src-tauri/resources/exiftool/lib/perl5
   sed -i '' '1s|.*|#!/usr/bin/perl|' src-tauri/resources/exiftool/exiftool
   chmod -R u+w src-tauri/resources/exiftool
   chmod +x src-tauri/resources/exiftool/exiftool
   ```
2. Verify it runs with macOS's built-in Perl:
   ```bash
   src-tauri/resources/exiftool/exiftool -ver
   ```
3. Build the release `.app` and `.dmg`:
   ```bash
   npm run tauri build
   ```
   Outputs:
   - `src-tauri/target/release/bundle/macos/Sidecar.app`
   - `src-tauri/target/release/bundle/dmg/Sidecar_<version>_aarch64.dmg`

> **Note:** For code-signed, notarized macOS distribution (removing the Gatekeeper warning), configure `APPLE_SIGNING_IDENTITY` / notarization credentials per the Tauri v2 macOS signing docs.

### Windows

1. Place `exiftool.exe` (and its `exiftool_files/` directory, if using the Windows distribution) inside `src-tauri/resources/exiftool/`.
2. Run `npm run tauri build` on Windows to generate `.msi` / `.exe` installers.

---

## Adobe Metadata Notes (Learned from Real Files)

- **Lightroom AI Denoise / Enhance:** Stored under `XMP:FilterList.Filters` (not `XMP-crs:Denoise`) with localized titles like `$$$/CRaw/Filter/Title/Denoise=Denoise`.
- **Cloud Content Credentials (C2PA):** Photoshop may store a remote manifest URL under `XMP-dcterms:Provenance` (`https://cai-manifests.adobe.com/manifests/urn-c2pa-...`) instead of embedding a `JUMBF:` block.
- **White Balance Temperature:** Some Lightroom/Camera Raw versions write `XMP-crs:ColorTemperature` instead of `XMP-crs:Temperature`. `lightroom.ts` falls back between both.
- **Privacy Stripping:** `strip_lightroom` removes `XMP-crs:all=`, `XMP-lr:all=`, and `XMP:FilterList=`. `strip_credentials` removes `XMP-dcterms:Provenance=`, `JUMBF:all=`, `C2PA:all=`, and `XMP-c2pa:all=`.
