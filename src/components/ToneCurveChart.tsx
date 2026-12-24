import { useState } from "react";
import type { ToneCurvePoints } from "../lib/types";

interface ToneCurveChartProps {
  curves: ToneCurvePoints[];
}

const CHANNEL_COLORS: Record<ToneCurvePoints["channel"], string> = {
  RGB: "#e4e4e7",
  Red: "#ef4444",
  Green: "#22c55e",
  Blue: "#3b82f6",
};

export function ToneCurveChart({ curves }: ToneCurveChartProps) {
  const [selected, setSelected] = useState<ToneCurvePoints["channel"]>("RGB");
  const activeCurve = curves.find((c) => c.channel === selected) ?? curves[0];
  const anyModified = curves.some((c) => !c.isDefault);

  const size = 180;
  const toSvg = (x: number, y: number): [number, number] => [
    (x / 255) * size,
    size - (y / 255) * size,
  ];

  const pathD = activeCurve.points
    .map(([x, y], i) => {
      const [sx, sy] = toSvg(x, y);
      return `${i === 0 ? "M" : "L"} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
          Point Curve {!anyModified && <span className="text-zinc-400">(Linear)</span>}
        </span>
        <div className="flex gap-1">
          {curves.map((c) => (
            <button
              key={c.channel}
              onClick={() => setSelected(c.channel)}
              className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition ${
                selected === c.channel
                  ? "bg-zinc-800 text-white dark:bg-zinc-700"
                  : "text-zinc-500 hover:bg-zinc-200 dark:hover:bg-zinc-800"
              }`}
            >
              {c.channel}
              {!c.isDefault && <span className="ml-0.5 text-amber-400">•</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="flex justify-center">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="rounded border border-zinc-300 bg-zinc-900 dark:border-zinc-800">
          {/* Grid lines */}
          {[0.25, 0.5, 0.75].map((frac) => (
            <g key={frac} stroke="rgba(255,255,255,0.08)" strokeWidth="1">
              <line x1={size * frac} y1={0} x2={size * frac} y2={size} />
              <line x1={0} y1={size * frac} x2={size} y2={size * frac} />
            </g>
          ))}
          {/* Linear diagonal */}
          <line x1={0} y1={size} x2={size} y2={0} stroke="rgba(255,255,255,0.18)" strokeDasharray="3 3" />
          {/* Curve path */}
          <path d={pathD} fill="none" stroke={CHANNEL_COLORS[activeCurve.channel]} strokeWidth="2" />
          {/* Control points */}
          {activeCurve.points.map(([x, y], i) => {
            const [sx, sy] = toSvg(x, y);
            return (
              <circle
                key={i}
                cx={sx}
                cy={sy}
                r={3.2}
                fill={CHANNEL_COLORS[activeCurve.channel]}
                stroke="#18181b"
                strokeWidth="1"
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}
