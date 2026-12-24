import { Camera, FileText, ListTree, ShieldAlert, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { parseAiAndCredentials } from "../lib/aiCredentials";
import type { LightroomSummary, MetadataValue, PendingChange, RawMetadata } from "../lib/types";
import { AiCredentialsTab } from "./AiCredentialsTab";
import { CameraTab } from "./CameraTab";
import { DescriptiveTab } from "./DescriptiveTab";
import { LightroomTab } from "./LightroomTab";
import { RawDiffTab } from "./RawDiffTab";

type TabId = "lightroom" | "ai" | "descriptive" | "camera" | "raw";

interface InspectorProps {
  fileName: string;
  meta: RawMetadata;
  lightroom: LightroomSummary;
  pendingChanges: PendingChange[];
  onUpdateField: (tag: string, value: MetadataValue) => void;
  onBatchUpdate: (edits: Record<string, MetadataValue>) => void;
}

export function Inspector({
  fileName,
  meta,
  lightroom,
  pendingChanges,
  onUpdateField,
  onBatchUpdate,
}: InspectorProps) {
  const [tab, setTab] = useState<TabId>("lightroom");
  const aiSummary = useMemo(() => parseAiAndCredentials(meta), [meta]);
  const aiBadgeCount = aiSummary.findings.length + (aiSummary.hasContentCredentials && aiSummary.findings.length === 0 ? 1 : 0);

  const tabs: Array<{ id: TabId; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: "lightroom", label: "Lightroom", icon: <Sparkles className="h-3.5 w-3.5" />, badge: lightroom.totalModified || undefined },
    { id: "ai", label: "AI / C2PA", icon: <ShieldAlert className="h-3.5 w-3.5" />, badge: aiBadgeCount || undefined },
    { id: "descriptive", label: "Details", icon: <FileText className="h-3.5 w-3.5" /> },
    { id: "camera", label: "Camera", icon: <Camera className="h-3.5 w-3.5" /> },
    { id: "raw", label: "Raw / Diff", icon: <ListTree className="h-3.5 w-3.5" />, badge: pendingChanges.length || undefined },
  ];

  return (
    <aside className="flex w-[400px] shrink-0 flex-col border-l border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <nav className="grid shrink-0 grid-cols-5 border-b border-zinc-200 dark:border-zinc-800">
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`relative flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition ${
                active
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              <span className="flex items-center gap-1">
                {t.icon}
                {t.badge !== undefined && (
                  <span
                    className={`rounded-full px-1 text-[9px] ${
                      t.id === "ai" && aiSummary.severity === "generative"
                        ? "bg-rose-500/20 text-rose-600 dark:text-rose-400"
                        : "bg-amber-500/20 text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </span>
              {t.label}
              {active && <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-amber-500" />}
            </button>
          );
        })}
      </nav>

      <div className="flex-1 overflow-y-auto">
        {tab === "lightroom" && (
          <LightroomTab fileName={fileName} summary={lightroom} />
        )}
        {tab === "ai" && <AiCredentialsTab summary={aiSummary} />}
        {tab === "descriptive" && (
          <DescriptiveTab
            meta={meta}
            onUpdateField={onUpdateField}
            onBatchUpdate={onBatchUpdate}
          />
        )}
        {tab === "camera" && <CameraTab meta={meta} onUpdateField={onUpdateField} />}
        {tab === "raw" && <RawDiffTab meta={meta} pendingChanges={pendingChanges} />}
      </div>
    </aside>
  );
}
