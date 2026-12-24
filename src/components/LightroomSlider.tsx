import type { LightroomFieldDef, MetadataValue } from "../lib/types";

interface LightroomSliderProps {
  def: LightroomFieldDef;
  value: MetadataValue;
  isModified: boolean;
  formatted: string;
}

const CHANNEL_HEX: Record<string, string> = {
  Red: "#ef4444",
  Orange: "#f97316",
  Yellow: "#eab308",
  Green: "#22c55e",
  Aqua: "#06b6d4",
  Blue: "#3b82f6",
  Purple: "#a855f7",
  Magenta: "#ec4899",
};

function getTrackGradient(def: LightroomFieldDef): string | null {
  const key = def.shortKey;
  if (key === "Temperature" || key === "IncrementalTemperature") {
    return "linear-gradient(to right, #3b82f6, #94a3b8 48%, #e5e7eb 52%, #f59e0b)";
  }
  if (key === "Tint" || key === "IncrementalTint") {
    return "linear-gradient(to right, #22c55e, #d4d4d8 50%, #d946ef)";
  }
  if (key === "Saturation" || key === "Vibrance") {
    return "linear-gradient(to right, #52525b 0%, #71717a 45%, #ef4444 65%, #f59e0b 77%, #22c55e 88%, #3b82f6 100%)";
  }
  if (key.startsWith("SaturationAdjustment")) {
    const color = key.replace("SaturationAdjustment", "");
    const hex = CHANNEL_HEX[color] ?? "#f59e0b";
    return `linear-gradient(to right, #52525b, ${hex})`;
  }
  if (key.startsWith("LuminanceAdjustment")) {
    const color = key.replace("LuminanceAdjustment", "");
    const hex = CHANNEL_HEX[color] ?? "#a1a1aa";
    return `linear-gradient(to right, #18181b, ${hex} 50%, #fafafa)`;
  }
  if (key.startsWith("HueAdjustment")) {
    const color = key.replace("HueAdjustment", "");
    const hueStops: Record<string, string> = {
      Red: "linear-gradient(to right, #ec4899, #ef4444, #f97316)",
      Orange: "linear-gradient(to right, #ef4444, #f97316, #eab308)",
      Yellow: "linear-gradient(to right, #f97316, #eab308, #84cc16)",
      Green: "linear-gradient(to right, #eab308, #22c55e, #06b6d4)",
      Aqua: "linear-gradient(to right, #22c55e, #06b6d4, #3b82f6)",
      Blue: "linear-gradient(to right, #06b6d4, #3b82f6, #8b5cf6)",
      Purple: "linear-gradient(to right, #3b82f6, #a855f7, #ec4899)",
      Magenta: "linear-gradient(to right, #a855f7, #ec4899, #ef4444)",
    };
    return hueStops[color] ?? null;
  }
  if (key === "PostCropVignetteAmount") {
    return "linear-gradient(to right, #09090b, #71717a 50%, #f4f4f5)";
  }
  return null;
}

export function LightroomSlider({ def, value, isModified, formatted }: LightroomSliderProps) {
  const min = def.min ?? -100;
  const max = def.max ?? 100;
  const numVal = Math.min(max, Math.max(min, Number(value) || 0));

  const pct = ((numVal - min) / (max - min)) * 100;
  const hasCenterZero = min < 0 && max > 0;
  const zeroPct = hasCenterZero ? ((0 - min) / (max - min)) * 100 : 0;

  const fillLeft = hasCenterZero ? Math.min(pct, zeroPct) : 0;
  const fillWidth = hasCenterZero ? Math.abs(pct - zeroPct) : pct;

  const gradient = getTrackGradient(def);

  return (
    <div
      className={`rounded px-2 py-1.5 ${
        isModified ? "bg-amber-500/[0.06]" : ""
      }`}
    >
      {/* Label row */}
      <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
        <span className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
          {def.colorDot && (
            <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: def.colorDot }} />
          )}
          <span className={isModified ? "font-medium text-zinc-900 dark:text-zinc-100" : ""}>
            {def.label}
          </span>
        </span>

        <span
          className={`min-w-[46px] text-right font-mono text-[11px] tabular-nums ${
            isModified
              ? "font-semibold text-amber-600 dark:text-amber-400"
              : "text-zinc-400 dark:text-zinc-500"
          }`}
        >
          {formatted}
        </span>
      </div>

      {/* Static Lightroom visual track (read-only) */}
      <div
        className="relative flex h-3.5 items-center select-none"
        role="meter"
        aria-label={def.label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={numVal}
      >
        {/* Background bar */}
        <div
          className={`relative h-[5px] w-full overflow-hidden rounded-full border border-black/15 dark:border-white/10 ${
            gradient ? "" : "bg-zinc-300 dark:bg-zinc-800"
          }`}
          style={gradient ? { background: gradient } : undefined}
        >
          {/* Active fill segment (neutral sliders only) */}
          {!gradient && (
            <div
              className={`absolute top-0 bottom-0 ${
                isModified ? "bg-amber-500/80 dark:bg-amber-400/85" : "bg-zinc-400 dark:bg-zinc-500"
              }`}
              style={{ left: `${fillLeft}%`, width: `${fillWidth}%` }}
            />
          )}
        </div>

        {/* Center zero tick mark */}
        {hasCenterZero && (
          <div
            className="pointer-events-none absolute top-0 bottom-0 w-px bg-zinc-500/70 dark:bg-zinc-400/60"
            style={{ left: `${zeroPct}%` }}
          />
        )}

        {/* Static position marker */}
        <div
          className={`pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 rounded-full border shadow-sm ${
            isModified
              ? "border-zinc-900 bg-zinc-100 ring-1 ring-amber-400/60 dark:border-zinc-950"
              : "border-zinc-700 bg-zinc-200 dark:border-zinc-950 dark:bg-zinc-400"
          }`}
          style={{ left: `${pct}%` }}
        />
      </div>
    </div>
  );
}
