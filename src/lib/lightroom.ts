import { LIGHTROOM_FIELDS, PANEL_TITLES } from "./lightroomDefaults";
import type {
  ColorGradingWheel,
  CropInfo,
  HistoryEntry,
  LightroomFieldDef,
  LightroomFieldState,
  LightroomMaskSummary,
  LightroomPanelId,
  LightroomPanelState,
  LightroomSummary,
  MetadataValue,
  RawMetadata,
  ToneCurvePoints,
} from "./types";

function getTagValue(meta: RawMetadata, tag: string): MetadataValue | undefined {
  if (tag in meta) return meta[tag];
  if (tag === "XMP-crs:Temperature" && "XMP-crs:ColorTemperature" in meta) {
    return meta["XMP-crs:ColorTemperature"];
  }
  // Fallback: match by short key if group name differs slightly
  const short = tag.split(":")[1];
  if (short && short in meta) return meta[short];
  return undefined;
}

function toNumber(val: MetadataValue | undefined, fallback = 0): number {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string") {
    const n = Number(val.replace(/^\+/, ""));
    if (Number.isFinite(n)) return n;
  }
  return fallback;
}

function toBoolean(val: MetadataValue | undefined): boolean {
  if (typeof val === "boolean") return val;
  if (typeof val === "number") return val !== 0;
  if (typeof val === "string") {
    const lower = val.trim().toLowerCase();
    return lower === "true" || lower === "1" || lower === "yes";
  }
  return false;
}

export function formatLightroomValue(def: LightroomFieldDef, val: MetadataValue): string {
  if (val === null || val === undefined || val === "") return "—";
  if (def.control === "boolean") {
    return toBoolean(val) ? "On" : "Off";
  }
  if (def.control === "slider" || def.control === "number") {
    const n = toNumber(val, 0);
    const fixed = def.decimals !== undefined ? n.toFixed(def.decimals) : String(Math.round(n * 100) / 100);
    const prefix = def.signed && n > 0 ? "+" : "";
    const unit = def.unit ? ` ${def.unit}` : "";
    return `${prefix}${fixed}${unit}`;
  }
  return String(val);
}

function isFieldModified(def: LightroomFieldDef, raw: MetadataValue | undefined): boolean {
  if (raw === undefined || raw === null || raw === "") return false;
  if (def.control === "boolean") {
    return toBoolean(raw) !== Boolean(def.defaultValue);
  }
  if (def.control === "slider" || def.control === "number") {
    const n = toNumber(raw, Number(def.defaultValue));
    return Math.abs(n - Number(def.defaultValue)) > 0.001;
  }
  return String(raw).trim() !== String(def.defaultValue).trim();
}

function parseCurve(meta: RawMetadata, channel: ToneCurvePoints["channel"], tag: string): ToneCurvePoints {
  const raw = getTagValue(meta, tag);
  const points: Array<[number, number]> = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === "string") {
        const parts = item.split(",").map((p) => Number(p.trim()));
        if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
          points.push([parts[0], parts[1]]);
        }
      }
    }
  }
  if (points.length < 2) {
    return {
      channel,
      points: [
        [0, 0],
        [255, 255],
      ],
      isDefault: true,
    };
  }
  const isDefault =
    points.length === 2 &&
    points[0][0] === 0 &&
    points[0][1] === 0 &&
    points[1][0] === 255 &&
    points[1][1] === 255;

  return { channel, points, isDefault };
}

function parseColorGrading(meta: RawMetadata): ColorGradingWheel[] {
  const specs: Array<{ zone: ColorGradingWheel["zone"]; h: string; s: string; l: string }> = [
    {
      zone: "Shadows",
      h: "XMP-crs:SplitToningShadowHue",
      s: "XMP-crs:SplitToningShadowSaturation",
      l: "XMP-crs:ColorGradeShadowLum",
    },
    {
      zone: "Midtones",
      h: "XMP-crs:ColorGradeMidtoneHue",
      s: "XMP-crs:ColorGradeMidtoneSat",
      l: "XMP-crs:ColorGradeMidtoneLum",
    },
    {
      zone: "Highlights",
      h: "XMP-crs:SplitToningHighlightHue",
      s: "XMP-crs:SplitToningHighlightSaturation",
      l: "XMP-crs:ColorGradeHighlightLum",
    },
    {
      zone: "Global",
      h: "XMP-crs:ColorGradeGlobalHue",
      s: "XMP-crs:ColorGradeGlobalSat",
      l: "XMP-crs:ColorGradeGlobalLum",
    },
  ];

  return specs.map(({ zone, h, s, l }) => {
    const hue = toNumber(getTagValue(meta, h), 0);
    const saturation = toNumber(getTagValue(meta, s), 0);
    const luminance = toNumber(getTagValue(meta, l), 0);
    const isModified = Math.abs(saturation) > 0.01 || Math.abs(luminance) > 0.01;
    return { zone, hue, saturation, luminance, isModified };
  });
}

