import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { formatMetaValue } from "../lib/metadataDiff";
import type { PendingChange, RawMetadata } from "../lib/types";

interface RawDiffTabProps {
  meta: RawMetadata;
  pendingChanges: PendingChange[];
}

export function RawDiffTab({ meta, pendingChanges }: RawDiffTabProps) {
  const [mode, setMode] = useState<"raw" | "diff">(pendingChanges.length > 0 ? "diff" : "raw");
  const [query, setQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState("All");

  const entries = useMemo(() => {
    return Object.entries(meta)
      .filter(([k]) => !k.startsWith("SourceFile"))
      .map(([tag, value]) => {
        const [group, ...rest] = tag.split(":");
        return {
          tag,
          group: rest.length ? group : "Other",
          name: rest.length ? rest.join(":") : tag,
          value,
        };
      })
      .sort((a, b) => a.tag.localeCompare(b.tag));
  }, [meta]);

  const groups = useMemo(() => {
    return ["All", ...Array.from(new Set(entries.map((e) => e.group))).sort()];
  }, [entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (groupFilter !== "All" && e.group !== groupFilter) return false;
      if (!q) return true;
      return (
        e.tag.toLowerCase().includes(q) ||
        formatMetaValue(e.value).toLowerCase().includes(q)
      );
    });
  }, [entries, groupFilter, query]);

  return (
    <div className="flex h-full flex-col p-3">
      {/* Mode toggle */}
      <div className="mb-3 flex rounded-lg bg-zinc-200 p-0.5 text-xs dark:bg-zinc-800">
        <button
          onClick={() => setMode("raw")}
          className={`flex-1 rounded-md py-1 font-medium transition ${
            mode === "raw"
              ? "bg-white text-zinc-900 shadow dark:bg-zinc-950 dark:text-zinc-100"
              : "text-zinc-600 dark:text-zinc-400"
          }`}
        >
          All Tags ({entries.length})
        </button>
        <button
          onClick={() => setMode("diff")}
          className={`flex-1 rounded-md py-1 font-medium transition ${
            mode === "diff"
              ? "bg-white text-zinc-900 shadow dark:bg-zinc-950 dark:text-zinc-100"
              : "text-zinc-600 dark:text-zinc-400"
          }`}
        >
          Pending Diff ({pendingChanges.length})
        </button>
      </div>

      {mode === "diff" ? (
        <div className="flex-1 space-y-2 overflow-y-auto">
          {pendingChanges.length === 0 ? (
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50">
              No unsaved metadata changes.
            </div>
          ) : (
            pendingChanges.map((c) => (
              <div
                key={c.tag}
                className="rounded-lg border border-zinc-200 bg-white p-2.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-900/60"
              >
                <div className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">{c.tag}</div>
                <div className="mt-1.5 grid grid-cols-2 gap-2 font-mono text-[10px]">
                  <div className="rounded bg-red-500/10 p-1.5 text-red-700 dark:text-red-400">
                    <div className="mb-0.5 text-[9px] uppercase opacity-70">Before</div>
                    <div className="break-all">{formatMetaValue(c.oldValue)}</div>
                  </div>
                  <div className="rounded bg-emerald-500/10 p-1.5 text-emerald-700 dark:text-emerald-400">
                    <div className="mb-0.5 text-[9px] uppercase opacity-70">After</div>
                    <div className="break-all">{formatMetaValue(c.newValue)}</div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <>
          <div className="mb-2 flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute top-1.5 left-2 h-3.5 w-3.5 text-zinc-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search tag or value..."
                className="w-full rounded-md border border-zinc-300 bg-white py-1 pr-2 pl-7 text-xs focus:border-amber-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950"
              />
            </div>
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="rounded-md border border-zinc-300 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
            >
              {groups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1 overflow-y-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
            <table className="w-full table-fixed text-left text-[11px]">
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filtered.map((row) => (
                  <tr key={row.tag} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/70">
                    <td className="w-[44%] px-2 py-1.5 align-top font-mono">
                      <span className="text-[10px] text-amber-600 dark:text-amber-400">{row.group}:</span>
                      <span className="break-all text-zinc-800 dark:text-zinc-200">{row.name}</span>
                    </td>
                    <td className="px-2 py-1.5 align-top font-mono break-all text-zinc-600 dark:text-zinc-400">
                      {formatMetaValue(row.value)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
