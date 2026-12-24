import type {
  AiAndCredentialsSummary,
  AiBadgeSeverity,
  AiFinding,
  ContentCredentialAction,
  MetadataValue,
  RawMetadata,
} from "./types";

const DIGITAL_SOURCE_LABELS: Array<{ match: string; label: string; isGenerative: boolean; isCamera?: boolean }> = [
  {
    match: "compositewithtrainedalgorithmicmedia",
    label: "Composite with Generative AI",
    isGenerative: true,
  },
  {
    match: "trainedalgorithmicmedia",
    label: "Created Using Generative AI",
    isGenerative: true,
  },
  {
    match: "compositesynthetic",
    label: "Composite Containing Synthetic Media",
    isGenerative: true,
  },
  {
    match: "algorithmicmedia",
    label: "Created Purely by Algorithm",
    isGenerative: true,
  },
  {
    match: "digitalart",
    label: "Digital Art",
    isGenerative: false,
  },
  {
    match: "digitalcapture",
    label: "Original Digital Camera Capture",
    isGenerative: false,
    isCamera: true,
  },
  {
    match: "compositecapture",
    label: "Composite of Real Captures",
    isGenerative: false,
  },
  {
    match: "minorhumanedits",
    label: "Original Media with Minor Edits",
    isGenerative: false,
  },
];

const HISTORY_AI_KEYWORDS: Array<{ regex: RegExp; label: string; category: "generative" | "assisted" }> = [
  { regex: /generative\s*fill/i, label: "Generative Fill", category: "generative" },
  { regex: /generative\s*expand/i, label: "Generative Expand", category: "generative" },
  { regex: /generative\s*remove/i, label: "Generative Remove", category: "generative" },
  { regex: /firefly/i, label: "Adobe Firefly", category: "generative" },
  { regex: /content[- ]?aware\s*fill/i, label: "Content-Aware Fill", category: "assisted" },
  { regex: /neural\s*filter/i, label: "Neural Filter", category: "assisted" },
  { regex: /ai\s*denoise|denoise/i, label: "AI Denoise", category: "assisted" },
  { regex: /super\s*resolution/i, label: "Super Resolution", category: "assisted" },
  { regex: /enhance\s*details/i, label: "Enhance Details", category: "assisted" },
];

const MASK_SUBTYPE_LABELS: Record<number, string> = {
  1: "Subject Mask (AI)",
  2: "Sky Mask (AI)",
  3: "Background Mask (AI)",
  4: "Objects Mask (AI)",
  5: "People Mask (AI)",
  6: "Landscape Mask (AI)",
};

function toBool(val: MetadataValue | undefined): boolean {
  if (typeof val === "boolean") return val;
  if (typeof val === "number") return val !== 0;
  if (typeof val === "string") {
    const l = val.trim().toLowerCase();
    return l === "true" || l === "1" || l === "yes";
  }
  return false;
}

function humanizeDigitalSourceType(raw: string): { label: string; isGenerative: boolean; isCamera: boolean } {
  const normalized = raw.toLowerCase();
  for (const entry of DIGITAL_SOURCE_LABELS) {
    if (normalized.includes(entry.match)) {
      return { label: entry.label, isGenerative: entry.isGenerative, isCamera: Boolean(entry.isCamera) };
    }
  }
  const slug = raw.split("/").pop() ?? raw;
  return { label: slug, isGenerative: false, isCamera: false };
}

function stringifyVal(val: MetadataValue | undefined): string {
  if (val === undefined || val === null) return "";
  if (typeof val === "string") return val;
  return JSON.stringify(val);
}

