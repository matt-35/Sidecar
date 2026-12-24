import { Save, X } from "lucide-react";
import { useState } from "react";
import { formatMetaValue } from "../lib/metadataDiff";
import type { PendingChange } from "../lib/types";

interface SaveConfirmModalProps {
  fileName: string;
  changes: PendingChange[];
  onClose: () => void;
  onSaveInPlace: (createBackup: boolean) => void;
  onSaveCopy: () => void;
}

export function SaveConfirmModal({
  fileName,
  changes,
  onClose,
  onSaveInPlace,
  onSaveCopy,
}: SaveConfirmModalProps) {
  const [createBackup, setCreateBackup] = useState(true);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-3 flex items-start justify-between">
          <div className="flex items-center gap-2">
            <Save className="h-5 w-5 text-amber-500" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Save {changes.length} Metadata Change{changes.length === 1 ? "" : "s"}
              </h2>
              <p className="text-[11px] text-zinc-500">{fileName}</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-60 space-y-1.5 overflow-y-auto rounded-lg border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-950/50">
          {changes.map((c) => (
            <div key={c.tag} className="rounded border border-zinc-200 bg-white p-2 text-[11px] dark:border-zinc-800 dark:bg-zinc-900">
              <div className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">{c.tag}</div>
              <div className="mt-1 flex items-center gap-2 font-mono text-[10px]">
                <span className="truncate text-red-500 line-through">{formatMetaValue(c.oldValue)}</span>
                <span className="text-zinc-400">→</span>
                <span className="truncate text-emerald-600 dark:text-emerald-400">{formatMetaValue(c.newValue)}</span>
              </div>
            </div>
          ))}
        </div>

        <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
          <input
            type="checkbox"
            checked={createBackup}
            onChange={(e) => setCreateBackup(e.target.checked)}
            className="accent-amber-500"
          />
          Keep original backup (<code>.original</code>) when saving in place
        </label>

        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Cancel
          </button>
          <button
            onClick={onSaveCopy}
            className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            Save Copy As…
          </button>
          <button
            onClick={() => onSaveInPlace(createBackup)}
            className="rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
          >
            Save in Place
          </button>
        </div>
      </div>
    </div>
  );
}
