# Sidecar

A fast, standalone desktop app for viewing and editing photo metadata, inspecting embedded **Adobe Lightroom / Camera Raw edits**, detecting **AI & Content Credentials (C2PA)** metadata, and safely stripping private metadata from single photos or entire folders.

No Homebrew or ExifTool installation is required when using the packaged app—everything is bundled inside.

---

## Screenshots

### Lightroom Edits Inspector
![Sidecar Lightroom Edits Inspector](./docs/screenshots/lightroom-edits.png)

| AI & Content Credentials (C2PA) | Details Editor |
| --- | --- |
| ![Sidecar AI and C2PA Tab](./docs/screenshots/ai-c2pa.png) | ![Sidecar Details Editor Tab](./docs/screenshots/details-editor.png) |

### Save Clean Copy
![Sidecar Save Clean Copy Modal](./docs/screenshots/clean-copy-modal.png)

---

## Features

- **Lightroom Edits (Read-Only):** Displays applied Adobe Lightroom / Camera Raw (`XMP-crs`) adjustments using static Lightroom-style visual sliders (center-zero tracks, semantic Temperature/Tint/HSL/Vignette gradients), SVG Tone Curves, Color Grading wheels, AI/local masks, crop overlay, and edit history. Toggle **Applied Only** vs. **All Tags**, search edits, or copy a text summary to your clipboard.
- **AI & Content Credentials (C2PA):** Detects IPTC `DigitalSourceType`, Lightroom non-destructive AI filters (`XMP:FilterList` — e.g., AI Denoise / Enhance), Photoshop/Lightroom history entries (Generative Fill, Generative Expand, Generative Remove, Content-Aware Fill, Neural Filters), AI masks, and Adobe Content Credentials (`JUMBF`, `C2PA`, and cloud `XMP-dcterms:Provenance` URLs).
- **Details Editor:** Edit Title, Headline, Caption/Description, Keywords (chip editor synced to both XMP and IPTC), Star Rating, Color Label, Creator, Copyright, Credit, Date/Time Original, and validated GPS coordinates (with one-click **Remove GPS**).
- **Camera / EXIF Editor:** View and edit camera make/model, lens info, exposure values, orientation, color space, and serial numbers.
- **Raw / Diff Inspector:** Search and filter every metadata tag by group, and review a side-by-side **Pending Diff** before saving changes.
- **Save Clean Copy (Single Photo):** Non-destructive export with presets (**Social Safe**, **GPS & Serials**, **Strip All**) and custom checkboxes to remove GPS, serial numbers, personal tags, Lightroom edits, AI filter lists, C2PA/Content Credentials, history, and embedded thumbnails.
- **Batch Clean Folder:** Select a source folder (optionally including subfolders) and export cleaned copies to a **separate output folder** with live progress, cancellation, and a final Cleaned / Skipped / Failed summary report.
  - **Originals are never overwritten** (the output folder must be different from the source folder).
  - **DNG/RAW files are skipped automatically** (processes `jpg`, `jpeg`, `png`, `tif`, `tiff`, `heic`, `heif`, and `webp`).

---

## Supported Formats

| Action | Formats |
| --- | --- |
| View & Edit | JPEG, PNG, TIFF, HEIC/HEIF, DNG, WebP |
| Batch Clean | JPEG, PNG, TIFF, HEIC/HEIF, WebP *(DNG/RAW skipped)* |

---

## Installation (macOS)

1. Download or copy `Sidecar_0.1.0_aarch64.dmg`.
2. Open the `.dmg` and drag **Sidecar** into your **Applications** folder.
3. Because the app is not yet signed and notarized with an Apple Developer certificate, macOS may show *"Sidecar is damaged and can't be opened"* when downloaded from GitHub (caused by macOS Gatekeeper quarantine, not actual file corruption). After dragging **Sidecar** into **Applications**, run this once in **Terminal**:
   ```sh
   xattr -cr /Applications/Sidecar.app
   ```
   Then open **Sidecar** normally. *(On older macOS versions, you can alternatively open **System Settings → Privacy & Security** and click **Open Anyway**.)*

---

## Quick Start

1. **Open photos:** Click **Open Photos** or drag and drop image files directly onto the window.
2. **Inspect edits:** Use the right-hand tabs (**Lightroom**, **AI / C2PA**, **Details**, **Camera**, **Raw / Diff**).
3. **Edit metadata safely:** Changes are staged locally with **Undo / Redo** (`Cmd/Ctrl+Z`, `Cmd/Ctrl+Shift+Z`). Click **Save** (`Cmd/Ctrl+S`) to review the diff and choose **Save in Place** (with optional `.original` backup) or **Save Copy As…**.
4. **Strip metadata:** Click **Clean Copy** for the active photo, or **Batch Clean** to process an entire folder.

---

## Notes & Limitations

- **Stripped uploads:** Many social media apps and messaging tools strip EXIF, XMP, Lightroom, and C2PA metadata on upload—if a file shows no edits or AI tags, they may have already been removed.
- **Cloud C2PA manifests:** Adobe Photoshop sometimes stores the full Content Credentials action log in Adobe's cloud and only writes a reference URL (`XMP-dcterms:Provenance`) inside the JPEG. The **AI / C2PA** tab flags and displays that URL when present.
- **Read-only Lightroom tab:** Lightroom sliders are strictly informational and cannot be dragged or saved back.

---

## For Developers

See [DEVELOPMENT.md](./DEVELOPMENT.md) for architecture details, local setup, testing, and packaging instructions.
