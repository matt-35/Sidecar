import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { open, save } from "@tauri-apps/plugin-dialog";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Filmstrip } from "./components/Filmstrip";
import { ImageCanvas } from "./components/ImageCanvas";
import { Inspector } from "./components/Inspector";
import { PrivacyStripModal } from "./components/PrivacyStripModal";
import { SaveConfirmModal } from "./components/SaveConfirmModal";
import { Toolbar } from "./components/Toolbar";
import { extractCopyableCrsSettings, parseLightroomEdits } from "./lib/lightroom";
import { computePendingChanges, getEffectiveMetadata } from "./lib/metadataDiff";
import type { ExifToolStatus, MetadataValue, PhotoItem, RawMetadata, SaveOptions, StripOptions } from "./lib/types";

const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "tif", "tiff", "heic", "heif", "dng", "webp"];

function baseName(filePath: string): string {
  const parts = filePath.split(/[/\\]/);
  return parts[parts.length - 1] || filePath;
}

export default function App() {
  const [exifStatus, setExifStatus] = useState<ExifToolStatus | null>(null);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [copiedCrs, setCopiedCrs] = useState<Record<string, MetadataValue> | null>(null);
  const [isDark, setIsDark] = useState(true);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "error"; message: string } | null>(null);

  const showToast = useCallback((kind: "ok" | "error", message: string) => {
    setToast({ kind, message });
    setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
  }, [isDark]);

  useEffect(() => {
    invoke<ExifToolStatus>("check_exiftool_status")
      .then(setExifStatus)
      .catch((err) =>
        setExifStatus({ available: false, path: null, version: null, error: String(err) }),
      );
  }, []);

  const loadPaths = useCallback(
    async (paths: string[]) => {
      if (paths.length === 0) return;
      const loaded: PhotoItem[] = [];

      for (const path of paths) {
        try {
          const meta = await invoke<RawMetadata>("read_photo_metadata", { path });
          let previewUrl: string | null = null;
          try {
            previewUrl = await invoke<string>("get_image_preview", { path });
          } catch {
            previewUrl = null;
          }
          loaded.push({
            id: path,
            path,
            name: baseName(path),
            previewUrl,
            originalMetadata: meta,
            stagedEdits: {},
            undoStack: [],
            redoStack: [],
          });
        } catch (err) {
          showToast("error", `Failed to read ${baseName(path)}: ${String(err)}`);
        }
      }

      if (loaded.length > 0) {
        setPhotos((prev) => {
          const existing = new Set(prev.map((p) => p.id));
          const merged = [...prev];
          for (const item of loaded) {
            if (existing.has(item.id)) {
              const idx = merged.findIndex((m) => m.id === item.id);
              merged[idx] = item;
            } else {
              merged.push(item);
            }
          }
          return merged;
        });
        setActiveId(loaded[0].id);
      }
    },
    [showToast],
  );

  // OS drag-and-drop support via Tauri v2 webview event
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    getCurrentWebview()
      .onDragDropEvent((event) => {
        if (event.payload.type === "drop") {
          const dropped = event.payload.paths.filter((p) => {
            const ext = p.split(".").pop()?.toLowerCase() ?? "";
            return IMAGE_EXTENSIONS.includes(ext);
          });
          if (dropped.length > 0) {
            void loadPaths(dropped);
          }
        }
      })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {
        // Running outside Tauri webview (e.g. unit preview)
      });
    return () => {
      unlisten?.();
    };
  }, [loadPaths]);

  const handleOpenFiles = async () => {
    const selected = await open({
      multiple: true,
      filters: [{ name: "Photos", extensions: IMAGE_EXTENSIONS }],
    });
    if (!selected) return;
    const paths = Array.isArray(selected) ? selected : [selected];
    await loadPaths(paths);
  };

  const activePhoto = useMemo(
    () => photos.find((p) => p.id === activeId) ?? null,
    [photos, activeId],
  );

  const effectiveMeta = useMemo(
    () =>
      activePhoto
        ? getEffectiveMetadata(activePhoto.originalMetadata, activePhoto.stagedEdits)
        : null,
    [activePhoto],
  );

  const lightroomSummary = useMemo(
    () => (effectiveMeta ? parseLightroomEdits(effectiveMeta) : null),
    [effectiveMeta],
  );

  const pendingChanges = useMemo(
    () =>
      activePhoto
        ? computePendingChanges(activePhoto.originalMetadata, activePhoto.stagedEdits)
        : [],
    [activePhoto],
  );

  const applyBatchEdits = useCallback(
    (edits: Record<string, MetadataValue>) => {
      if (!activeId) return;
      setPhotos((prev) =>
        prev.map((p) => {
          if (p.id !== activeId) return p;
          return {
            ...p,
            undoStack: [...p.undoStack, p.stagedEdits],
            redoStack: [],
            stagedEdits: { ...p.stagedEdits, ...edits },
          };
        }),
      );
    },
    [activeId],
  );

  const handleUpdateField = useCallback(
    (tag: string, value: MetadataValue) => applyBatchEdits({ [tag]: value }),
    [applyBatchEdits],
  );

  const handleUndo = useCallback(() => {
    if (!activeId) return;
    setPhotos((prev) =>
      prev.map((p) => {
        if (p.id !== activeId || p.undoStack.length === 0) return p;
        const previous = p.undoStack[p.undoStack.length - 1];
        return {
          ...p,
          undoStack: p.undoStack.slice(0, -1),
          redoStack: [...p.redoStack, p.stagedEdits],
          stagedEdits: previous,
        };
      }),
    );
  }, [activeId]);

  const handleRedo = useCallback(() => {
    if (!activeId) return;
    setPhotos((prev) =>
      prev.map((p) => {
        if (p.id !== activeId || p.redoStack.length === 0) return p;
        const next = p.redoStack[p.redoStack.length - 1];
        return {
          ...p,
          undoStack: [...p.undoStack, p.stagedEdits],
          redoStack: p.redoStack.slice(0, -1),
          stagedEdits: next,
        };
      }),
    );
  }, [activeId]);

  // Keyboard shortcuts for Undo / Redo / Save
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      if (e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((e.key.toLowerCase() === "z" && e.shiftKey) || e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      } else if (e.key.toLowerCase() === "s" && pendingChanges.length > 0) {
        e.preventDefault();
        setShowSaveModal(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo, pendingChanges.length]);

  const handleCopyCrs = () => {
    if (!effectiveMeta) return;
    const copied = extractCopyableCrsSettings(effectiveMeta);
    setCopiedCrs(copied);
    showToast("ok", `Copied ${Object.keys(copied).length} Lightroom settings.`);
  };

  const handlePasteCrs = () => {
    if (!copiedCrs) return;
    applyBatchEdits(copiedCrs);
    showToast("ok", `Pasted ${Object.keys(copiedCrs).length} Lightroom settings.`);
  };

  const handleSave = async (options: SaveOptions) => {
    if (!activePhoto) return;
    const payload: Record<string, MetadataValue> = {};
    for (const c of pendingChanges) {
      payload[c.tag] = c.newValue;
    }

    try {
      const savedPath = await invoke<string>("save_metadata", {
        path: activePhoto.path,
        edits: payload,
        options,
      });
      setShowSaveModal(false);
      showToast("ok", `Saved metadata to ${baseName(savedPath)}`);
      if (!options.outputPath) {
        await loadPaths([activePhoto.path]);
      } else {
        await loadPaths([savedPath]);
      }
    } catch (err) {
      showToast("error", `Save failed: ${String(err)}`);
    }
  };

  const handleSaveCopy = async () => {
    if (!activePhoto) return;
    const ext = activePhoto.name.split(".").pop() ?? "jpg";
    const dest = await save({
      defaultPath: activePhoto.path.replace(/(\.[^.]+)$/, "_edited$1"),
      filters: [{ name: "Image", extensions: [ext] }],
    });
    if (!dest) return;
    await handleSave({ overwriteOriginal: true, createBackup: false, outputPath: dest });
  };

  const handleExportCleanCopy = async (options: StripOptions) => {
    if (!activePhoto) return;
    const ext = activePhoto.name.split(".").pop() ?? "jpg";
    const dest = await save({
      defaultPath: activePhoto.path.replace(/(\.[^.]+)$/, "_clean$1"),
      filters: [{ name: "Image", extensions: [ext] }],
    });
    if (!dest) return;
    try {
      await invoke<string>("save_clean_copy", {
        src: activePhoto.path,
        dest,
        options,
      });
      setShowPrivacyModal(false);
      showToast("ok", `Exported clean copy: ${baseName(dest)}`);
    } catch (err) {
      showToast("error", `Export failed: ${String(err)}`);
    }
  };

  const handleRemovePhoto = (id: string) => {
    setPhotos((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (activeId === id) {
        setActiveId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  return (
    <div className="flex h-screen flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <Toolbar
        exifStatus={exifStatus}
        hasActivePhoto={Boolean(activePhoto)}
        pendingCount={pendingChanges.length}
        canUndo={Boolean(activePhoto && activePhoto.undoStack.length > 0)}
        canRedo={Boolean(activePhoto && activePhoto.redoStack.length > 0)}
        hasCopiedCrs={Boolean(copiedCrs)}
        isDark={isDark}
        onOpenFiles={() => void handleOpenFiles()}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onCopyCrs={handleCopyCrs}
        onPasteCrs={handlePasteCrs}
        onOpenPrivacyModal={() => setShowPrivacyModal(true)}
        onOpenSaveModal={() => setShowSaveModal(true)}
        onToggleTheme={() => setIsDark((d) => !d)}
      />

      <div className="flex flex-1 overflow-hidden">
        <Filmstrip
          photos={photos}
          activeId={activeId}
          onSelect={setActiveId}
          onRemove={handleRemovePhoto}
        />

        <ImageCanvas
          photo={activePhoto}
          effectiveMeta={effectiveMeta}
          crop={lightroomSummary?.crop ?? null}
          onOpenFiles={() => void handleOpenFiles()}
        />

        {activePhoto && effectiveMeta && lightroomSummary && (
          <Inspector
            fileName={activePhoto.name}
            meta={effectiveMeta}
            lightroom={lightroomSummary}
            pendingChanges={pendingChanges}
            onUpdateField={handleUpdateField}
            onBatchUpdate={applyBatchEdits}
          />
        )}
      </div>

      {showPrivacyModal && activePhoto && (
        <PrivacyStripModal
          fileName={activePhoto.name}
          onClose={() => setShowPrivacyModal(false)}
          onConfirm={(opts) => void handleExportCleanCopy(opts)}
        />
      )}

      {showSaveModal && activePhoto && (
        <SaveConfirmModal
          fileName={activePhoto.name}
          changes={pendingChanges}
          onClose={() => setShowSaveModal(false)}
          onSaveInPlace={(createBackup) =>
            void handleSave({ overwriteOriginal: !createBackup, createBackup, outputPath: null })
          }
          onSaveCopy={() => void handleSaveCopy()}
        />
      )}

      {toast && (
        <div
          className={`fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-lg px-4 py-2 text-xs font-medium shadow-lg ${
            toast.kind === "ok"
              ? "bg-zinc-900 text-emerald-400 dark:bg-zinc-800"
              : "bg-red-600 text-white"
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
