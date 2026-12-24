import type { MetadataValue, RawMetadata } from "../lib/types";

interface CameraTabProps {
  meta: RawMetadata;
  onUpdateField: (tag: string, value: MetadataValue) => void;
}

interface FieldSpec {
  label: string;
  tag: string;
  readonly?: boolean;
}

const GROUPS: Array<{ title: string; fields: FieldSpec[] }> = [
  {
    title: "Camera & Lens",
    fields: [
      { label: "Camera Make", tag: "IFD0:Make" },
      { label: "Camera Model", tag: "IFD0:Model" },
      { label: "Lens Make", tag: "ExifIFD:LensMake" },
      { label: "Lens Model", tag: "ExifIFD:LensModel" },
      { label: "Software", tag: "IFD0:Software" },
    ],
  },
  {
    title: "Exposure",
    fields: [
      { label: "Focal Length", tag: "ExifIFD:FocalLength" },
      { label: "Aperture (F-Number)", tag: "ExifIFD:FNumber" },
      { label: "Shutter Speed", tag: "ExifIFD:ExposureTime" },
      { label: "ISO", tag: "ExifIFD:ISO" },
      { label: "Exposure Comp.", tag: "ExifIFD:ExposureCompensation" },
      { label: "Metering Mode", tag: "ExifIFD:MeteringMode" },
      { label: "Flash", tag: "ExifIFD:Flash" },
      { label: "White Balance", tag: "ExifIFD:WhiteBalance" },
    ],
  },
  {
    title: "Image & Color",
    fields: [
      { label: "Image Width", tag: "File:ImageWidth", readonly: true },
      { label: "Image Height", tag: "File:ImageHeight", readonly: true },
      { label: "Orientation", tag: "IFD0:Orientation" },
      { label: "Color Space", tag: "ExifIFD:ColorSpace" },
      { label: "ICC Profile", tag: "ICC_Profile:ProfileDescription", readonly: true },
      { label: "MIME Type", tag: "File:MIMEType", readonly: true },
    ],
  },
  {
    title: "Serial Numbers & Identifiers",
    fields: [
      { label: "Body Serial Number", tag: "ExifIFD:SerialNumber" },
      { label: "Lens Serial Number", tag: "ExifIFD:LensSerialNumber" },
      { label: "Owner Name", tag: "ExifIFD:OwnerName" },
    ],
  },
];

export function CameraTab({ meta, onUpdateField }: CameraTabProps) {
  return (
    <div className="space-y-3 p-3">
      {GROUPS.map((group) => (
        <section
          key={group.title}
          className="rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900/50"
        >
          <h3 className="mb-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">{group.title}</h3>
          <div className="space-y-2">
            {group.fields.map((f) => {
              const val = meta[f.tag];
              return (
                <div key={f.tag} className="grid grid-cols-[120px_1fr] items-center gap-2">
                  <label className="text-[11px] text-zinc-500 dark:text-zinc-400">{f.label}</label>
                  <input
                    type="text"
                    readOnly={f.readonly}
                    value={val === undefined || val === null ? "" : String(val)}
                    onChange={(e) => {
                      if (!f.readonly) onUpdateField(f.tag, e.target.value || null);
                    }}
                    className={`rounded border px-2 py-1 font-mono text-[11px] ${
                      f.readonly
                        ? "border-transparent bg-zinc-100 text-zinc-500 dark:bg-zinc-950/60 dark:text-zinc-400"
                        : "border-zinc-300 bg-white text-zinc-900 focus:border-amber-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                    }`}
                  />
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
