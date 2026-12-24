import type { MetadataValue, PendingChange, RawMetadata } from "./types";

/** Merge original metadata with staged edits to produce the effective current view. */
export function getEffectiveMetadata(
  original: RawMetadata,
  staged: Record<string, MetadataValue>,
): RawMetadata {
  return { ...original, ...staged };
}

function valuesEqual(a: MetadataValue | undefined, b: MetadataValue | undefined): boolean {
  if (a === b) return true;
  if (a === undefined && b === null) return true;
  if (a === null && b === undefined) return true;
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Build a sorted list of pending changes between original and staged edits. */
export function computePendingChanges(
  original: RawMetadata,
  staged: Record<string, MetadataValue>,
): PendingChange[] {
  const changes: PendingChange[] = [];
  for (const [tag, newValue] of Object.entries(staged)) {
    const oldValue = original[tag] ?? null;
    if (valuesEqual(oldValue, newValue)) continue;
    const [group, ...rest] = tag.split(":");
    changes.push({
      tag,
      group: rest.length ? group : "Other",
      label: rest.length ? rest.join(":") : tag,
      oldValue,
      newValue,
    });
  }
  return changes.sort((a, b) => a.tag.localeCompare(b.tag));
}

/** Normalize keywords from either array or comma-separated string into unique trimmed list. */
export function normalizeKeywords(raw: MetadataValue | undefined): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(
        raw
          .map((item) => String(item).trim())
          .filter(Boolean),
      ),
    );
  }
  return Array.from(
    new Set(
      String(raw)
        .split(/[;,]/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  );
}

/** Validate latitude (-90..90) and longitude (-180..180). */
export function validateGpsCoordinate(value: string, kind: "lat" | "lng"): string | null {
  if (!value.trim()) return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return "Must be a valid decimal number";
  const limit = kind === "lat" ? 90 : 180;
  if (n < -limit || n > limit) return `Must be between -${limit} and ${limit}`;
  return null;
}

/** Safely stringify any metadata value for display in tables and diffs. */
export function formatMetaValue(val: MetadataValue | undefined): string {
  if (val === undefined || val === null || val === "") return "—";
  if (typeof val === "boolean") return val ? "True" : "False";
  if (Array.isArray(val)) {
    if (val.length === 0) return "[]";
    if (val.every((v) => typeof v === "string" || typeof v === "number")) {
      return val.join(", ");
    }
    return `[${val.length} items]`;
  }
  if (typeof val === "object") {
    return JSON.stringify(val);
  }
  return String(val);
}

/** Extract concise camera summary bits for the bottom canvas EXIF strip. */
export function extractQuickExif(meta: RawMetadata): {
  aperture?: string;
  shutter?: string;
  iso?: string;
  focalLength?: string;
  camera?: string;
  dimensions?: string;
} {
  const f = meta["Composite:Aperture"] ?? meta["ExifIFD:FNumber"];
  const shutter = meta["ExifIFD:ExposureTime"] ?? meta["Composite:ShutterSpeed"];
  const iso = meta["ExifIFD:ISO"];
  const focal = meta["ExifIFD:FocalLength"];
  const make = meta["IFD0:Make"];
  const model = meta["IFD0:Model"];
  const w = meta["File:ImageWidth"] ?? meta["EXIF:ImageWidth"] ?? meta["ExifIFD:ExifImageWidth"];
  const h = meta["File:ImageHeight"] ?? meta["EXIF:ImageHeight"] ?? meta["ExifIFD:ExifImageHeight"];

  let camera: string | undefined;
  if (model) {
    const modelStr = String(model);
    camera = make && !modelStr.toLowerCase().startsWith(String(make).toLowerCase())
      ? `${make} ${modelStr}`
      : modelStr;
  }

  return {
    aperture: f !== undefined && f !== null ? `ƒ/${f}` : undefined,
    shutter: shutter !== undefined && shutter !== null ? `${shutter}s` : undefined,
    iso: iso !== undefined && iso !== null ? `ISO ${iso}` : undefined,
    focalLength: focal !== undefined && focal !== null ? String(focal) : undefined,
    camera,
    dimensions: w && h ? `${w} × ${h}` : undefined,
  };
}
