import type { ColorGradingWheel } from "../lib/types";

interface ColorGradingWheelsProps {
  wheels: ColorGradingWheel[];
  blending: number;
  balance: number;
}

export function ColorGradingWheels({ wheels, blending, balance }: ColorGradingWheelsProps) {
  const size = 64;
  const r = size / 2 - 4;
  const cx = size / 2;
  const cy = size / 2;

  return (
    <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
      <div className="grid grid-cols-4 gap-2 text-center">
        {wheels.map((w) => {
          const rad = ((w.hue - 90) * Math.PI) / 180;
          const dist = (Math.min(100, Math.max(0, w.saturation)) / 100) * (r - 2);
          const dx = cx + Math.cos(rad) * dist;
          const dy = cy + Math.sin(rad) * dist;

          return (
            <div key={w.zone} className="flex flex-col items-center">
              <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
                <circle cx={cx} cy={cy} r={r} fill="rgba(24,24,27,0.85)" stroke={w.isModified ? "#f59e0b" : "#3f3f46"} strokeWidth="1.5" />
                <circle cx={cx} cy={cy} r={2} fill="#71717a" />
                {w.saturation > 0 && (
                  <>
                    <line x1={cx} y1={cy} x2={dx} y2={dy} stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
                    <circle
                      cx={dx}
                      cy={dy}
                      r={4.5}
                      fill={`hsl(${w.hue}, ${Math.max(40, w.saturation)}%, 55%)`}
                      stroke="#ffffff"
                      strokeWidth="1.2"
                    />
                  </>
                )}
              </svg>
              <span className="mt-1 text-[10px] font-medium text-zinc-600 dark:text-zinc-300">{w.zone}</span>
              <span className="font-mono text-[9px] text-zinc-500">
                H:{Math.round(w.hue)} S:{Math.round(w.saturation)} L:{Math.round(w.luminance)}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between border-t border-zinc-200 pt-2 font-mono text-[10px] text-zinc-500 dark:border-zinc-800">
        <span>Blending: {Math.round(blending)}</span>
        <span>Balance: {balance > 0 ? `+${Math.round(balance)}` : Math.round(balance)}</span>
      </div>
    </div>
  );
}
