import { ChevronDown, ChevronRight, ShieldAlert, ShieldCheck, ShieldQuestion, Sparkles } from "lucide-react";
import { useState } from "react";
import { formatMetaValue } from "../lib/metadataDiff";
import type { AiAndCredentialsSummary } from "../lib/types";

interface AiCredentialsTabProps {
  summary: AiAndCredentialsSummary;
}

export function AiCredentialsTab({ summary }: AiCredentialsTabProps) {
  const [showRawC2pa, setShowRawC2pa] = useState(false);

  const bannerStyles: Record<AiAndCredentialsSummary["severity"], string> = {
    generative:
      "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300",
    assisted:
      "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    credentials:
      "border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300",
    camera:
      "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    none:
      "border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-300",
  };

  const renderIcon = () => {
    switch (summary.severity) {
      case "generative":
        return <ShieldAlert className="h-4 w-4 shrink-0" />;
      case "assisted":
        return <Sparkles className="h-4 w-4 shrink-0" />;
      case "credentials":
      case "camera":
        return <ShieldCheck className="h-4 w-4 shrink-0" />;
      default:
        return <ShieldQuestion className="h-4 w-4 shrink-0 text-zinc-400" />;
    }
  };

  const categoryBadge = (category: "generative" | "assisted" | "mask" | "credentials") => {
    switch (category) {
      case "generative":
        return "bg-rose-500/15 text-rose-600 dark:text-rose-300";
      case "assisted":
        return "bg-amber-500/15 text-amber-700 dark:text-amber-300";
      case "mask":
        return "bg-violet-500/15 text-violet-700 dark:text-violet-300";
      case "credentials":
        return "bg-sky-500/15 text-sky-700 dark:text-sky-300";
    }
  };

  return (
    <div className="space-y-3 p-3">
      {/* Status Banner */}
      <div className={`rounded-lg border p-3 ${bannerStyles[summary.severity]}`}>
        <div className="flex items-center gap-2 text-xs font-semibold">
          {renderIcon()}
          <span>{summary.headline}</span>
        </div>
        <p className="mt-1.5 text-[11px] leading-relaxed opacity-80">
          {summary.severity === "none"
            ? "No Adobe Generative AI flags, IPTC DigitalSourceType, or C2PA Content Credentials were found in this file. Note: social platforms and export presets often strip these tags."
            : "Detected directly from embedded XMP, IPTC, edit history, and/or C2PA (JUMBF) metadata."}
        </p>
      </div>

      {/* Digital Source Type */}
      {summary.digitalSourceTypeRaw && (
        <section className="rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
          <div className="text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
            IPTC Digital Source Type
          </div>
          <div className="mt-1 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            {summary.digitalSourceTypeLabel}
          </div>
          <div className="mt-0.5 font-mono text-[10px] break-all text-zinc-500">
            {summary.digitalSourceTypeRaw}
          </div>
        </section>
      )}

      {/* Findings List */}
      {summary.findings.length > 0 && (
        <section className="rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
          <h3 className="mb-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
            Detected AI Features ({summary.findings.length})
          </h3>
          <div className="space-y-2">
            {summary.findings.map((f) => (
              <div
                key={f.id}
                className="rounded-md border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-950/60"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-zinc-800 dark:text-zinc-100">
                    {f.label}
                  </span>
                  <span className={`rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase ${categoryBadge(f.category)}`}>
                    {f.source}
                  </span>
                </div>
                {f.detail && (
                  <p className="mt-1 font-mono text-[10px] break-all text-zinc-500 dark:text-zinc-400">
                    {f.detail}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Content Credentials (C2PA / JUMBF) */}
      <section className="rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
            Content Credentials (C2PA)
          </h3>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
              summary.hasContentCredentials
                ? "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                : "bg-zinc-200 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
            }`}
          >
            {summary.hasContentCredentials ? `${summary.rawCredentialTags.length} tags` : "Not present"}
          </span>
        </div>

        {summary.claimGenerator && (
          <div className="mt-2 rounded bg-zinc-50 px-2 py-1.5 text-[11px] dark:bg-zinc-950/60">
            <span className="text-zinc-500">Signed by: </span>
            <span className="font-medium text-zinc-800 dark:text-zinc-200">{summary.claimGenerator}</span>
          </div>
        )}

        {summary.provenanceUrl && (
          <div className="mt-2 rounded bg-sky-500/10 px-2 py-1.5 text-[10px]">
            <div className="font-medium text-sky-700 dark:text-sky-300">
              Remote Manifest Reference (XMP-dcterms:Provenance)
            </div>
            <div className="mt-0.5 font-mono break-all text-sky-600 dark:text-sky-400">
              {summary.provenanceUrl}
            </div>
            <p className="mt-1 text-zinc-500 dark:text-zinc-400">
              Photoshop stored the full C2PA manifest in Adobe&apos;s cloud rather than embedding JUMBF bytes inside the JPEG.
            </p>
          </div>
        )}

        {summary.c2paActions.length > 0 && (
          <div className="mt-2 space-y-1.5">
            <div className="text-[10px] font-semibold tracking-wider text-zinc-500 uppercase">
              Declared Actions
            </div>
            {summary.c2paActions.map((act, i) => (
              <div
                key={i}
                className="rounded border border-zinc-200 bg-zinc-50 px-2 py-1.5 text-[10px] dark:border-zinc-800 dark:bg-zinc-950/60"
              >
                <div className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">
                  {act.action}
                  {act.softwareAgent ? ` · ${act.softwareAgent}` : ""}
                </div>
                {act.digitalSourceType && (
                  <div className="mt-0.5 font-mono break-all text-rose-600 dark:text-rose-400">
                    {act.digitalSourceType}
                  </div>
                )}
                {act.description && <div className="mt-0.5 text-zinc-500">{act.description}</div>}
              </div>
            ))}
          </div>
        )}

        {summary.rawCredentialTags.length > 0 && (
          <div className="mt-2 border-t border-zinc-200 pt-2 dark:border-zinc-800">
            <button
              onClick={() => setShowRawC2pa((v) => !v)}
              className="flex items-center gap-1 text-[11px] font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              {showRawC2pa ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              Raw JUMBF / C2PA Tags ({summary.rawCredentialTags.length})
            </button>
            {showRawC2pa && (
              <div className="mt-2 max-h-56 overflow-y-auto rounded border border-zinc-200 dark:border-zinc-800">
                <table className="w-full table-fixed text-left font-mono text-[10px]">
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {summary.rawCredentialTags.map((row) => (
                      <tr key={row.tag}>
                        <td className="w-[45%] px-2 py-1 align-top break-all text-sky-600 dark:text-sky-400">
                          {row.tag}
                        </td>
                        <td className="px-2 py-1 align-top break-all text-zinc-600 dark:text-zinc-400">
                          {formatMetaValue(row.value)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
