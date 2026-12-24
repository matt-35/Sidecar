import {
  ClipboardCopy,
  ClipboardPaste,
  FolderOpen,
  Moon,
  Redo2,
  Save,
  ShieldCheck,
  Sun,
  Undo2,
} from "lucide-react";
import type { ExifToolStatus } from "../lib/types";

interface ToolbarProps {
  exifStatus: ExifToolStatus | null;
  hasActivePhoto: boolean;
  pendingCount: number;
  canUndo: boolean;
  canRedo: boolean;
  hasCopiedCrs: boolean;
  isDark: boolean;
  onOpenFiles: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onCopyCrs: () => void;
  onPasteCrs: () => void;
  onOpenPrivacyModal: () => void;
  onOpenSaveModal: () => void;
  onToggleTheme: () => void;
}

export function Toolbar({
  exifStatus,
  hasActivePhoto,
  pendingCount,
  canUndo,
  canRedo,
  hasCopiedCrs,
  isDark,
  onOpenFiles,
  onUndo,
  onRedo,
  onCopyCrs,
  onPasteCrs,
  onOpenPrivacyModal,
  onOpenSaveModal,
  onToggleTheme,
}: ToolbarProps) {
  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-zinc-200 bg-white px-3 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center gap-2">
        <button
          onClick={onOpenFiles}
          className="flex items-center gap-1.5 rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          <FolderOpen className="h-3.5 w-3.5" />
          Open Photos
        </button>

        <div className="mx-1 h-5 w-px bg-zinc-200 dark:bg-zinc-700" />

        <button
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo (Cmd/Ctrl+Z)"
          className="rounded p-1.5 text-zinc-600 transition hover:bg-zinc-100 disabled:opacity-35 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <Undo2 className="h-4 w-4" />
        </button>
        <button
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo (Cmd/Ctrl+Shift+Z)"
          className="rounded p-1.5 text-zinc-600 transition hover:bg-zinc-100 disabled:opacity-35 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <Redo2 className="h-4 w-4" />
        </button>

        <div className="mx-1 h-5 w-px bg-zinc-200 dark:bg-zinc-700" />

        <button
          onClick={onCopyCrs}
          disabled={!hasActivePhoto}
          title="Copy Lightroom Settings"
          className="flex items-center gap-1 rounded px-2 py-1 text-xs text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-35 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <ClipboardCopy className="h-3.5 w-3.5" />
          Copy LR
        </button>
        <button
          onClick={onPasteCrs}
          disabled={!hasActivePhoto || !hasCopiedCrs}
          title="Paste Lightroom Settings"
          className="flex items-center gap-1 rounded px-2 py-1 text-xs text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-35 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <ClipboardPaste className="h-3.5 w-3.5" />
          Paste LR
        </button>
      </div>

      <div className="flex items-center gap-2">
        {exifStatus && (
          <span
            title={exifStatus.error ?? exifStatus.path ?? ""}
            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
              exifStatus.available
                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                : "bg-red-500/15 text-red-700 dark:text-red-400"
            }`}
          >
            {exifStatus.available ? `ExifTool ${exifStatus.version ?? ""}` : "ExifTool Missing"}
          </span>
        )}

        <button
          onClick={onOpenPrivacyModal}
          disabled={!hasActivePhoto}
          className="flex items-center gap-1.5 rounded-md border border-zinc-300 px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-35 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
          Clean Copy
        </button>

        <button
          onClick={onOpenSaveModal}
          disabled={!hasActivePhoto || pendingCount === 0}
          className="flex items-center gap-1.5 rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400 disabled:opacity-35"
        >
          <Save className="h-3.5 w-3.5" />
          Save
          {pendingCount > 0 && (
            <span className="ml-0.5 rounded-full bg-zinc-950/20 px-1.5 py-0.2 text-[10px]">
              {pendingCount}
            </span>
          )}
        </button>

        <button
          onClick={onToggleTheme}
          title={isDark ? "Switch to light mode" : "Switch to dark mode"}
          className="rounded p-1.5 text-zinc-600 transition hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
}
