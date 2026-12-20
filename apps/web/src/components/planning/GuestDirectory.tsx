"use client";

import { useMemo, useState } from "react";
import { Search, X, Lock, Accessibility, ArrowUpRight } from "lucide-react";
import { useExperienceStore } from "@/stores/experienceStore";
import { usePlanningStore } from "@/stores/planningStore";

export function GuestDirectory() {
  const activeDrawer = useExperienceStore((s) => s.activeDrawer);
  const setActiveDrawer = useExperienceStore((s) => s.setActiveDrawer);
  const inspectTable = useExperienceStore((s) => s.inspectTable);

  const guests = usePlanningStore((s) => s.guests);
  const assignments = usePlanningStore((s) => s.assignments);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "wheelchair" | "warmth" | "locked" | "late">("all");

  const tableByGuest = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of assignments) map.set(a.guest_id, a.table_id);
    return map;
  }, [assignments]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return guests
      .filter((g) => {
        if (q && !g.name.toLowerCase().includes(q) && !g.group_id.toLowerCase().includes(q)) {
          return false;
        }
        if (filter === "wheelchair") {
          return (
            g.accessibility.requires_accessible_table ||
            g.accessibility.requires_clear_route
          );
        }
        if (filter === "warmth") return g.preferences.warmth === "high";
        if (filter === "locked") return Boolean(g.locked_table_id);
        if (filter === "late") return g.group_id.startsWith("family_late_rsvp");
        return true;
      })
      .slice(0, 80);
  }, [guests, query, filter]);

  if (activeDrawer !== "guests") return null;

  return (
    <aside className="luxury-panel fixed left-5 top-20 bottom-6 z-20 w-80 md:w-96 rounded-2xl flex flex-col overflow-hidden">
      <div className="p-5 border-b border-white/[0.08] flex items-center justify-between">
        <div>
          <h2 className="font-serif text-xl text-white font-semibold">Guest Roster</h2>
          <p className="text-xs text-zinc-400 tabular-nums">{guests.length} active guests</p>
        </div>
        <button
          onClick={() => setActiveDrawer("none")}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 border-b border-white/[0.06] space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name or family..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.09] text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", "All"],
              ["wheelchair", "Accessible"],
              ["warmth", "High Warmth"],
              ["locked", "Locked"],
              ["late", "Late RSVP"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                filter === key
                  ? "bg-white text-zinc-950 border-white"
                  : "bg-white/[0.04] text-zinc-300 border-white/[0.08] hover:bg-white/[0.08]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
        {filtered.map((g) => {
          const tid = tableByGuest.get(g.guest_id);
          return (
            <div
              key={g.guest_id}
              className="luxury-card p-3 rounded-xl flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-medium text-ivory truncate">{g.name}</span>
                  {g.locked_table_id && <Lock className="w-3 h-3 text-champagne shrink-0" />}
                  {(g.accessibility.requires_accessible_table ||
                    g.accessibility.requires_clear_route) && (
                    <Accessibility className="w-3 h-3 text-winter shrink-0" />
                  )}
                </div>
                <p className="text-[10px] text-softgrey/65">
                  {g.group_id} · Warmth: {String(g.preferences.warmth)}
                </p>
              </div>

              {tid ? (
                <button
                  onClick={() => {
                    setActiveDrawer("none");
                    inspectTable(tid);
                  }}
                  className="btn-glass px-2.5 py-1 rounded-lg text-champagne text-[11px] flex items-center gap-1 shrink-0"
                >
                  {tid.replace("tbl_", "T")}
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              ) : (
                <span className="text-[10px] text-softgrey/50">Unseated</span>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
