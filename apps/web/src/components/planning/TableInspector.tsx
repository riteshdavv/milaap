"use client";

import { useEffect, useMemo, useState } from "react";
import {
  X,
  Lock,
  Unlock,
  Flame,
  Accessibility,
  Eye,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
} from "lucide-react";
import { useExperienceStore } from "@/stores/experienceStore";
import { usePlanningStore } from "@/stores/planningStore";
import { useDialogueStore } from "@/stores/dialogueStore";
import { LOCK_CONFIRMED_DIALOGUE } from "@/data/characters";
import { ZONE_META } from "@/lib/venueCoords";

const FAMILY_DOT_COLORS = [
  "bg-amber-300",
  "bg-sky-300",
  "bg-emerald-300",
  "bg-rose-300",
  "bg-violet-300",
];

function getFamilyDotColor(groupId: string): string {
  let hash = 0;
  for (let i = 0; i < groupId.length; i += 1) {
    hash = (hash * 31 + groupId.charCodeAt(i)) >>> 0;
  }
  return FAMILY_DOT_COLORS[hash % FAMILY_DOT_COLORS.length];
}

function formatGroupLabel(groupId: string): string {
  if (groupId.startsWith("family_late_rsvp")) return "Late RSVP";
  return groupId
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function TableInspector() {
  const selectedTableId = useExperienceStore((s) => s.selectedTableId);
  const cameraMode = useExperienceStore((s) => s.cameraMode);
  const activeAccessGuestId = useExperienceStore((s) => s.activeAccessGuestId);
  const setActiveAccessGuestId = useExperienceStore((s) => s.setActiveAccessGuestId);
  const setVenueMode = useExperienceStore((s) => s.setVenueMode);
  const returnToOverview = useExperienceStore((s) => s.returnToOverview);

  const tables = usePlanningStore((s) => s.tables);
  const guests = usePlanningStore((s) => s.guests);
  const assignments = usePlanningStore((s) => s.assignments);
  const liveValidation = usePlanningStore((s) => s.liveValidation);
  const toggleGuestLock = usePlanningStore((s) => s.toggleGuestLock);
  const runSolve = usePlanningStore((s) => s.runSolve);
  const isSolving = usePlanningStore((s) => s.isSolving);
  const startSequence = useDialogueStore((s) => s.startSequence);

  const table = useMemo(
    () => tables.find((t) => t.table_id === selectedTableId) ?? null,
    [tables, selectedTableId]
  );

  const seatedGuests = useMemo(() => {
    if (!table) return [];
    const guestMap = new Map(guests.map((g) => [g.guest_id, g]));
    return assignments
      .filter((a) => a.table_id === table.table_id)
      .sort((a, b) => a.seat_number - b.seat_number)
      .map((a) => ({
        seatNumber: a.seat_number,
        guest: guestMap.get(a.guest_id),
      }))
      .filter((item) => Boolean(item.guest));
  }, [table, guests, assignments]);

  useEffect(() => {
    if (cameraMode !== "inspection") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") returnToOverview();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cameraMode, returnToOverview]);

  if (!table || cameraMode !== "inspection") return null;

  const tableViolations = liveValidation?.violationsByTable[table.table_id] ?? [];
  const allViolations = liveValidation?.violations ?? [];

  const zone = ZONE_META[table.zone];
  const warmthSatisfiedCount = seatedGuests.filter(({ guest }) => {
    if (!guest) return false;
    const req =
      guest.preferences.warmth === "high"
        ? 5
        : guest.preferences.warmth === "medium"
        ? 3
        : 1;
    return table.attributes.warmth_score >= req;
  }).length;

  const seatSlots = Array.from({ length: table.capacity }, (_, idx) => {
    const seated = seatedGuests[idx];
    if (!seated?.guest) return "empty";
    if (
      seated.guest.accessibility.requires_accessible_table ||
      seated.guest.accessibility.requires_clear_route
    ) {
      return "wheelchair";
    }
    return "occupied";
  });

  return (
    <aside className="luxury-panel fixed right-5 top-20 bottom-6 z-20 w-80 md:w-96 rounded-2xl flex flex-col overflow-hidden">
      {/* Subtle top warmth glow */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-amber-300/[0.07] via-amber-200/[0.02] to-transparent" />

      {/* Header */}
      <div className="relative shrink-0 px-5 pt-4 pb-3.5 border-b border-white/[0.08] space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="font-serif text-2xl text-white font-semibold leading-none">
                {table.label}
              </h2>
              {tableViolations.length > 0 || allViolations.length > 0 ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-terracotta/20 text-terracotta border border-terracotta/40 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  {tableViolations.length > 0
                    ? `${tableViolations.length} Issue(s)`
                    : `${allViolations.length} Plan Issue(s)`}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Valid
                </span>
              )}
            </div>

            {/* Zone + Accessibility subtitle */}
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
              <span className="text-amber-200/90 font-medium">{zone.label}</span>
              {table.attributes.accessible && (
                <>
                  <span className="text-zinc-600">·</span>
                  <span className="inline-flex items-center gap-1 text-sky-300 font-medium">
                    <Accessibility className="w-3 h-3" /> Wheelchair OK
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            onClick={returnToOverview}
            title="Close table inspector (Esc)"
            aria-label="Close table inspector"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Visual Seat Occupancy Dots */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" aria-label="Seat occupancy">
            {seatSlots.map((slot, idx) => (
              <span
                key={idx}
                className={`h-2 w-2 rounded-full transition-colors ${
                  slot === "wheelchair"
                    ? "bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.6)]"
                    : slot === "occupied"
                    ? "bg-amber-200/85"
                    : "bg-white/10 border border-white/20"
                }`}
              />
            ))}
          </div>
          <span className="text-[11px] text-zinc-400 tabular-nums">
            {seatedGuests.length} / {table.capacity} seated
          </span>
        </div>

        {/* Unified 3-Column Metric Bar */}
        <div className="luxury-card rounded-xl grid grid-cols-3 divide-x divide-white/[0.07] py-2">
          <div className="px-2.5 flex flex-col items-center text-center">
            <span className="text-[10px] uppercase tracking-wider text-zinc-400 flex items-center gap-1">
              <Flame className="w-3 h-3 text-amber-300" /> Warmth
            </span>
            <span className="text-xs font-semibold text-zinc-100 mt-0.5 tabular-nums">
              {table.attributes.warmth_score}/5
            </span>
          </div>
          <div className="px-2.5 flex flex-col items-center text-center">
            <span className="text-[10px] uppercase tracking-wider text-zinc-400 flex items-center gap-1">
              <Eye className="w-3 h-3 text-amber-200" /> Stage
            </span>
            <span className="text-xs font-semibold text-zinc-100 mt-0.5 tabular-nums">
              {table.attributes.stage_visibility_score}/5
            </span>
          </div>
          <div className="px-2.5 flex flex-col items-center text-center">
            <span className="text-[10px] uppercase tracking-wider text-zinc-400">Match</span>
            <span
              className={`text-xs font-semibold mt-0.5 tabular-nums ${
                warmthSatisfiedCount === seatedGuests.length
                  ? "text-emerald-300"
                  : "text-amber-200"
              }`}
            >
              {seatedGuests.length > 0 ? `${warmthSatisfiedCount}/${seatedGuests.length}` : "—"}
            </span>
          </div>
        </div>
      </div>

      {/* Live Constraint Violation Panel */}
      {allViolations.length > 0 && (
        <div className="mx-4 mt-3 p-3 rounded-xl bg-terracotta/15 border border-terracotta/45 space-y-1.5 text-xs shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-terracotta flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" /> Live Constraint Check ({allViolations.length})
            </span>
            <button
              onClick={() => runSolve()}
              disabled={isSolving}
              className="px-2 py-0.5 rounded bg-terracotta/30 hover:bg-terracotta/50 text-ivory text-[10px] font-medium"
            >
              {isSolving ? "Fixing..." : "Re-optimise"}
            </button>
          </div>
          <div className="space-y-1 max-h-20 overflow-y-auto">
            {allViolations.slice(0, 4).map((v, idx) => (
              <p key={idx} className="text-[11px] text-ivory/90 leading-snug">
                • {v.message}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Seated Guests */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-1.5">
        {seatedGuests.length === 0 ? (
          <div className="text-center py-12 text-softgrey/60 text-sm">
            No guests assigned yet. Click <span className="text-champagne">Optimise</span> in the
            top bar to seat all 400 guests.
          </div>
        ) : (
          seatedGuests.map(({ seatNumber, guest }) => {
            if (!guest) return null;
            const isLocked = guest.locked_table_id === table.table_id;
            const isLate = guest.group_id.startsWith("family_late_rsvp");
            const needsWheelchair =
              guest.accessibility.requires_accessible_table ||
              guest.accessibility.requires_clear_route;
            const reqWarmth =
              guest.preferences.warmth === "high"
                ? 5
                : guest.preferences.warmth === "medium"
                ? 3
                : 1;
            const warmthMismatch = table.attributes.warmth_score < reqWarmth;
            const dotColor = getFamilyDotColor(guest.group_id);

            return (
              <div
                key={guest.guest_id}
                className={`group px-3 py-2 rounded-xl border transition-all ${
                  isLate
                    ? "bg-terracotta/15 border-terracotta/45 shadow-sm"
                    : isLocked
                    ? "bg-amber-300/[0.06] border-amber-200/25"
                    : "luxury-card"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-lg bg-white/[0.05] border border-white/[0.07] text-[10px] font-semibold text-amber-200/90 flex items-center justify-center shrink-0 tabular-nums">
                      {String(seatNumber).padStart(2, "0")}
                    </span>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13px] font-medium text-zinc-100 truncate">
                          {guest.name}
                        </span>
                        {isLate && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase tracking-wider bg-terracotta/25 text-terracotta border border-terracotta/40 shrink-0">
                            Late
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-zinc-400">
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
                        <span className="truncate">{formatGroupLabel(guest.group_id)}</span>
                        {warmthMismatch && (
                          <>
                            <span className="text-zinc-600">·</span>
                            <span className="text-amber-300 font-medium">Needs warmer seat</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {needsWheelchair && (
                      <button
                        type="button"
                        onClick={() => {
                          const next =
                            activeAccessGuestId === guest.guest_id ? null : guest.guest_id;
                          setActiveAccessGuestId(next);
                          if (next) setVenueMode("accessibility");
                        }}
                        title="Show wheelchair access path from this seat"
                        className={`p-1.5 rounded-lg border text-xs transition-all ${
                          activeAccessGuestId === guest.guest_id
                            ? "bg-sky-500/25 text-sky-200 border-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.25)]"
                            : "bg-sky-500/10 text-sky-300 border-sky-400/25 hover:bg-sky-500/20"
                        }`}
                      >
                        <Accessibility className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        toggleGuestLock(guest.guest_id, isLocked ? null : table.table_id);
                        if (!isLocked) {
                          startSequence(LOCK_CONFIRMED_DIALOGUE);
                        }
                      }}
                      title={isLocked ? "Unlock placement" : "Lock guest to this table"}
                      className={`p-1.5 rounded-lg border text-xs transition-all ${
                        isLocked
                          ? "bg-amber-200 text-zinc-950 border-amber-200 shadow-sm"
                          : "bg-transparent text-zinc-500 border-transparent opacity-50 group-hover:opacity-100 hover:bg-white/[0.06] hover:text-amber-200"
                      }`}
                    >
                      {isLocked ? (
                        <Lock className="w-3.5 h-3.5" />
                      ) : (
                        <Unlock className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer */}
      <div className="shrink-0 px-5 py-3 border-t border-white/[0.08] bg-black/20 flex items-center justify-between text-[11px] text-zinc-400">
        <button
          type="button"
          onClick={returnToOverview}
          className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Overview</span>
          <kbd className="ml-0.5 px-1.5 py-0.5 rounded bg-white/[0.07] border border-white/10 text-[10px] text-amber-200">
            Esc
          </kbd>
        </button>
      </div>
    </aside>
  );
}
