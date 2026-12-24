import { Check, ChevronDown, ChevronRight, Copy, Search, Sparkles } from "lucide-react";
import { useState } from "react";
import { formatLightroomSummaryText } from "../lib/lightroom";
import type { LightroomFieldState, LightroomSummary } from "../lib/types";
import { ColorGradingWheels } from "./ColorGradingWheels";
import { LightroomSlider } from "./LightroomSlider";
import { ToneCurveChart } from "./ToneCurveChart";

interface LightroomTabProps {
  fileName: string;
  summary: LightroomSummary;
}

export function LightroomTab({ fileName, summary }: LightroomTabProps) {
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

    if (def.control === "slider") {
      return (
        <LightroomSlider
          key={def.tag}
          def={def}
          value={value}
          isModified={isModified}
          formatted={formatted}
        />
      );
    }

    return (
      <div
        key={def.tag}
        className={`flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-[11px] ${
          isModified ? "bg-amber-500/[0.06]" : ""
        }`}
      >
        <span className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
          {def.colorDot && (
            <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: def.colorDot }} />
          )}
          <span className={isModified ? "font-medium text-zinc-900 dark:text-zinc-100" : ""}>
            {def.label}
          </span>
        </span>
        <span
          className={`font-mono text-[11px] tabular-nums ${
            isModified ? "font-semibold text-amber-600 dark:text-amber-400" : "text-zinc-400 dark:text-zinc-500"
          }`}
        >
          {formatted}
        </span>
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
              or it was edited in another app.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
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
                  {summary.masks.length > 0 && (
                    <span>
                      · {summary.masks.length} mask{summary.masks.length === 1 ? "" : "s"}
                    </span>
                  )}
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
            <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
              Read-only view of embedded Lightroom / Camera Raw develop settings.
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
              <button
                onClick={() => togglePanel(panel.id)}
                className="flex w-full items-center gap-1.5 px-2.5 py-2 text-left text-xs font-semibold text-zinc-800 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-800/50"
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

              {isOpen && (
                <div className="space-y-1 border-t border-zinc-200 p-2 dark:border-zinc-800">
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
