import { describe, expect, it } from "vitest";
import {
  buildResetEdits,
  extractCopyableCrsSettings,
  formatLightroomSummaryText,
  parseLightroomEdits,
} from "../lightroom";
import {
  computePendingChanges,
  normalizeKeywords,
  validateGpsCoordinate,
} from "../metadataDiff";
import type { RawMetadata } from "../types";

const EDITED_FIXTURE: RawMetadata = {
  "XMP-crs:ProcessVersion": "15.4",
  "XMP-crs:CameraProfile": "Adobe Color",
  "XMP-crs:WhiteBalance": "Custom",
  "XMP-crs:Temperature": 6200,
  "XMP-crs:Tint": 12,
  "XMP-crs:Exposure2012": "+0.65",
  "XMP-crs:Contrast2012": 18,
  "XMP-crs:Highlights2012": -42,
  "XMP-crs:Shadows2012": 35,
  "XMP-crs:Clarity2012": 0, // default, should NOT count as modified
  "XMP-crs:SaturationAdjustmentBlue": 20,
  "XMP-crs:ToneCurvePV2012": ["0, 12", "64, 58", "192, 204", "255, 245"],
  "XMP-crs:SplitToningShadowHue": 215,
  "XMP-crs:SplitToningShadowSaturation": 14,
  "XMP-crs:HasCrop": true,
  "XMP-crs:CropTop": 0.05,
  "XMP-crs:CropLeft": 0.02,
  "XMP-crs:CropBottom": 0.95,
  "XMP-crs:CropRight": 0.98,
  "XMP-crs:CropAngle": -1.2,
  "XMP-crs:MaskGroupBasedCorrections": [
    {
      CorrectionName: "Sky Glow",
      CorrectionActive: true,
      CorrectionMasks: [{ What: "Mask/Image", MaskSubType: 2 }],
      LocalExposure2012: -0.45,
      LocalDehaze: 15,
    },
  ],
  "XMP-crs:Look": { Name: "Adobe Vivid" },
  "XMP-xmpMM:History": [
    { Action: "derived", Parameters: "converted from RAW" },
    { Action: "saved", SoftwareAgent: "Adobe Photoshop Lightroom Classic 14.1", When: "2026:12:01 10:00:00" },
  ],
};

describe("parseLightroomEdits", () => {
  it("identifies only modified edits and parses curves, grading, crop, masks, and history", () => {
    const summary = parseLightroomEdits(EDITED_FIXTURE);
    expect(summary.hasLightroomData).toBe(true);
    expect(summary.processVersion).toBe("15.4");
    expect(summary.lookName).toBe("Adobe Vivid");
    expect(summary.crop.hasCrop).toBe(true);
    expect(summary.masks).toHaveLength(1);
    expect(summary.masks[0].name).toBe("Sky Glow");
    expect(summary.masks[0].adjustments).toEqual([
      { label: "Exposure", value: "-0.45" },
      { label: "Dehaze", value: "+15" },
    ]);
    expect(summary.curves[0].isDefault).toBe(false);
    expect(summary.colorGrading[0].isModified).toBe(true);
    expect(summary.history).toHaveLength(2);

    const basic = summary.panels.find((p) => p.id === "basic")!;
    const clarity = basic.fields.find((f) => f.def.shortKey === "Clarity2012")!;
    expect(clarity.isModified).toBe(false);

    const exposure = basic.fields.find((f) => f.def.shortKey === "Exposure2012")!;
    expect(exposure.isModified).toBe(true);
    expect(exposure.formatted).toBe("+0.65 EV");
  });

  it("handles photos without crs metadata gracefully", () => {
    const summary = parseLightroomEdits({ "IFD0:Make": "Sony", "IFD0:Model": "ILCE-7M4" });
    expect(summary.hasLightroomData).toBe(false);
    expect(summary.totalModified).toBe(0);
    expect(formatLightroomSummaryText("photo.jpg", summary)).toContain("No embedded Lightroom");
  });

  it("supports copying settings and resetting a single panel", () => {
    const copied = extractCopyableCrsSettings(EDITED_FIXTURE);
    expect(copied["XMP-crs:Exposure2012"]).toBe("+0.65");
    expect(copied["XMP-crs:Highlights2012"]).toBe(-42);

    const basicReset = buildResetEdits("basic");
    expect(basicReset["XMP-crs:Exposure2012"]).toBe(0);
    expect(basicReset["XMP-crs:SaturationAdjustmentBlue"]).toBeUndefined();
  });
});

describe("metadataDiff helpers", () => {
  it("computes pending diffs accurately", () => {
    const original: RawMetadata = { "XMP-dc:Title": "Old", "XMP-xmp:Rating": 3 };
    const staged = { "XMP-dc:Title": "New", "XMP-xmp:Rating": 3 };
    const diff = computePendingChanges(original, staged);
    expect(diff).toHaveLength(1);
    expect(diff[0].tag).toBe("XMP-dc:Title");
    expect(diff[0].oldValue).toBe("Old");
    expect(diff[0].newValue).toBe("New");
  });

  it("normalizes keywords and validates GPS bounds", () => {
    expect(normalizeKeywords("sunset, beach; sunset, ocean")).toEqual(["sunset", "beach", "ocean"]);
    expect(validateGpsCoordinate("37.7749", "lat")).toBeNull();
    expect(validateGpsCoordinate("102", "lat")).not.toBeNull();
    expect(validateGpsCoordinate("-122.4194", "lng")).toBeNull();
    expect(validateGpsCoordinate("-200", "lng")).not.toBeNull();
  });
});
