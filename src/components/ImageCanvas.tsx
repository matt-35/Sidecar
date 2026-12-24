import { Crop, Maximize2, Minimize2, Upload } from "lucide-react";
import { useState } from "react";
import { extractQuickExif } from "../lib/metadataDiff";
import type { CropInfo, PhotoItem, RawMetadata } from "../lib/types";

interface ImageCanvasProps {
  photo: PhotoItem | null;
  effectiveMeta: RawMetadata | null;
  crop: CropInfo | null;
  onOpenFiles: () => void;
}

export function ImageCanvas({ photo, effectiveMeta, crop, onOpenFiles }: ImageCanvasProps) {
  const [zoomFull, setZoomFull] = useState(false);
  const [showCropOverlay, setShowCropOverlay] = useState(false);

  if (!photo || !effectiveMeta) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center bg-zinc-100 p-8 dark:bg-zinc-950">
        <div
          onClick={onOpenFiles}
          className="flex max-w-md cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed border-zinc-300 bg-white/70 p-10 text-center transition hover:border-amber-500/70 hover:bg-white dark:border-zinc-800 dark:bg-zinc-900/40 dark:hover:border-amber-500/60 dark:hover:bg-zinc-900/70"
        >
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-500">
            <Upload className="h-7 w-7" />
          </div>
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Drop photos here or click to open
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            Inspect & edit EXIF, IPTC, XMP metadata and embedded Adobe Lightroom / Camera Raw (
            <code className="rounded bg-zinc-200 px-1 py-0.5 text-[11px] dark:bg-zinc-800">crs:</code>)
            edits in JPEG, PNG, TIFF, HEIC, and DNG files.
          </p>
        </div>
      </main>
    );
  }

  const exif = extractQuickExif(effectiveMeta);
  const exifBits = [exif.aperture, exif.shutter, exif.iso, exif.focalLength, exif.camera, exif.dimensions].filter(
    Boolean,
  );

  return (
    <main className="relative flex flex-1 flex-col overflow-hidden bg-zinc-100 dark:bg-zinc-950">
      {/* Canvas controls */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
        {crop?.hasCrop && (
          <button
            onClick={() => setShowCropOverlay((s) => !s)}
            className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium backdrop-blur transition ${
              showCropOverlay
                ? "bg-amber-500 text-zinc-950"
                : "bg-black/60 text-zinc-100 hover:bg-black/80"
            }`}
          >
            <Crop className="h-3 w-3" />
            Crop
          </button>
        )}
        <button
          onClick={() => setZoomFull((z) => !z)}
          className="flex items-center gap-1 rounded-md bg-black/60 px-2 py-1 text-[11px] font-medium text-zinc-100 backdrop-blur transition hover:bg-black/80"
        >
          {zoomFull ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
          {zoomFull ? "Fit" : "100%"}
        </button>
      </div>

      {/* Preview area */}
      <div className={`flex flex-1 items-center justify-center p-4 ${zoomFull ? "overflow-auto" : "overflow-hidden"}`}>
        {photo.previewUrl ? (
          <div className="relative inline-block">
            <img
              src={photo.previewUrl}
              alt={photo.name}
              className={
                zoomFull
                  ? "max-w-none rounded shadow-2xl"
                  : "max-h-[calc(100vh-8rem)] max-w-full rounded object-contain shadow-2xl"
              }
            />
            {showCropOverlay && crop?.hasCrop && (
              <div
                className="pointer-events-none absolute border-2 border-amber-400 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
                style={{
                  top: `${crop.top * 100}%`,
                  left: `${crop.left * 100}%`,
                  bottom: `${(1 - crop.bottom) * 100}%`,
                  right: `${(1 - crop.right) * 100}%`,
                  transform: crop.angle ? `rotate(${crop.angle}deg)` : undefined,
                }}
              />
            )}
          </div>
        ) : (
          <div className="rounded-lg border border-zinc-300 bg-white px-6 py-4 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
            No embedded preview available for {photo.name}. Metadata is still editable in the inspector.
          </div>
        )}
      </div>

      {/* Bottom EXIF strip */}
      <footer className="flex h-8 shrink-0 items-center justify-between border-t border-zinc-200 bg-white/90 px-3 text-[11px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/90 dark:text-zinc-400">
        <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">{photo.name}</span>
        <div className="flex items-center gap-3 font-mono">
          {exifBits.map((bit, i) => (
            <span key={i}>{bit}</span>
          ))}
        </div>
      </footer>
    </main>
  );
}
