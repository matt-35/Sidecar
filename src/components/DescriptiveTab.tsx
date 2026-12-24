import { MapPin, Plus, Star, Trash2, X } from "lucide-react";
import { useState } from "react";
import { normalizeKeywords, validateGpsCoordinate } from "../lib/metadataDiff";
import type { MetadataValue, RawMetadata } from "../lib/types";

interface DescriptiveTabProps {
  meta: RawMetadata;
  onUpdateField: (tag: string, value: MetadataValue) => void;
  onBatchUpdate: (edits: Record<string, MetadataValue>) => void;
}

const COLOR_LABELS = ["", "Red", "Yellow", "Green", "Blue", "Purple"];

export function DescriptiveTab({ meta, onUpdateField, onBatchUpdate }: DescriptiveTabProps) {
  const [keywordInput, setKeywordInput] = useState("");

  const title = String(meta["XMP-dc:Title"] ?? meta["IPTC:ObjectName"] ?? "");
  const headline = String(meta["XMP-photoshop:Headline"] ?? meta["IPTC:Headline"] ?? "");
  const description = String(
    meta["XMP-dc:Description"] ?? meta["IPTC:Caption-Abstract"] ?? meta["IFD0:ImageDescription"] ?? "",
  );
  const creator = String(meta["XMP-dc:Creator"] ?? meta["IFD0:Artist"] ?? meta["IPTC:By-line"] ?? "");
  const copyright = String(meta["XMP-dc:Rights"] ?? meta["IFD0:Copyright"] ?? meta["IPTC:CopyrightNotice"] ?? "");
  const credit = String(meta["XMP-photoshop:Credit"] ?? meta["IPTC:Credit"] ?? "");
  const dateOriginal = String(meta["ExifIFD:DateTimeOriginal"] ?? "");
  const rating = Number(meta["XMP-xmp:Rating"] ?? 0) || 0;
  const label = String(meta["XMP-xmp:Label"] ?? "");

  const keywords = normalizeKeywords(meta["XMP-dc:Subject"] ?? meta["IPTC:Keywords"]);

  const latRaw = meta["GPS:GPSLatitude"] ?? meta["Composite:GPSLatitude"] ?? "";
  const lngRaw = meta["GPS:GPSLongitude"] ?? meta["Composite:GPSLongitude"] ?? "";
  const altRaw = meta["GPS:GPSAltitude"] ?? meta["Composite:GPSAltitude"] ?? "";
  const latStr = String(latRaw);
  const lngStr = String(lngRaw);
  const altStr = String(altRaw);

  const latErr = validateGpsCoordinate(latStr, "lat");
  const lngErr = validateGpsCoordinate(lngStr, "lng");

  const addKeywords = () => {
    const incoming = normalizeKeywords(keywordInput);
    if (incoming.length === 0) return;
    const merged = Array.from(new Set([...keywords, ...incoming]));
    onBatchUpdate({
      "XMP-dc:Subject": merged,
      "IPTC:Keywords": merged,
    });
    setKeywordInput("");
  };

  const removeKeyword = (kw: string) => {
    const next = keywords.filter((k) => k !== kw);
    onBatchUpdate({
      "XMP-dc:Subject": next,
      "IPTC:Keywords": next,
    });
  };

  const clearGps = () => {
    onBatchUpdate({
      "GPS:GPSLatitude": null,
      "GPS:GPSLongitude": null,
      "GPS:GPSAltitude": null,
      "GPS:GPSLatitudeRef": null,
      "GPS:GPSLongitudeRef": null,
    });
  };

  const inputClass =
    "w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:border-amber-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100";
  const labelClass = "mb-1 block text-[11px] font-medium text-zinc-500 dark:text-zinc-400";

  return (
    <div className="space-y-4 p-3">
      {/* Rating & Color Label */}
      <div className="grid grid-cols-2 gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
        <div>
          <span className={labelClass}>Rating</span>
          <div className="flex items-center gap-0.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                onClick={() => onUpdateField("XMP-xmp:Rating", rating === n ? 0 : n)}
                className="p-0.5 transition hover:scale-110"
                title={`${n} star${n === 1 ? "" : "s"}`}
              >
                <Star
                  className={`h-4 w-4 ${
                    n <= rating ? "fill-amber-400 text-amber-400" : "text-zinc-400 dark:text-zinc-600"
                  }`}
                />
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className={labelClass}>Color Label</label>
          <select
            value={label}
            onChange={(e) => onUpdateField("XMP-xmp:Label", e.target.value || null)}
            className={inputClass}
          >
            {COLOR_LABELS.map((c) => (
              <option key={c} value={c}>
                {c || "None"}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Text fields */}
      <div className="space-y-3">
        <div>
          <label className={labelClass}>Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) =>
              onBatchUpdate({
                "XMP-dc:Title": e.target.value,
                "IPTC:ObjectName": e.target.value,
              })
            }
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Headline</label>
          <input
            type="text"
            value={headline}
            onChange={(e) =>
              onBatchUpdate({
                "XMP-photoshop:Headline": e.target.value,
                "IPTC:Headline": e.target.value,
              })
            }
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Caption / Description</label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) =>
              onBatchUpdate({
                "XMP-dc:Description": e.target.value,
                "IPTC:Caption-Abstract": e.target.value,
              })
            }
            className={inputClass}
          />
        </div>
      </div>

      {/* Keywords */}
      <div>
        <label className={labelClass}>Keywords ({keywords.length})</label>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {keywords.map((kw) => (
            <span
              key={kw}
              className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300"
            >
              {kw}
              <button onClick={() => removeKeyword(kw)} className="hover:text-red-500">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
        <div className="flex gap-1.5">
          <input
            type="text"
            value={keywordInput}
            onChange={(e) => setKeywordInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addKeywords();
              }
            }}
            placeholder="Add keywords (comma-separated)..."
            className={inputClass}
          />
          <button
            onClick={addKeywords}
            className="shrink-0 rounded-md bg-zinc-200 px-2.5 text-zinc-700 hover:bg-zinc-300 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Creator & Copyright */}
      <div className="space-y-3 border-t border-zinc-200 pt-3 dark:border-zinc-800">
        <div>
          <label className={labelClass}>Creator / Artist</label>
          <input
            type="text"
            value={creator}
            onChange={(e) =>
              onBatchUpdate({
                "XMP-dc:Creator": e.target.value,
                "IFD0:Artist": e.target.value,
                "IPTC:By-line": e.target.value,
              })
            }
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Copyright</label>
          <input
            type="text"
            value={copyright}
            onChange={(e) =>
              onBatchUpdate({
                "XMP-dc:Rights": e.target.value,
                "IFD0:Copyright": e.target.value,
                "IPTC:CopyrightNotice": e.target.value,
              })
            }
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Credit</label>
          <input
            type="text"
            value={credit}
            onChange={(e) =>
              onBatchUpdate({
                "XMP-photoshop:Credit": e.target.value,
                "IPTC:Credit": e.target.value,
              })
            }
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Date / Time Original</label>
          <input
            type="text"
            value={dateOriginal}
            placeholder="YYYY:MM:DD HH:MM:SS"
            onChange={(e) => onUpdateField("ExifIFD:DateTimeOriginal", e.target.value)}
            className={`${inputClass} font-mono`}
          />
        </div>
      </div>

      {/* GPS */}
      <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
        <div className="mb-2 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
            <MapPin className="h-3.5 w-3.5 text-emerald-500" />
            Location (GPS)
          </span>
          {(latStr || lngStr || altStr) && (
            <button
              onClick={clearGps}
              className="flex items-center gap-1 text-[10px] text-red-500 hover:underline"
            >
              <Trash2 className="h-3 w-3" />
              Remove GPS
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelClass}>Latitude</label>
            <input
              type="text"
              value={latStr}
              onChange={(e) => onUpdateField("GPS:GPSLatitude", e.target.value || null)}
              className={`${inputClass} font-mono`}
            />
            {latErr && <p className="mt-0.5 text-[10px] text-red-500">{latErr}</p>}
          </div>
          <div>
            <label className={labelClass}>Longitude</label>
            <input
              type="text"
              value={lngStr}
              onChange={(e) => onUpdateField("GPS:GPSLongitude", e.target.value || null)}
              className={`${inputClass} font-mono`}
            />
            {lngErr && <p className="mt-0.5 text-[10px] text-red-500">{lngErr}</p>}
          </div>
          <div className="col-span-2">
            <label className={labelClass}>Altitude (m)</label>
            <input
              type="text"
              value={altStr}
              onChange={(e) => onUpdateField("GPS:GPSAltitude", e.target.value || null)}
              className={`${inputClass} font-mono`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
