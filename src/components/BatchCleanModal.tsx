import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import { FolderOpen, Layers, Loader2, ShieldCheck, X } from "lucide-react";
import { useEffect, useState } from "react";
import type {
  BatchCleanReport,
  BatchConflictMode,
  BatchProgressEvent,
  StripOptions,
} from "../lib/types";

interface BatchCleanModalProps {
  onClose: () => void;
}

const EXPORT_EXTENSIONS = ["jpg", "jpeg", "png", "tif", "tiff", "heic", "heif", "webp"];

const PRESETS: Record<string, StripOptions> = {
  social: {
    stripGps: true,
    stripSerials: true,
    stripPersonal: true,
    stripLightroom: true,
    stripCredentials: true,
    stripHistory: true,
    stripThumbnails: true,
    stripTechnical: false,
    keepOrientation: true,
    keepIcc: true,
  },
  locationSerials: {
    stripGps: true,
    stripSerials: true,
    stripPersonal: false,
    stripLightroom: false,
    stripCredentials: false,
    stripHistory: false,
    stripThumbnails: false,
    stripTechnical: false,
    keepOrientation: true,
    keepIcc: true,
  },
  full: {
    stripGps: true,
    stripSerials: true,
    stripPersonal: true,
    stripLightroom: true,
    stripCredentials: true,
    stripHistory: true,
    stripThumbnails: true,
    stripTechnical: true,
    keepOrientation: true,
    keepIcc: true,
  },
};