export function parseAiAndCredentials(meta: RawMetadata): AiAndCredentialsSummary {
  const findings: AiFinding[] = [];
  const rawCredentialTags: Array<{ tag: string; value: MetadataValue }> = [];
  const c2paActions: ContentCredentialAction[] = [];

  let digitalSourceTypeRaw: string | null = null;
  let digitalSourceTypeLabel: string | null = null;
  let hasGenerativeFlag = false;
  let hasCameraOnlyFlag = false;
  let claimGenerator: string | null = null;
  let provenanceUrl: string | null = null;

  // 1. IPTC Digital Source Type
  const dstCandidates = [
    meta["XMP-iptcExt:DigitalSourceType"],
    meta["XMP-iptcCore:DigitalSourceType"],
    meta["IPTC:DigitalSourceType"],
    meta["JUMBF:ActionsDigitalSourceType"],
    meta["C2PA:DigitalSourceType"],
  ];
  for (const c of dstCandidates) {
    if (typeof c === "string" && c.trim()) {
      digitalSourceTypeRaw = c.trim();
      const parsed = humanizeDigitalSourceType(digitalSourceTypeRaw);
      digitalSourceTypeLabel = parsed.label;
      if (parsed.isGenerative) {
        hasGenerativeFlag = true;
        findings.push({
          id: "iptc-dst",
          source: "IPTC",
          category: "generative",
          label: parsed.label,
          detail: digitalSourceTypeRaw,
        });
      } else if (parsed.isCamera) {
        hasCameraOnlyFlag = true;
      }
      break;
    }
  }

  // 2. Lightroom / Camera Raw AI features (XMP-crs:)
  if (toBool(meta["XMP-crs:Denoise"]) || toBool(meta["XMP-crs:EnhanceDetails"])) {
    findings.push({
      id: "lr-denoise",
      source: "Lightroom",
      category: "assisted",
      label: "AI Denoise / Enhance",
      detail: "Embedded Camera Raw Enhance/Denoise flag detected.",
    });
  }

  if (meta["XMP-crs:LensBlurActive"] !== undefined && toBool(meta["XMP-crs:LensBlurActive"])) {
    findings.push({
      id: "lr-lens-blur",
      source: "Lightroom",
      category: "assisted",
      label: "AI Lens Blur",
      detail: "Camera Raw AI depth-map Lens Blur is enabled.",
    });
  }

  if (meta["XMP-crs:SuperResolution"] !== undefined && toBool(meta["XMP-crs:SuperResolution"])) {
    findings.push({
      id: "lr-super-res",
      source: "Lightroom",
      category: "assisted",
      label: "Super Resolution",
      detail: "Camera Raw AI Super Resolution flag detected.",
    });
  }

  // Inspect Lightroom / Camera Raw non-destructive AI FilterList (e.g. XMP:FilterList in ACR 15+/LR 9+)
  const filterListRaw = meta["XMP:FilterList"] ?? meta["XMP-crs:FilterList"];
  if (
    filterListRaw &&
    typeof filterListRaw === "object" &&
    !Array.isArray(filterListRaw) &&
    Array.isArray((filterListRaw as Record<string, MetadataValue>).Filters)
  ) {
    const filters = (filterListRaw as Record<string, MetadataValue>).Filters as MetadataValue[];
    for (let i = 0; i < filters.length; i++) {
      const f = filters[i];
      if (!f || typeof f !== "object" || Array.isArray(f)) continue;
      const obj = f as Record<string, MetadataValue>;
      const rawName = typeof obj.Name === "string" ? obj.Name : "";
      const rawTitle = typeof obj.Title === "string" ? obj.Title : "";
      // Adobe stores localized titles like "$$$/CRaw/Filter/Title/Denoise=Denoise"
      const cleanTitle = rawTitle.includes("=") ? rawTitle.split("=").pop()!.trim() : rawTitle.trim();
      const label = cleanTitle || rawName || `AI Filter ${i + 1}`;
      const combined = `${rawName} ${cleanTitle}`.toLowerCase();
      const isGenerative = /generative|firefly|remove|inpaint/.test(combined);
      if (isGenerative) hasGenerativeFlag = true;
      findings.push({
        id: `lr-filter-${i}-${label.toLowerCase().replace(/\s+/g, "-")}`,
        source: "Lightroom",
        category: isGenerative ? "generative" : "assisted",
        label: rawName && cleanTitle && rawName !== cleanTitle ? `AI ${cleanTitle} (${rawName})` : label,
        detail: `Non-destructive Camera Raw filter (${rawTitle || rawName})`,
      });
    }
  } else if (typeof meta["XMP-crs:FilterListFiltersTitle"] === "string") {
    const rawTitle = meta["XMP-crs:FilterListFiltersTitle"] as string;
    const cleanTitle = rawTitle.includes("=") ? rawTitle.split("=").pop()!.trim() : rawTitle.trim();
    findings.push({
      id: `lr-filter-flat-${cleanTitle.toLowerCase().replace(/\s+/g, "-")}`,
      source: "Lightroom",
      category: /generative|firefly|remove/i.test(cleanTitle) ? "generative" : "assisted",
      label: `AI ${cleanTitle}`,
      detail: `Non-destructive Camera Raw filter (${rawTitle})`,
    });
  }

  // Inspect RetouchAreas for Generative Remove indicators
  const retouch = meta["XMP-crs:RetouchAreas"];
  if (Array.isArray(retouch) && retouch.length > 0) {
    const genRemoveCount = retouch.filter((item) => {
      const s = stringifyVal(item);
      return /generative|firefly|inpaint|remove/i.test(s);
    }).length;
    if (genRemoveCount > 0) {
      hasGenerativeFlag = true;
      findings.push({
        id: "lr-gen-remove",
        source: "Lightroom",
        category: "generative",
        label: `Generative Remove (${genRemoveCount})`,
        detail: `${genRemoveCount} retouch area(s) reference generative removal.`,
      });
    }
  }

  // Inspect MaskGroupBasedCorrections for AI masks
  const masks = meta["XMP-crs:MaskGroupBasedCorrections"];
  if (Array.isArray(masks)) {
    let aiMaskCount = 0;
    const names: string[] = [];
    for (const m of masks) {
      if (typeof m !== "object" || m === null || Array.isArray(m)) continue;
      const corrName = typeof m.CorrectionName === "string" ? m.CorrectionName : "";
      const subMasks = Array.isArray(m.CorrectionMasks) ? m.CorrectionMasks : [];
      const isAi = subMasks.some((sm) => {
        if (typeof sm !== "object" || sm === null || Array.isArray(sm)) return false;
        const subType = typeof sm.MaskSubType === "number" ? sm.MaskSubType : -1;
        const what = typeof sm.What === "string" ? sm.What : "";
        return subType in MASK_SUBTYPE_LABELS || /subject|sky|background|people|objects|landscape/i.test(what);
      });
      if (isAi || /subject|sky|background|people|person|landscape/i.test(corrName)) {
        aiMaskCount += 1;
        if (corrName) names.push(corrName);
      }
    }
    if (aiMaskCount > 0) {
      findings.push({
        id: "lr-ai-masks",
        source: "Lightroom",
        category: "mask",
        label: `${aiMaskCount} AI Mask${aiMaskCount === 1 ? "" : "s"}`,
        detail: names.length > 0 ? names.join(", ") : "AI-assisted selection masks detected.",
      });
    }
  }

  // 3. Edit History (Photoshop / Lightroom Generative actions)
  const history = meta["XMP-xmpMM:History"];
  if (Array.isArray(history)) {
    const seen = new Set<string>();
    for (const entry of history) {
      if (typeof entry !== "object" || entry === null || Array.isArray(entry)) continue;
      const blob = [entry.Action, entry.Parameters, entry.SoftwareAgent, entry.Changed]
        .filter((v) => typeof v === "string")
        .join(" ");
      for (const kw of HISTORY_AI_KEYWORDS) {
        if (kw.regex.test(blob) && !seen.has(kw.label)) {
          seen.add(kw.label);
          if (kw.category === "generative") hasGenerativeFlag = true;
          findings.push({
            id: `history-${kw.label.toLowerCase().replace(/\s+/g, "-")}`,
            source: /photoshop/i.test(blob) ? "Photoshop" : "History",
            category: kw.category,
            label: kw.label,
            detail: blob.slice(0, 140),
          });
        }
      }
    }
  }

  // 4. C2PA / JUMBF / dcterms:Provenance Content Credentials
  for (const [tag, value] of Object.entries(meta)) {
    const isProvenanceRef =
      /provenance$/i.test(tag) &&
      typeof value === "string" &&
      /c2pa|cai-manifests|contentauth|manifest/i.test(value);

    if (isProvenanceRef && typeof value === "string") {
      provenanceUrl = value.trim();
      rawCredentialTags.push({ tag, value });
      findings.push({
        id: "c2pa-provenance-url",
        source: "C2PA",
        category: "credentials",
        label: "Adobe Content Credentials (Cloud Manifest)",
        detail: provenanceUrl,
      });
      continue;
    }

    const isCredentialTag =
      tag.startsWith("JUMBF:") ||
      tag.startsWith("C2PA:") ||
      tag.startsWith("XMP-c2pa:") ||
      /claim_generator|contentcredential|manifest/i.test(tag);

    if (!isCredentialTag) continue;
    rawCredentialTags.push({ tag, value });

    if (!claimGenerator && /claim_?generator/i.test(tag) && typeof value === "string") {
      claimGenerator = value;
    }

    if (/actions$/i.test(tag) && Array.isArray(value)) {
      for (const item of value) {
        if (typeof item !== "object" || item === null || Array.isArray(item)) continue;
        const action = typeof item.Action === "string" ? item.Action : typeof item.action === "string" ? item.action : "unknown";
        const dst =
          typeof item.DigitalSourceType === "string"
            ? item.DigitalSourceType
            : typeof item.digitalSourceType === "string"
              ? item.digitalSourceType
              : undefined;
        const agent =
          typeof item.SoftwareAgent === "string"
            ? item.SoftwareAgent
            : typeof item.softwareAgent === "string"
              ? item.softwareAgent
              : undefined;
        const description = typeof item.Description === "string" ? item.Description : undefined;

        c2paActions.push({ action, digitalSourceType: dst, softwareAgent: agent, description });

        if (dst && /trainedalgorithmicmedia|compositesynthetic/i.test(dst)) {
          hasGenerativeFlag = true;
          if (!digitalSourceTypeRaw) {
            digitalSourceTypeRaw = dst;
            digitalSourceTypeLabel = humanizeDigitalSourceType(dst).label;
          }
        }
      }
    }
  }

  rawCredentialTags.sort((a, b) => a.tag.localeCompare(b.tag));
  const hasContentCredentials = rawCredentialTags.length > 0;

  // Determine overall severity & headline
  let severity: AiBadgeSeverity = "none";
  let headline = "No AI or Content Credentials Metadata Found";

  if (hasGenerativeFlag) {
    severity = "generative";
    headline = "Generative AI Metadata Detected";
  } else if (findings.length > 0) {
    severity = "assisted";
    headline = "AI-Assisted Edits Detected";
  } else if (hasContentCredentials) {
    severity = "credentials";
    headline = "Content Credentials (C2PA) Present";
  } else if (hasCameraOnlyFlag) {
    severity = "camera";
    headline = "Declared as Original Camera Capture";
  }

  return {
    severity,
    headline,
    digitalSourceTypeRaw,
    digitalSourceTypeLabel,
    findings,
    hasContentCredentials,
    claimGenerator,
    provenanceUrl,
    c2paActions,
    rawCredentialTags,
  };
}
