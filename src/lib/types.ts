export type MetadataValue = string | number | boolean | null | MetadataValue[] | { [key: string]: MetadataValue };

export type RawMetadata = Record<string, MetadataValue>;

export interface ExifToolStatus {
  available: boolean;
  path: string | null;
  version: string | null;
  error: string | null;
}

export interface SaveOptions {
  overwriteOriginal: boolean;
  createBackup: boolean;
  outputPath: string | null;
}

export interface StripOptions {
  stripGps: boolean;
  stripSerials: boolean;
  stripPersonal: boolean;
  stripLightroom: boolean;
  stripHistory: boolean;
  stripThumbnails: boolean;
  stripTechnical: boolean;
  keepOrientation: boolean;
  keepIcc: boolean;
}

export interface PendingChange {
  tag: string;
  group: string;
  label: string;
  oldValue: MetadataValue;
  newValue: MetadataValue;
}

export interface PhotoItem {
  id: string;
  path: string;
  name: string;
  previewUrl: string | null;
  originalMetadata: RawMetadata;
  stagedEdits: Record<string, MetadataValue>;
  undoStack: Array<Record<string, MetadataValue>>;
  redoStack: Array<Record<string, MetadataValue>>;
  error?: string;
}

export type LightroomPanelId =
  | "profile"
  | "basic"
  | "toneCurve"
  | "hsl"
  | "bwMix"
  | "colorGrading"
  | "detail"
  | "optics"
  | "transform"
  | "effects"
  | "calibration"
  | "crop";

export type FieldControlType = "slider" | "number" | "select" | "boolean" | "string";

export interface LightroomFieldDef {
  tag: string;
  shortKey: string;
  label: string;
  panel: LightroomPanelId;
  control: FieldControlType;
  defaultValue: string | number | boolean;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  options?: string[];
  colorDot?: string;
  signed?: boolean;
  decimals?: number;
}

export interface LightroomFieldState {
  def: LightroomFieldDef;
  value: MetadataValue;
  isModified: boolean;
  isPresent: boolean;
  formatted: string;
}

export interface LightroomPanelState {
  id: LightroomPanelId;
  title: string;
  fields: LightroomFieldState[];
  modifiedCount: number;
}

export interface ToneCurvePoints {
  channel: "RGB" | "Red" | "Green" | "Blue";
  points: Array<[number, number]>;
  isDefault: boolean;
}

export interface ColorGradingWheel {
  zone: "Shadows" | "Midtones" | "Highlights" | "Global";
  hue: number;
  saturation: number;
  luminance: number;
  isModified: boolean;
}

export interface LightroomMaskSummary {
  name: string;
  type: string;
  active: boolean;
  adjustments: Array<{ label: string; value: string }>;
}

export interface CropInfo {
  hasCrop: boolean;
  top: number;
  left: number;
  bottom: number;
  right: number;
  angle: number;
}

export interface HistoryEntry {
  action: string;
  when?: string;
  software?: string;
  parameters?: string;
}

export interface LightroomSummary {
  hasLightroomData: boolean;
  processVersion: string | null;
  cameraProfile: string | null;
  lookName: string | null;
  isBlackAndWhite: boolean;
  totalModified: number;
  panels: LightroomPanelState[];
  curves: ToneCurvePoints[];
  colorGrading: ColorGradingWheel[];
  colorGradingBlending: number;
  colorGradingBalance: number;
  masks: LightroomMaskSummary[];
  retouchCount: number;
  crop: CropInfo;
  history: HistoryEntry[];
}