export function BatchCleanModal({ onClose }: BatchCleanModalProps) {
  const [phase, setPhase] = useState<"config" | "running" | "done">("config");
  const [inputDir, setInputDir] = useState("");
  const [outputDir, setOutputDir] = useState("");
  const [recursive, setRecursive] = useState(true);
  const [conflictMode, setConflictMode] = useState<BatchConflictMode>("skip");
  const [options, setOptions] = useState<StripOptions>(PRESETS.social);
  const [foundCount, setFoundCount] = useState<number | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [progress, setProgress] = useState({ current: 0, total: 0, fileName: "", cleaned: 0, skipped: 0, failed: 0 });
  const [report, setReport] = useState<BatchCleanReport | null>(null);

  // Re-scan whenever source folder or recursive toggle changes
  useEffect(() => {
    if (!inputDir) {
      setFoundCount(null);
      return;
    }
    let cancelled = false;
    setScanning(true);
    setError(null);
    invoke<string[]>("scan_folder_images", {
      folder: inputDir,
      recursive,
      extensions: EXPORT_EXTENSIONS,
    })
      .then((files) => {
        if (!cancelled) setFoundCount(files.length);
      })
      .catch((err) => {
        if (!cancelled) setError(String(err));
      })
      .finally(() => {
        if (!cancelled) setScanning(false);
      });
    return () => {
      cancelled = true;
    };
  }, [inputDir, recursive]);

  const pickInputDir = async () => {
    const selected = await open({ directory: true, multiple: false });
    if (typeof selected !== "string") return;
    setInputDir(selected);
    if (!outputDir) {
      setOutputDir(`${selected.replace(/[/\\]+$/, "")}_cleaned`);
    }
  };

  const pickOutputDir = async () => {
    const selected = await open({ directory: true, multiple: false });
    if (typeof selected !== "string") return;
    setOutputDir(selected);
  };

  const sameFolder =
    Boolean(inputDir && outputDir) &&
    inputDir.replace(/[/\\]+$/, "") === outputDir.replace(/[/\\]+$/, "");

  const canStart = Boolean(inputDir && outputDir && !sameFolder && (foundCount ?? 0) > 0 && !scanning);

  const handleStart = async () => {
    if (!canStart) return;
    setPhase("running");
    setError(null);
    setProgress({ current: 0, total: foundCount ?? 0, fileName: "", cleaned: 0, skipped: 0, failed: 0 });

    const unlisten = await listen<BatchProgressEvent>("batch-clean-progress", (ev) => {
      const p = ev.payload;
      setProgress((prev) => ({
        current: p.current,
        total: p.total,
        fileName: p.fileName,
        cleaned: prev.cleaned + (p.status === "cleaned" ? 1 : 0),
        skipped: prev.skipped + (p.status === "skipped" ? 1 : 0),
        failed: prev.failed + (p.status === "failed" ? 1 : 0),
      }));
    });

    try {
      const result = await invoke<BatchCleanReport>("start_batch_clean", {
        request: {
          inputDir,
          outputDir,
          recursive,
          extensions: EXPORT_EXTENSIONS,
          conflictMode,
          stripOptions: options,
        },
      });
      setReport(result);
      setPhase("done");
    } catch (err) {
      setError(String(err));
      setPhase("config");
    } finally {
      unlisten();
    }
  };

  const handleCancel = async () => {
    await invoke("cancel_batch_clean");
  };

  const toggle = (key: keyof StripOptions) => {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const rows: Array<{ key: keyof StripOptions; label: string }> = [
    { key: "stripGps", label: "GPS & Location" },
    { key: "stripSerials", label: "Serial Numbers & Owner" },
    { key: "stripPersonal", label: "Personal & Descriptive (Creator, Copyright, Keywords)" },
    { key: "stripLightroom", label: "Lightroom Edits (crs: & FilterList)" },
    { key: "stripCredentials", label: "Content Credentials (C2PA / Provenance)" },
    { key: "stripHistory", label: "Edit History (xmpMM)" },
    { key: "stripThumbnails", label: "Embedded Thumbnails" },
    { key: "stripTechnical", label: "All EXIF Camera Data" },
  ];

  const pct = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-4 flex items-start justify-between">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-emerald-500" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Batch Clean Folder
              </h2>
              <p className="text-[11px] text-zinc-500">
                Exports clean copies to a separate folder. Originals are never overwritten; DNG/RAW files are skipped.
              </p>
            </div>
          </div>
          {phase !== "running" && (
            <button onClick={onClose} className="rounded p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {phase === "config" && (
          <div className="space-y-3">
            {/* Folder pickers */}
            <div className="space-y-2 rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                  <span>Source Folder</span>
                  {scanning ? (
                    <span className="flex items-center gap-1 text-zinc-400">
                      <Loader2 className="h-3 w-3 animate-spin" /> Scanning...
                    </span>
                  ) : (
                    foundCount !== null && (
                      <span className="text-emerald-600 dark:text-emerald-400">
                        {foundCount} image{foundCount === 1 ? "" : "s"} found
                      </span>
                    )
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={inputDir}
                    placeholder="Choose source folder..."
                    className="flex-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 font-mono text-[11px] dark:border-zinc-700 dark:bg-zinc-900"
                  />
                  <button
                    onClick={() => void pickInputDir()}
                    className="flex shrink-0 items-center gap-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    Browse
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                  Output Folder (separate from source)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={outputDir}
                    onChange={(e) => setOutputDir(e.target.value)}
                    placeholder="Choose destination folder..."
                    className="flex-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 font-mono text-[11px] dark:border-zinc-700 dark:bg-zinc-900"
                  />
                  <button
                    onClick={() => void pickOutputDir()}
                    className="flex shrink-0 items-center gap-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    Browse
                  </button>
                </div>
                {sameFolder && (
                  <p className="mt-1 text-[10px] text-red-500">
                    Output folder must be different from the source folder so originals are never overwritten.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between pt-1 text-[11px]">
                <label className="flex cursor-pointer items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={recursive}
                    onChange={(e) => setRecursive(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  Include subfolders
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="text-zinc-500">If file exists:</span>
                  <select
                    value={conflictMode}
                    onChange={(e) => setConflictMode(e.target.value as BatchConflictMode)}
                    className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] dark:border-zinc-700 dark:bg-zinc-900"
                  >
                    <option value="skip">Skip</option>
                    <option value="renameSuffix">Add _clean suffix</option>
                    <option value="overwrite">Overwrite output copy</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Presets */}
            <div className="flex gap-1.5">
              <button
                onClick={() => setOptions(PRESETS.social)}
                className="flex-1 rounded-md border border-zinc-300 px-2 py-1 text-[11px] font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
              >
                Social Safe
              </button>
              <button
                onClick={() => setOptions(PRESETS.locationSerials)}
                className="flex-1 rounded-md border border-zinc-300 px-2 py-1 text-[11px] font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
              >
                GPS & Serials
              </button>
              <button
                onClick={() => setOptions(PRESETS.full)}
                className="flex-1 rounded-md border border-zinc-300 px-2 py-1 text-[11px] font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
              >
                Strip All
              </button>
            </div>

            {/* Strip checkboxes */}
            <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-zinc-200 p-2 dark:border-zinc-800">
              {rows.map((r) => (
                <label
                  key={r.key}
                  className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                >
                  <input
                    type="checkbox"
                    checked={options[r.key]}
                    onChange={() => toggle(r.key)}
                    className="accent-emerald-500"
                  />
                  <span className="text-zinc-800 dark:text-zinc-200">{r.label}</span>
                </label>
              ))}
            </div>

            <div className="flex gap-4 text-[11px] text-zinc-600 dark:text-zinc-300">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={options.keepOrientation}
                  onChange={() => toggle("keepOrientation")}
                  className="accent-amber-500"
                />
                Keep Orientation
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={options.keepIcc}
                  onChange={() => toggle("keepIcc")}
                  className="accent-amber-500"
                />
                Keep ICC Color Profile
              </label>
            </div>

            {error && (
              <div className="rounded-md bg-red-500/10 px-3 py-2 text-[11px] text-red-600 dark:text-red-400">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={onClose}
                className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                disabled={!canStart}
                onClick={() => void handleStart()}
                className="flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Clean {foundCount ?? 0} Image{foundCount === 1 ? "" : "s"}
              </button>
            </div>
          </div>
        )}

        {phase === "running" && (
          <div className="space-y-4 py-2">
            <div>
              <div className="mb-1.5 flex justify-between text-xs">
                <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                  {progress.fileName || "Starting..."}
                </span>
                <span className="font-mono text-zinc-500">
                  {progress.current} / {progress.total} ({pct}%)
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-150"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-lg bg-emerald-500/10 py-2 text-emerald-600 dark:text-emerald-400">
                <div className="font-mono text-base font-semibold">{progress.cleaned}</div>
                <div className="text-[10px]">Cleaned</div>
              </div>
              <div className="rounded-lg bg-zinc-200/70 py-2 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                <div className="font-mono text-base font-semibold">{progress.skipped}</div>
                <div className="text-[10px]">Skipped</div>
              </div>
              <div className="rounded-lg bg-red-500/10 py-2 text-red-600 dark:text-red-400">
                <div className="font-mono text-base font-semibold">{progress.failed}</div>
                <div className="text-[10px]">Failed</div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => void handleCancel()}
                className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
              >
                Cancel Batch
              </button>
            </div>
          </div>
        )}

        {phase === "done" && report && (
          <div className="space-y-4">
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-300">
              {report.cancelled ? "Batch cancelled early." : "Batch clean complete!"}{" "}
              Cleaned copies were saved to <span className="font-mono break-all">{outputDir}</span>.
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-lg bg-emerald-500/10 py-2 text-emerald-600 dark:text-emerald-400">
                <div className="font-mono text-base font-semibold">{report.cleaned}</div>
                <div className="text-[10px]">Cleaned</div>
              </div>
              <div className="rounded-lg bg-zinc-200/70 py-2 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                <div className="font-mono text-base font-semibold">{report.skipped}</div>
                <div className="text-[10px]">Skipped</div>
              </div>
              <div className="rounded-lg bg-red-500/10 py-2 text-red-600 dark:text-red-400">
                <div className="font-mono text-base font-semibold">{report.failed}</div>
                <div className="text-[10px]">Failed</div>
              </div>
            </div>

            {report.errors.length > 0 && (
              <div className="max-h-32 overflow-y-auto rounded-lg border border-red-500/30 bg-red-500/5 p-2 text-[10px]">
                {report.errors.map((e, i) => (
                  <div key={i} className="py-1 font-mono text-red-600 dark:text-red-400">
                    {e.filePath}: {e.message}
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end">
              <button
                onClick={onClose}
                className="rounded-md bg-zinc-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
