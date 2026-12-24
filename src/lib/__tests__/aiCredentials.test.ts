import { describe, expect, it } from "vitest";
import { parseAiAndCredentials } from "../aiCredentials";
import type { RawMetadata } from "../types";

describe("parseAiAndCredentials", () => {
  it("detects Photoshop Generative Fill, IPTC DigitalSourceType, and C2PA JUMBF metadata", () => {
    const meta: RawMetadata = {
      "XMP-iptcExt:DigitalSourceType":
        "http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia",
      "XMP-xmpMM:History": [
        {
          Action: "edited",
          Parameters: "Generative Fill applied",
          SoftwareAgent: "Adobe Photoshop 26.0",
        },
      ],
      "JUMBF:Claim_Generator": "Adobe Photoshop 26.0",
      "JUMBF:Actions": [
        {
          Action: "c2pa.edited",
          DigitalSourceType: "http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia",
          SoftwareAgent: "Adobe Photoshop",
        },
      ],
    };

    const summary = parseAiAndCredentials(meta);
    expect(summary.severity).toBe("generative");
    expect(summary.digitalSourceTypeLabel).toBe("Composite with Generative AI");
    expect(summary.hasContentCredentials).toBe(true);
    expect(summary.claimGenerator).toBe("Adobe Photoshop 26.0");
    expect(summary.c2paActions).toHaveLength(1);
    expect(summary.findings.some((f) => f.label === "Generative Fill")).toBe(true);
  });

  it("detects Lightroom AI Denoise, Lens Blur, and AI masks", () => {
    const meta: RawMetadata = {
      "XMP-crs:Denoise": true,
      "XMP-crs:LensBlurActive": true,
      "XMP-crs:MaskGroupBasedCorrections": [
        {
          CorrectionName: "Sky",
          CorrectionMasks: [{ What: "Mask/Image", MaskSubType: 2 }],
        },
      ],
    };

    const summary = parseAiAndCredentials(meta);
    expect(summary.severity).toBe("assisted");
    expect(summary.findings.some((f) => f.label === "AI Denoise / Enhance")).toBe(true);
    expect(summary.findings.some((f) => f.label === "AI Lens Blur")).toBe(true);
    expect(summary.findings.some((f) => f.label === "1 AI Mask")).toBe(true);
  });

  it("reports original camera capture without false positives", () => {
    const summary = parseAiAndCredentials({
      "XMP-iptcExt:DigitalSourceType": "http://cv.iptc.org/newscodes/digitalsourcetype/digitalCapture",
    });
    expect(summary.severity).toBe("camera");
    expect(summary.findings).toHaveLength(0);
    expect(summary.hasContentCredentials).toBe(false);
  });

  it("handles photos without AI or C2PA tags cleanly", () => {
    const summary = parseAiAndCredentials({ "IFD0:Make": "Nikon" });
    expect(summary.severity).toBe("none");
    expect(summary.findings).toHaveLength(0);
    expect(summary.rawCredentialTags).toHaveLength(0);
  });

  it("detects Lightroom FilterList AI Denoise and Adobe cloud C2PA Provenance URL", () => {
    const summary = parseAiAndCredentials({
      "XMP:FilterList": {
        Filters: [
          {
            Name: "Enhance",
            Title: "$$$/CRaw/Filter/Title/Denoise=Denoise",
          },
        ],
      },
      "XMP-dcterms:Provenance":
        "https://cai-manifests.adobe.com/manifests/urn-c2pa-7f105f3d-c651-4a36-9720-f0fad94378cc-adobe",
    });

    expect(summary.severity).toBe("assisted");
    expect(summary.hasContentCredentials).toBe(true);
    expect(summary.provenanceUrl).toContain("cai-manifests.adobe.com/manifests/urn-c2pa-");
    expect(summary.findings.some((f) => f.label === "AI Denoise (Enhance)")).toBe(true);
    expect(summary.findings.some((f) => f.source === "C2PA")).toBe(true);
  });
});
