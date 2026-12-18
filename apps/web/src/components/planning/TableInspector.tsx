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
  ArrowLeftRight,
  GripVertical,
} from "lucide-react";
import { useExperienceStore } from "@/stores/experienceStore";
import { usePlanningStore } from "@/stores/planningStore";
import { useDialogueStore } from "@/stores/dialogueStore";
import { LOCK_CONFIRMED_DIALOGUE } from "@/data/characters";
import { ZONE_META } from "@/lib/venueCoords";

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
  const moveOrSwapGuest = usePlanningStore((s) => s.moveOrSwapGuest);
  const runSolve = usePlanningStore((s) => s.runSolve);
  const isSolving = usePlanningStore((s) => s.isSolving);
  const startSequence = useDialogueStore((s) => s.startSequence);

  const [swapMode, setSwapMode] = useState(false);
  const [targetTableId, setTargetTableId] = useState<string>("");
  const [draggedGuestId, setDraggedGuestId] = useState<string | null>(null);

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

  const otherTables = useMemo(
    () => (table ? tables.filter((t) => t.table_id !== table.table_id) : []),
    [tables, table]
  );
  const effectiveTargetId =
    targetTableId && table && targetTableId !== table.table_id
      ? targetTableId
      : otherTables[0]?.table_id ?? "";
  const targetTable = tables.find((t) => t.table_id === effectiveTargetId) ?? null;
  const targetGuests = useMemo(() => {
    if (!targetTable) return [];
    const guestMap = new Map(guests.map((g) => [g.guest_id, g]));
    return assignments
      .filter((a) => a.table_id === targetTable.table_id)
      .sort((a, b) => a.seat_number - b.seat_number)
      .map((a) => ({ seatNumber: a.seat_number, guest: guestMap.get(a.guest_id) }))
      .filter((item) => Boolean(item.guest));
  }, [targetTable, guests, assignments]);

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

  return (
    <aside className="luxury-panel fixed right-5 top-20 bottom-6 z-20 w-80 md:w-96 rounded-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-white/[0.08] flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-serif text-2xl text-white font-semibold">{table.label}</h2>
            {tableViolations.length > 0 || allViolations.length > 0 ? (
              <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-terracotta/20 text-terracotta border border-terracotta/40 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
                {tableViolations.length > 0
                  ? `${tableViolations.length} Issue(s)`
                  : `${allViolations.length} Plan Issue(s)`}
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Valid
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
            {seatedGuests.length} / {table.capacity} seats occupied
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setSwapMode((v) => !v)}
            disabled={seatedGuests.length === 0}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 disabled:opacity-40 transition-colors ${
              swapMode
                ? "btn-champagne"
                : "bg-white/[0.06] text-zinc-200 hover:bg-white/[0.12]"
            }`}
            title="Toggle Drag-Swap with another table"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" /> Swap
          </button>
          <button
            onClick={returnToOverview}
            title="Close table inspector (Esc)"
            aria-label="Close table inspector"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Table Winter & Accessibility Attributes */}
      <div className="px-5 py-3 border-b border-white/[0.06] flex flex-wrap gap-1.5">
        <span className={`px-2.5 py-1 rounded-md text-[11px] border ${zone.badgeClass}`}>
          {zone.label}
        </span>
        <span className="px-2.5 py-1 rounded-md text-[11px] bg-white/[0.05] text-zinc-200 border border-white/[0.08] flex items-center gap-1">
          <Flame className="w-3 h-3 text-amber-200" /> Warmth {table.attributes.warmth_score}/5
        </span>
        <span className="px-2.5 py-1 rounded-md text-[11px] bg-white/[0.05] text-zinc-200 border border-white/[0.08] flex items-center gap-1">
          <Eye className="w-3 h-3 text-amber-200" /> Stage {table.attributes.stage_visibility_score}/5
        </span>
        {table.attributes.accessible && (
          <span className="px-2.5 py-1 rounded-md text-[11px] bg-sky-500/15 text-sky-300 border border-sky-500/25 flex items-center gap-1">
            <Accessibility className="w-3 h-3" /> Wheelchair OK
          </span>
        )}
        {seatedGuests.length > 0 && (
          <span className="px-2.5 py-1 rounded-md text-[11px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 tabular-nums">
            Warmth Match {warmthSatisfiedCount}/{seatedGuests.length}
          </span>
        )}
      </div>

      {/* Live Constraint Violation Panel */}
      {allViolations.length > 0 && (
        <div className="mx-4 mt-3 p-3 rounded-xl bg-terracotta/15 border border-terracotta/45 space-y-1.5 text-xs">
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

      {/* Drag-Swap Target Table Drawer */}
      {swapMode && targetTable && (
        <div className="mx-4 mt-3 p-3 rounded-xl bg-white/[0.04] border border-champagne/30 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-wider text-champagne font-semibold">
              Drag Guest Here to Move/Swap
            </span>
            <select
              value={effectiveTargetId}
              onChange={(e) => setTargetTableId(e.target.value)}
              className="rounded-lg bg-midnight border border-white/15 px-2 py-1 text-[11px] text-zinc-100"
            >
              {otherTables.map((t) => (
                <option key={t.table_id} value={t.table_id}>
                  {t.label} (W:{t.attributes.warmth_score}
                  {t.attributes.accessible ? ", ♿" : ""})
                </option>
              ))}
            </select>
          </div>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const gid = e.dataTransfer.getData("text/plain") || draggedGuestId;
              if (gid) moveOrSwapGuest(gid, targetTable.table_id);
              setDraggedGuestId(null);
            }}
            className="p-2 rounded-lg border border-dashed border-champagne/35 bg-midnight/50 text-center text-[11px] text-zinc-300"
          >
            Drop onto {targetTable.label} ({targetGuests.length}/{targetTable.capacity} seats) to move
          </div>

          <div className="max-h-28 overflow-y-auto space-y-1">
            {targetGuests.map(({ guest }) => {
              if (!guest) return null;
              return (
                <div
                  key={guest.guest_id}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const gid = e.dataTransfer.getData("text/plain") || draggedGuestId;
                    if (gid) moveOrSwapGuest(gid, targetTable.table_id, guest.guest_id);
                    setDraggedGuestId(null);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-midnight/70 border border-white/10 hover:border-champagne/50 flex items-center justify-between text-[11px]"
                >
                  <span className="truncate text-ivory/90">{guest.name}</span>
                  <span className="text-[10px] text-champagne/80 shrink-0">Drop to swap</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Seated Guests */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {seatedGuests.length === 0 ? (
          <div className="text-center py-12 text-softgrey/60 text-sm">
            No guests assigned yet. Click <span className="text-champagne">Optimise Plan</span> in
            the top bar to seat all 400 guests.
          </div>
        ) : (
          seatedGuests.map(({ seatNumber, guest }) => {
            if (!guest) return null;
            const isLocked = guest.locked_table_id === table.table_id;
            const isLate = guest.group_id === "family_late_rsvp";
            return (
              <div
                key={guest.guest_id}
                draggable
                onDragStart={(e) => {
                  setDraggedGuestId(guest.guest_id);
                  e.dataTransfer.setData("text/plain", guest.guest_id);
                }}
                onDragEnd={() => setDraggedGuestId(null)}
                className={`p-3 rounded-xl border transition-colors cursor-grab active:cursor-grabbing ${
                  isLate
                    ? "bg-terracotta/20 border-terracotta/55 shadow-md"
                    : "luxury-card"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-start gap-1.5">
                    <GripVertical className="w-3.5 h-3.5 text-zinc-500 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold text-champagne">
                        #{seatNumber}
                      </span>
                      <span className="text-sm font-medium text-ivory truncate">
                        {guest.name}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-1 text-[10px] text-softgrey/70">
                      <span>{guest.group_id}</span>
                      <span>·</span>
                      <span>Warmth: {String(guest.preferences.warmth)}</span>
                      {guest.accessibility.requires_accessible_table && (
                        <span className="text-winter font-medium">· ♿ Wheelchair</span>
                      )}
                      {isLate && <span className="text-terracotta font-semibold">· Late RSVP</span>}
                    </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {(guest.accessibility.requires_accessible_table ||
                      guest.accessibility.requires_clear_route) && (
                      <button
                        onClick={() => {
                          const next =
                            activeAccessGuestId === guest.guest_id ? null : guest.guest_id;
                          setActiveAccessGuestId(next);
                          if (next) setVenueMode("accessibility");
                        }}
                        title="Show wheelchair access path from this seat"
                        className={`p-2 rounded-lg border text-xs transition-colors ${
                          activeAccessGuestId === guest.guest_id
                            ? "bg-sky-500/25 text-sky-200 border-sky-400"
                            : "bg-midnight/60 text-softgrey/70 border-champagne/20 hover:text-sky-300"
                        }`}
                      >
                        <Accessibility className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      onClick={() => {
                        toggleGuestLock(guest.guest_id, isLocked ? null : table.table_id);
                        if (!isLocked) {
                          startSequence(LOCK_CONFIRMED_DIALOGUE);
                        }
                      }}
                      title={isLocked ? "Unlock placement" : "Lock guest to this table"}
                      className={`p-2 rounded-lg border text-xs transition-colors ${
                        isLocked
                          ? "bg-champagne text-midnight border-champagne"
                          : "bg-midnight/60 text-softgrey/70 border-champagne/20 hover:text-champagne"
                      }`}
                    >
                      {isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="px-5 py-3 border-t border-champagne/15 text-[11px] text-softgrey/65">
        Press <kbd className="px-1.5 py-0.5 rounded bg-espresso text-champagne">Esc</kbd> to return
        to top-down venue overview.
      </div>
    </aside>
  );
}
