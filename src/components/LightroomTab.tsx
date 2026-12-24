import { Check, ChevronDown, ChevronRight, Copy, RotateCcw, Search, Sparkles } from "lucide-react";
import { useState } from "react";
import { buildResetEdits, formatLightroomSummaryText } from "../lib/lightroom";
import type { LightroomFieldState, LightroomPanelId, LightroomSummary, MetadataValue } from "../lib/types";
import { ColorGradingWheels } from "./ColorGradingWheels";
import { ToneCurveChart } from "./ToneCurveChart";

interface LightroomTabProps {
  fileName: string;
  summary: LightroomSummary;
  onUpdateField: (tag: string, value: MetadataValue) => void;
  onBatchUpdate: (edits: Record<string, MetadataValue>) => void;
}

export function LightroomTab({ fileName, summary, onUpdateField, onBatchUpdate }: LightroomTabProps) {
  const [appliedOnly, setAppliedOnly] = useState(true);
  const [query, setQuery] = useState("");
  const [copied, setCopied] = useState(false);
  const [openPanels, setOpenPanels] = useState<Set<string>>(
    new Set(["profile", "basic", "toneCurve", "hsl", "colorGrading", "detail", "crop", "masks"]),
  );

  const togglePanel = (id: string) => {
    setOpenPanels((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCopySummary = async () => {
    const text = formatLightroomSummaryText(fileName, summary);
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const normalizedQuery = query.trim().toLowerCase();

  const renderField = (f: LightroomFieldState) => {
    const { def, value, isModified, formatted } = f;

    return (
      <div
        key={def.tag}
        className={`rounded-md px-2 py-1.5 transition ${
          isModified ? "bg-amber-500/8" : "hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40"
        }`}
      >
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
            {def.colorDot && (
              <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: def.colorDot }} />
            )}
            <span className={isModified ? "font-medium text-zinc-900 dark:text-zinc-100" : ""}>{def.label}</span>
          </span>
          <span
            className={`font-mono text-[11px] ${
              isModified ? "font-semibold text-amber-600 dark:text-amber-400" : "text-zinc-400"
            }`}
          >
            {formatted}
          </span>
        </div>

        <div className="mt-1">
          {def.control === "slider" && (
            <input
              type="range"
              min={def.min ?? -100}
              max={def.max ?? 100}
              step={def.step ?? 1}
              value={Number(value) || 0}
              onChange={(e) => onUpdateField(def.tag, Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer rounded-lg bg-zinc-200 dark:bg-zinc-800"
            />
          )}

          {def.control === "number" && (
            <input
              type="number"
              min={def.min}
              max={def.max}
              step={def.step ?? 0.01}
              value={Number(value) || 0}
              onChange={(e) => onUpdateField(def.tag, Number(e.target.value))}
              className="w-full rounded border border-zinc-300 bg-white px-2 py-1 font-mono text-[11px] text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          )}

          {def.control === "select" && def.options && (
            <select
              value={String(value)}
              onChange={(e) => onUpdateField(def.tag, e.target.value)}
              className="w-full rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            >
              {def.options.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          )}

          {def.control === "boolean" && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-zinc-600 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={Boolean(value === true || value === "True" || value === 1 || value === "1")}
                onChange={(e) => onUpdateField(def.tag, e.target.checked)}
                className="rounded border-zinc-300 accent-amber-500"
              />
              {value === true || value === "True" || value === 1 || value === "1" ? "Enabled" : "Disabled"}
            </label>
          )}

          {def.control === "string" && (
            <input
              type="text"
              value={String(value ?? "")}
              onChange={(e) => onUpdateField(def.tag, e.target.value)}
              className="w-full rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3 p-3">
      {/* Header summary */}
      <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/70">
        {!summary.hasLightroomData ? (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              <Sparkles className="h-3.5 w-3.5 text-zinc-400" />
              No Embedded Lightroom Edits Found
            </div>
            <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
              This image has no <code className="rounded bg-zinc-200 px-1 dark:bg-zinc-800">XMP-crs:</code>{" "}
              develop tags. That usually means metadata was stripped on export, it came straight out of camera,
              or it was edited in another app. You can still stage edits below or toggle{" "}
              <strong>All Tags</strong> to inspect defaults.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {summary.totalModified} edit{summary.totalModified === 1 ? "" : "s"} applied
                </div>
                <div className="mt-0.5 flex flex-wrap gap-1.5 text-[10px] text-zinc-500 dark:text-zinc-400">
                  {summary.processVersion && <span>Process v{summary.processVersion}</span>}
                  {(summary.lookName || summary.cameraProfile) && (
                    <span>· {summary.lookName ?? summary.cameraProfile}</span>
                  )}
                  {summary.isBlackAndWhite && <span>· B&W</span>}
                  {summary.masks.length > 0 && <span>· {summary.masks.length} mask{summary.masks.length === 1 ? "" : "s"}</span>}
                  {summary.crop.hasCrop && <span>· Cropped</span>}
                </div>
              </div>
              <button
                onClick={handleCopySummary}
                title="Copy edit summary to clipboard"
                className="flex shrink-0 items-center gap-1 rounded border border-zinc-300 bg-white px-2 py-1 text-[10px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="text-[10px] text-amber-600/90 dark:text-amber-400/80">
              Note: Editing <code>crs:</code> tags updates XMP metadata only; it does not re-render pixels.
            </p>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute top-1.5 left-2 h-3.5 w-3.5 text-zinc-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter edits..."
            className="w-full rounded-md border border-zinc-300 bg-white py-1 pr-2 pl-7 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-amber-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </div>
        <button
          onClick={() => setAppliedOnly((v) => !v)}
          className={`shrink-0 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
            appliedOnly
              ? "border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-400"
              : "border-zinc-300 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
          }`}
        >
          {appliedOnly ? "Applied Only" : "All Tags"}
        </button>
      </div>

      {/* Reset All */}
      {summary.totalModified > 0 && (
        <div className="flex justify-end">
          <button
            onClick={() => onBatchUpdate(buildResetEdits())}
            className="flex items-center gap-1 text-[11px] text-zinc-500 hover:text-red-500"
          >
            <RotateCcw className="h-3 w-3" />
            Reset all Lightroom fields
          </button>
        </div>
      )}

      {/* Develop panels */}
      <div className="space-y-2">
        {summary.panels.map((panel) => {
          const visibleFields = panel.fields.filter((f) => {
            if (appliedOnly && !f.isModified && !normalizedQuery) return false;
            if (normalizedQuery) {
              return (
                f.def.label.toLowerCase().includes(normalizedQuery) ||
                f.def.shortKey.toLowerCase().includes(normalizedQuery)
              );
            }
            return true;
          });

          const showCurve = panel.id === "toneCurve" && (!appliedOnly || summary.curves.some((c) => !c.isDefault));
          const showGrading =
            panel.id === "colorGrading" && (!appliedOnly || summary.colorGrading.some((g) => g.isModified));

          if (visibleFields.length === 0 && !showCurve && !showGrading) return null;
          const isOpen = openPanels.has(panel.id);

          return (
            <section
              key={panel.id}
              className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/50"
            >
              <div className="flex items-center justify-between px-2.5 py-2 hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                <button
                  onClick={() => togglePanel(panel.id)}
                  className="flex flex-1 items-center gap-1.5 text-left text-xs font-semibold text-zinc-800 dark:text-zinc-200"
                >
                  {isOpen ? (
                    <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
                  )}
                  {panel.title}
                  {panel.modifiedCount > 0 && (
                    <span className="ml-1 rounded-full bg-amber-500/20 px-1.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                      {panel.modifiedCount}
                    </span>
                  )}
                </button>
                {panel.modifiedCount > 0 && (
                  <button
                    onClick={() => onBatchUpdate(buildResetEdits(panel.id as LightroomPanelId))}
                    title={`Reset ${panel.title}`}
                    className="rounded p-1 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 dark:hover:bg-zinc-700 dark:hover:text-zinc-200"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                )}
              </div>

              {isOpen && (
                <div className="space-y-2 border-t border-zinc-200 p-2 dark:border-zinc-800">
                  {showCurve && <ToneCurveChart curves={summary.curves} />}
                  {showGrading && (
                    <ColorGradingWheels
                      wheels={summary.colorGrading}
                      blending={summary.colorGradingBlending}
                      balance={summary.colorGradingBalance}
                    />
                  )}
                  {visibleFields.map(renderField)}
                </div>
              )}
            </section>
          );
        })}

        {/* Masks section */}
        {summary.masks.length > 0 && (
          <section className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/50">
            <button
              onClick={() => togglePanel("masks")}
              className="flex w-full items-center gap-1.5 px-2.5 py-2 text-left text-xs font-semibold text-zinc-800 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-800/50"
            >
              {openPanels.has("masks") ? (
                <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
              )}
              Masks & Local Adjustments
              <span className="ml-1 rounded-full bg-amber-500/20 px-1.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                {summary.masks.length}
              </span>
            </button>
            {openPanels.has("masks") && (
              <div className="space-y-2 border-t border-zinc-200 p-2 dark:border-zinc-800">
                {summary.masks.map((m, i) => (
                  <div
                    key={i}
                    className="rounded-md border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-950/60"
                  >
                    <div className="flex items-center justify-between text-[11px] font-medium text-zinc-800 dark:text-zinc-200">
                      <span>{m.name}</span>
                      <span className="rounded bg-zinc-200 px-1.5 py-0.5 text-[10px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                        {m.type}
                      </span>
                    </div>
                    {m.adjustments.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {m.adjustments.map((adj, j) => (
                          <span
                            key={j}
                            className="rounded bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-700 dark:text-amber-400"
                          >
                            {adj.label} {adj.value}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* History */}
        {summary.history.length > 0 && (
          <section className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/50">
            <button
              onClick={() => togglePanel("history")}
              className="flex w-full items-center gap-1.5 px-2.5 py-2 text-left text-xs font-semibold text-zinc-800 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-800/50"
            >
              {openPanels.has("history") ? (
                <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
              )}
              Edit History ({summary.history.length})
            </button>
            {openPanels.has("history") && (
              <div className="space-y-1.5 border-t border-zinc-200 p-2 dark:border-zinc-800">
                {summary.history.map((h, i) => (
                  <div key={i} className="rounded bg-zinc-50 px-2 py-1.5 text-[10px] dark:bg-zinc-950/60">
                    <div className="font-medium text-zinc-800 dark:text-zinc-200">
                      {h.action} {h.software ? `· ${h.software}` : ""}
                    </div>
                    {h.when && <div className="font-mono text-zinc-500">{h.when}</div>}
                    {h.parameters && <div className="text-zinc-400">{h.parameters}</div>}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
