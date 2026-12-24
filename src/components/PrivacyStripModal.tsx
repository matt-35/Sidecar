import { ShieldCheck, X } from "lucide-react";
import { useState } from "react";
import type { StripOptions } from "../lib/types";

interface PrivacyStripModalProps {
  fileName: string;
  onClose: () => void;
  onConfirm: (options: StripOptions) => void;
}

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

export function PrivacyStripModal({ fileName, onClose, onConfirm }: PrivacyStripModalProps) {
  const [options, setOptions] = useState<StripOptions>(PRESETS.social);

  const toggle = (key: keyof StripOptions) => {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const rows: Array<{ key: keyof StripOptions; label: string; desc: string }> = [
    { key: "stripGps", label: "GPS & Location", desc: "Coordinates, altitude, direction" },
    { key: "stripSerials", label: "Serial Numbers & Owner", desc: "Camera/lens serials, body owner name" },
    { key: "stripPersonal", label: "Personal & Descriptive", desc: "Creator, copyright, caption, title, keywords" },
    { key: "stripLightroom", label: "Lightroom Edits (crs: & FilterList)", desc: "Develop sliders, masks, AI Denoise filters, tone curves" },
    { key: "stripCredentials", label: "Content Credentials (C2PA / Provenance)", desc: "JUMBF manifests and Adobe cloud provenance URLs" },
    { key: "stripHistory", label: "Edit History (xmpMM)", desc: "Software agents and timestamps" },
    { key: "stripThumbnails", label: "Embedded Thumbnails", desc: "Preview and thumbnail images inside file" },
    { key: "stripTechnical", label: "All EXIF Camera Data", desc: "Camera model, lens, shutter, aperture, ISO" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mb-3 flex items-start justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-500" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Save Clean Copy</h2>
              <p className="text-[11px] text-zinc-500">Original file ({fileName}) will not be modified.</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Presets */}
        <div className="mb-3 flex gap-1.5">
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

        {/* Checkboxes */}
        <div className="max-h-64 space-y-1.5 overflow-y-auto rounded-lg border border-zinc-200 p-2 dark:border-zinc-800">
          {rows.map((r) => (
            <label
              key={r.key}
              className="flex cursor-pointer items-start gap-2.5 rounded-md p-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
            >
              <input
                type="checkbox"
                checked={options[r.key]}
                onChange={() => toggle(r.key)}
                className="mt-0.5 accent-emerald-500"
              />
              <div>
                <div className="text-xs font-medium text-zinc-800 dark:text-zinc-200">{r.label}</div>
                <div className="text-[10px] text-zinc-500">{r.desc}</div>
              </div>
            </label>
          ))}
        </div>

        {/* Preserve options */}
        <div className="mt-3 flex gap-4 text-[11px] text-zinc-600 dark:text-zinc-300">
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

        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-md border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Cancel
          </button>
          <button
            onClick={() => onConfirm(options)}
            className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            Choose Destination & Export
          </button>
        </div>
      </div>
    </div>
  );
}
