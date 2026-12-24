import { Image as ImageIcon, X } from "lucide-react";
import { parseLightroomEdits } from "../lib/lightroom";
import { computePendingChanges, getEffectiveMetadata } from "../lib/metadataDiff";
import type { PhotoItem } from "../lib/types";

interface FilmstripProps {
  photos: PhotoItem[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
}

export function Filmstrip({ photos, activeId, onSelect, onRemove }: FilmstripProps) {
  if (photos.length === 0) return null;

  return (
    <aside className="flex w-44 shrink-0 flex-col border-r border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="flex items-center justify-between border-b border-zinc-200 px-3 py-2 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase dark:border-zinc-800">
        <span>Photos ({photos.length})</span>
      </div>
      <div className="flex-1 space-y-1.5 overflow-y-auto p-2">
        {photos.map((photo) => {
          const isActive = photo.id === activeId;
          const eff = getEffectiveMetadata(photo.originalMetadata, photo.stagedEdits);
          const hasLr = Object.keys(eff).some((k) => k.startsWith("XMP-crs:"));
          const lrMods = hasLr ? parseLightroomEdits(eff).totalModified : 0;
          const hasPending = computePendingChanges(photo.originalMetadata, photo.stagedEdits).length > 0;
          const hasGps = Boolean(eff["GPS:GPSLatitude"] ?? eff["Composite:GPSLatitude"]);

          return (
            <div
              key={photo.id}
              onClick={() => onSelect(photo.id)}
              className={`group relative cursor-pointer overflow-hidden rounded-lg border p-1.5 transition ${
                isActive
                  ? "border-amber-500 bg-amber-500/10"
                  : "border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
              }`}
            >
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(photo.id);
                }}
                title="Close photo"
                className="absolute top-1 right-1 z-10 hidden rounded bg-black/65 p-0.5 text-white hover:bg-black group-hover:block"
              >
                <X className="h-3 w-3" />
              </button>

              <div className="flex h-20 items-center justify-center overflow-hidden rounded bg-zinc-200 dark:bg-zinc-950">
                {photo.previewUrl ? (
                  <img src={photo.previewUrl} alt={photo.name} className="h-full w-full object-cover" />
                ) : (
                  <ImageIcon className="h-6 w-6 text-zinc-400" />
                )}
              </div>

              <div className="mt-1.5 flex items-center justify-between gap-1">
                <span className="truncate text-[11px] font-medium text-zinc-700 dark:text-zinc-200">
                  {photo.name}
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  {lrMods > 0 && (
                    <span title={`${lrMods} Lightroom edits`} className="h-2 w-2 rounded-full bg-amber-500" />
                  )}
                  {hasPending && (
                    <span title="Unsaved changes" className="h-2 w-2 rounded-full bg-sky-500" />
                  )}
                  {hasGps && (
                    <span title="GPS coordinates present" className="h-2 w-2 rounded-full bg-emerald-500" />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