function parseMasks(meta: RawMetadata): LightroomMaskSummary[] {
  const raw = getTagValue(meta, "XMP-crs:MaskGroupBasedCorrections");
  if (!Array.isArray(raw)) return [];

  return raw
    .filter((entry): entry is Record<string, MetadataValue> => typeof entry === "object" && entry !== null && !Array.isArray(entry))
    .map((entry, idx) => {
      const name = typeof entry.CorrectionName === "string" ? entry.CorrectionName : `Mask ${idx + 1}`;
      const active = entry.CorrectionActive === undefined ? true : toBoolean(entry.CorrectionActive);

      let type = "Mask";
      const masks = entry.CorrectionMasks;
      if (Array.isArray(masks) && masks.length > 0 && typeof masks[0] === "object" && masks[0] !== null && !Array.isArray(masks[0])) {
        const firstMask = masks[0] as Record<string, MetadataValue>;
        if (typeof firstMask.What === "string") {
          type = firstMask.What.replace(/^Mask\//, "");
        } else if (typeof firstMask.MaskSubType === "number") {
          type = "AI / Subject";
        }
      }

      const adjustments: Array<{ label: string; value: string }> = [];
      const localMap: Array<[string, string, number]> = [
        ["LocalExposure2012", "Exposure", 2],
        ["LocalContrast2012", "Contrast", 0],
        ["LocalHighlights2012", "Highlights", 0],
        ["LocalShadows2012", "Shadows", 0],
        ["LocalWhites2012", "Whites", 0],
        ["LocalBlacks2012", "Blacks", 0],
        ["LocalTexture", "Texture", 0],
        ["LocalClarity2012", "Clarity", 0],
        ["LocalDehaze", "Dehaze", 0],
        ["LocalSaturation", "Saturation", 0],
        ["LocalTemperature", "Temp", 0],
        ["LocalTint", "Tint", 0],
      ];

      for (const [key, label, decimals] of localMap) {
        const v = entry[key];
        if (v !== undefined) {
          const n = toNumber(v, 0);
          if (Math.abs(n) > 0.001) {
            const sign = n > 0 ? "+" : "";
            adjustments.push({ label, value: `${sign}${n.toFixed(decimals)}` });
          }
        }
      }

      return { name, type, active, adjustments };
    });
}

function parseHistory(meta: RawMetadata): HistoryEntry[] {
  const raw = getTagValue(meta, "XMP-xmpMM:History");
  if (!Array.isArray(raw)) return [];

  return raw
    .filter((entry): entry is Record<string, MetadataValue> => typeof entry === "object" && entry !== null && !Array.isArray(entry))
    .map((entry) => ({
      action: typeof entry.Action === "string" ? entry.Action : "edited",
      when: typeof entry.When === "string" ? entry.When : undefined,
      software: typeof entry.SoftwareAgent === "string" ? entry.SoftwareAgent : undefined,
      parameters: typeof entry.Parameters === "string" ? entry.Parameters : undefined,
    }));
}

function parseCrop(meta: RawMetadata): CropInfo {
  const top = toNumber(getTagValue(meta, "XMP-crs:CropTop"), 0);
  const left = toNumber(getTagValue(meta, "XMP-crs:CropLeft"), 0);
  const bottom = toNumber(getTagValue(meta, "XMP-crs:CropBottom"), 1);
  const right = toNumber(getTagValue(meta, "XMP-crs:CropRight"), 1);
  const angle = toNumber(getTagValue(meta, "XMP-crs:CropAngle"), 0);
  const explicitHasCrop = toBoolean(getTagValue(meta, "XMP-crs:HasCrop"));
  const hasCrop =
    explicitHasCrop ||
    Math.abs(top) > 0.001 ||
    Math.abs(left) > 0.001 ||
    Math.abs(1 - bottom) > 0.001 ||
    Math.abs(1 - right) > 0.001 ||
    Math.abs(angle) > 0.01;

  return { hasCrop, top, left, bottom, right, angle };
}

export function parseLightroomEdits(meta: RawMetadata): LightroomSummary {
  const hasLightroomData = Object.keys(meta).some((k) => k.startsWith("XMP-crs:"));

  const panelOrder: LightroomPanelId[] = [
    "profile",
    "basic",
    "toneCurve",
    "hsl",
    "bwMix",
    "colorGrading",
    "detail",
    "optics",
    "transform",
    "effects",
    "calibration",
    "crop",
  ];

  const fieldsByPanel = new Map<LightroomPanelId, LightroomFieldState[]>();
  for (const id of panelOrder) fieldsByPanel.set(id, []);

  for (const def of LIGHTROOM_FIELDS) {
    const raw = getTagValue(meta, def.tag);
    const isPresent = raw !== undefined && raw !== null && raw !== "";
    const value = isPresent ? raw : def.defaultValue;
    const isModified = isFieldModified(def, raw);
    fieldsByPanel.get(def.panel)!.push({
      def,
      value,
      isModified,
      isPresent,
      formatted: formatLightroomValue(def, value),
    });
  }

  const panels: LightroomPanelState[] = panelOrder.map((id) => {
    const fields = fieldsByPanel.get(id)!;
    return {
      id,
      title: PANEL_TITLES[id],
      fields,
      modifiedCount: fields.filter((f) => f.isModified).length,
    };
  });

  const curves: ToneCurvePoints[] = [
    parseCurve(meta, "RGB", "XMP-crs:ToneCurvePV2012"),
    parseCurve(meta, "Red", "XMP-crs:ToneCurvePV2012Red"),
    parseCurve(meta, "Green", "XMP-crs:ToneCurvePV2012Green"),
    parseCurve(meta, "Blue", "XMP-crs:ToneCurvePV2012Blue"),
  ];

  const colorGrading = parseColorGrading(meta);
  const masks = parseMasks(meta);
  const retouchRaw = getTagValue(meta, "XMP-crs:RetouchAreas");
  const retouchCount = Array.isArray(retouchRaw) ? retouchRaw.length : 0;
  const crop = parseCrop(meta);
  const history = parseHistory(meta);

  const lookObj = getTagValue(meta, "XMP-crs:Look");
  let lookName: string | null = null;
  if (lookObj && typeof lookObj === "object" && !Array.isArray(lookObj) && typeof lookObj.Name === "string") {
    lookName = lookObj.Name;
  }

  const panelModSum = panels.reduce((sum, p) => sum + p.modifiedCount, 0);
  const curveModSum = curves.filter((c) => !c.isDefault).length;
  const gradeModSum = colorGrading.filter((g) => g.isModified).length;

  const processVersionRaw = getTagValue(meta, "XMP-crs:ProcessVersion");
  const cameraProfileRaw = getTagValue(meta, "XMP-crs:CameraProfile");

  return {
    hasLightroomData,
    processVersion: processVersionRaw ? String(processVersionRaw) : null,
    cameraProfile: cameraProfileRaw ? String(cameraProfileRaw) : null,
    lookName,
    isBlackAndWhite: toBoolean(getTagValue(meta, "XMP-crs:ConvertToGrayscale")),
    totalModified: panelModSum + curveModSum + gradeModSum + masks.length + retouchCount,
    panels,
    curves,
    colorGrading,
    colorGradingBlending: toNumber(getTagValue(meta, "XMP-crs:ColorGradeBlending"), 50),
    colorGradingBalance: toNumber(getTagValue(meta, "XMP-crs:SplitToningBalance"), 0),
    masks,
    retouchCount,
    crop,
    history,
  };
}

/** Build tag edits to copy all XMP-crs values from one photo to another. */
export function extractCopyableCrsSettings(meta: RawMetadata): Record<string, MetadataValue> {
  const out: Record<string, MetadataValue> = {};
  for (const def of LIGHTROOM_FIELDS) {
    const raw = getTagValue(meta, def.tag);
    if (raw !== undefined) {
      out[def.tag] = raw;
    }
  }
  return out;
}

/** Build tag edits to reset a single panel or all Lightroom fields back to defaults. */
export function buildResetEdits(panelId?: LightroomPanelId): Record<string, MetadataValue> {
  const edits: Record<string, MetadataValue> = {};
  for (const def of LIGHTROOM_FIELDS) {
    if (!panelId || def.panel === panelId) {
      edits[def.tag] = def.defaultValue;
    }
  }
  return edits;
}

/** Format a human-readable text summary of applied Lightroom edits for clipboard export. */
export function formatLightroomSummaryText(fileName: string, summary: LightroomSummary): string {
  if (!summary.hasLightroomData) {
    return `${fileName}: No embedded Lightroom / Camera Raw (crs:) metadata found.`;
  }

  const lines: string[] = [`Lightroom Edits — ${fileName}`];
  const headerBits: string[] = [];
  if (summary.processVersion) headerBits.push(`Process v${summary.processVersion}`);
  if (summary.lookName || summary.cameraProfile) {
    headerBits.push(`Profile: ${summary.lookName ?? summary.cameraProfile}`);
  }
  if (summary.isBlackAndWhite) headerBits.push("B&W");
  if (headerBits.length) lines.push(headerBits.join(" · "));
  lines.push("");

  for (const panel of summary.panels) {
    const modified = panel.fields.filter((f) => f.isModified);
    if (modified.length === 0) continue;
    lines.push(`[${panel.title}]`);
    for (const f of modified) {
      lines.push(`  ${f.def.label}: ${f.formatted}`);
    }
  }

  const activeGrading = summary.colorGrading.filter((g) => g.isModified);
  if (activeGrading.length > 0) {
    lines.push("[Color Grading]");
    for (const g of activeGrading) {
      lines.push(`  ${g.zone}: Hue ${g.hue}°, Sat ${g.saturation}, Lum ${g.luminance}`);
    }
  }

  if (summary.masks.length > 0) {
    lines.push(`[Masks (${summary.masks.length})]`);
    for (const m of summary.masks) {
      const adj = m.adjustments.map((a) => `${a.label} ${a.value}`).join(", ");
      lines.push(`  - ${m.name} (${m.type})${adj ? `: ${adj}` : ""}`);
    }
  }

  if (summary.retouchCount > 0) {
    lines.push(`Healing / Retouch Spots: ${summary.retouchCount}`);
  }

  return lines.join("\n");
}
