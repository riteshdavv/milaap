import { create } from "zustand";
import type {
  Assignment,
  ConstraintRule,
  Guest,
  SolveResponse,
  VenueTable,
} from "@/types/milaap";
import {
  validateSeatingClient,
  type LiveValidationResult,
} from "@/lib/validateSeatingClient";
import { tableToWorldPosition } from "@/lib/venueCoords";

export type LateRsvpGuestInput = {
  name: string;
  requiresAccessible: boolean;
};

export type LateRsvpInput = {
  groupName: string;
  guests: LateRsvpGuestInput[];
  warmth: "low" | "medium" | "high";
  mustSitTogether: boolean;
};

type PlanningState = {
  eventId: string;
  eventName: string;
  guests: Guest[];
  tables: VenueTable[];
  constraints: ConstraintRule[];
  assignments: Assignment[];
  previousAssignments: Assignment[];
  planVersion: number;
  lastSolve: SolveResponse | null;
  liveValidation: LiveValidationResult | null;
  highlightedTableIds: string[];
  isLoadingDataset: boolean;
  isSolving: boolean;
  error: string | null;

  loadDefaultDataset: () => Promise<void>;
  importGuests: (guests: Guest[], label?: string) => void;
  runSolve: (overrideProblem?: { guests?: Guest[]; constraints?: ConstraintRule[] }) => Promise<SolveResponse | null>;
  toggleGuestLock: (guestId: string, tableId: string | null) => void;
  addConstraint: (rule: ConstraintRule) => void;
  addLateRsvpFamily: (input?: LateRsvpInput) => Promise<SolveResponse | null>;
  moveOrSwapGuest: (sourceGuestId: string, targetTableId: string, targetGuestId?: string) => void;
  clearHighlights: () => void;
};

export const usePlanningStore = create<PlanningState>((set, get) => ({
  eventId: "evt_winter_2026",
  eventName: "Winter Shaadi · 400 Guests",
  guests: [],
  tables: [],
  constraints: [],
  assignments: [],
  previousAssignments: [],
  planVersion: 0,
  lastSolve: null,
  liveValidation: null,
  highlightedTableIds: [],
  isLoadingDataset: false,
  isSolving: false,
  error: null,

  importGuests: (guests, label) => {
    set({
      eventName: label ?? `Imported Roster (${guests.length} Guests)`,
      guests,
      constraints: [],
      assignments: [],
      previousAssignments: [],
      planVersion: 0,
      lastSolve: null,
      liveValidation: null,
      highlightedTableIds: [],
      error: null,
    });
  },

  loadDefaultDataset: async () => {
    set({ isLoadingDataset: true, error: null });
    try {
      const res = await fetch("/api/dataset");
      if (!res.ok) throw new Error("Failed to load 400-guest dataset");
      const data = await res.json();
      set({
        eventId: data.event_id ?? "evt_winter_2026",
        eventName: data.name ?? "Winter Shaadi · 400 Guests",
        guests: data.guests ?? [],
        tables: data.tables ?? [],
        constraints: data.constraints ?? [],
        isLoadingDataset: false,
      });
    } catch (err) {
      set({
        isLoadingDataset: false,
        error: err instanceof Error ? err.message : "Failed to load dataset",
      });
    }
  },

  runSolve: async (overrideProblem) => {
    const state = get();
    set({ isSolving: true, error: null });
    try {
      const guests = overrideProblem?.guests ?? state.guests;
      const constraints = overrideProblem?.constraints ?? state.constraints;
      const nextVersion = state.planVersion + 1;

      const res = await fetch("/api/solve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event_id: state.eventId,
          plan_version: nextVersion,
          problem: {
            event_id: state.eventId,
            guests,
            tables: state.tables,
            constraints,
            previous_assignments: state.assignments.length > 0 ? state.assignments : undefined,
            options: { time_limit_seconds: 10.0, num_search_workers: 4 },
          },
        }),
      });

      const data: SolveResponse = await res.json();
      if (!res.ok) {
        throw new Error((data as unknown as { error?: string }).error || "Solver request failed");
      }

      if (data.status === "OPTIMAL" || data.status === "FEASIBLE") {
        const affected = new Set<string>();
        if (data.changes?.moves) {
          for (const m of data.changes.moves) {
            affected.add(m.from_table_id);
            affected.add(m.to_table_id);
          }
        }
        // Highlight tables receiving new guests
        if (state.assignments.length > 0) {
          const prevSet = new Set(state.assignments.map((a) => a.guest_id));
          for (const a of data.assignments) {
            if (!prevSet.has(a.guest_id)) affected.add(a.table_id);
          }
        }

        set({
          previousAssignments: state.assignments,
          assignments: data.assignments,
          planVersion: data.plan_version ?? nextVersion,
          lastSolve: data,
          liveValidation: validateSeatingClient(guests, state.tables, constraints, data.assignments),
          highlightedTableIds: Array.from(affected),
          isSolving: false,
        });
      } else {
        set({
          lastSolve: data,
          isSolving: false,
          error: data.diagnostics?.summary ?? "No valid seating plan found.",
        });
      }
      return data;
    } catch (err) {
      set({
        isSolving: false,
        error: err instanceof Error ? err.message : "Solver failed",
      });
      return null;
    }
  },

  toggleGuestLock: (guestId, tableId) => {
    set((state) => ({
      guests: state.guests.map((g) =>
        g.guest_id === guestId ? { ...g, locked_table_id: tableId } : g
      ),
    }));
  },

  addConstraint: (rule) => {
    set((state) => ({
      constraints: [...state.constraints, rule],
    }));
  },

  addLateRsvpFamily: async (input) => {
    const state = get();
    const byGuest = new Map(state.assignments.map((a) => [a.guest_id, a.table_id]));
    // Automatically lock grandparents (gst_001..gst_004) and Uncle Raj (gst_005) if seated
    const updatedGuests: Guest[] = state.guests.map((g) => {
      if (
        ["gst_001", "gst_002", "gst_003", "gst_004", "gst_005"].includes(g.guest_id) &&
        byGuest.has(g.guest_id) &&
        !g.locked_table_id
      ) {
        return { ...g, locked_table_id: byGuest.get(g.guest_id)! };
      }
      return g;
    });

    const defaultGuests: LateRsvpGuestInput[] = [
      { name: "Bua Ji (Late RSVP)", requiresAccessible: false },
      { name: "Fufa Ji (Late RSVP)", requiresAccessible: false },
      { name: "Riya Kapoor (Late RSVP)", requiresAccessible: false },
      { name: "Karan Kapoor (Late RSVP)", requiresAccessible: false },
      { name: "Aanya Kapoor (Late RSVP)", requiresAccessible: false },
    ];
    const parsedGuests =
      input?.guests && input.guests.length > 0
        ? input.guests
            .map((g) => ({ name: g.name.trim(), requiresAccessible: g.requiresAccessible }))
            .filter((g) => Boolean(g.name))
        : defaultGuests;

    const existingLateCount = state.guests.filter((g) => g.group_id.startsWith("family_late_rsvp")).length;
    const rawGroup = input?.groupName?.trim()
      ? input.groupName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_")
      : existingLateCount === 0
      ? "family_late_rsvp"
      : `family_late_rsvp_${existingLateCount + 1}`;
    const groupId = rawGroup || "family_late_rsvp";

    const startIdx = state.guests.length + 1;
    const lateIds = parsedGuests.map((_, idx) => `gst_${startIdx + idx}`);
    const warmth = input?.warmth ?? "high";
    const mustSitTogether = input?.mustSitTogether ?? true;

    const lateGuests: Guest[] = lateIds.map((gid, idx) => ({
      guest_id: gid,
      event_id: state.eventId,
      name: parsedGuests[idx].name,
      group_id: groupId,
      accessibility: {
        requires_accessible_table: parsedGuests[idx].requiresAccessible,
        requires_clear_route: parsedGuests[idx].requiresAccessible,
      },
      preferences: { warmth, stage_visibility: "medium" },
      relationships: { must_sit_with: [], cannot_sit_with: [], prefer_near: [] },
      locked_table_id: null,
      active: true,
    }));

    const nextConstraints = [...state.constraints];
    if (mustSitTogether && lateIds.length > 1) {
      nextConstraints.push({
        constraint_id: `con_late_rsvp_${Date.now()}`,
        event_id: state.eventId,
        type: "must_share_table",
        guest_ids: lateIds,
        priority: "hard",
        source: "manual",
        enabled: true,
        reason: `Late-RSVP ${input?.groupName?.trim() || "Kapoor family"} must sit together`,
      });
    }

    const nextGuests = [...updatedGuests, ...lateGuests];
    set({ guests: nextGuests, constraints: nextConstraints });
    const res = await get().runSolve({ guests: nextGuests, constraints: nextConstraints });
    if (res && (res.status === "OPTIMAL" || res.status === "FEASIBLE")) {
      const lateIdSet = new Set(lateIds);
      const seatedTables = Array.from(
        new Set(
          res.assignments
            .filter((a) => lateIdSet.has(a.guest_id))
            .map((a) => a.table_id)
        )
      );
      if (seatedTables.length > 0) {
        set({ highlightedTableIds: seatedTables });
      }
    }
    return res;
  },

  moveOrSwapGuest: (sourceGuestId, targetTableId, targetGuestId) => {
    const state = get();
    if (state.assignments.length === 0) return;
    const sourceAssign = state.assignments.find((a) => a.guest_id === sourceGuestId);
    if (!sourceAssign) return;

    const sourceTableId = sourceAssign.table_id;
    if (!targetGuestId && sourceTableId === targetTableId) return;
    if (targetGuestId === sourceGuestId) return;

    const nextRaw = state.assignments.map((a) => {
      if (a.guest_id === sourceGuestId) {
        return { ...a, table_id: targetTableId };
      }
      if (targetGuestId && a.guest_id === targetGuestId) {
        return { ...a, table_id: sourceTableId };
      }
      return a;
    });

    // Re-index seat_number per table, placing wheelchair/clear-route guests closest to the accessible path
    const guestMap = new Map(state.guests.map((g) => [g.guest_id, g]));
    const tableMap = new Map(state.tables.map((t) => [t.table_id, t]));
    const byTable = new Map<string, Assignment[]>();
    for (const a of nextRaw) {
      const list = byTable.get(a.table_id) ?? [];
      list.push(a);
      byTable.set(a.table_id, list);
    }

    const nextAssignments: Assignment[] = [];
    for (const [tid, list] of byTable.entries()) {
      const table = tableMap.get(tid);
      const capacity = Math.max(1, table?.capacity ?? list.length);
      const [wx] = table ? tableToWorldPosition(table) : [0, 0, 0];
      const aisleX = wx <= 0 ? -11.2 : 11.2;

      const seatsByProx = Array.from({ length: capacity }, (_, i) => i + 1).sort((a, b) => {
        const ax = wx + 1.18 * Math.cos((2 * Math.PI * (a - 1)) / capacity);
        const bx = wx + 1.18 * Math.cos((2 * Math.PI * (b - 1)) / capacity);
        const diff = Math.abs(ax - aisleX) - Math.abs(bx - aisleX);
        return Math.abs(diff) > 1e-6 ? diff : a - b;
      });

      const accList = list.filter((a) => {
        const g = guestMap.get(a.guest_id);
        return Boolean(
          g?.accessibility.requires_accessible_table || g?.accessibility.requires_clear_route
        );
      });
      const accIds = new Set(accList.map((a) => a.guest_id));
      const otherList = list.filter((a) => !accIds.has(a.guest_id));

      const used = new Set<number>();
      accList.forEach((a, idx) => {
        const seat = idx < seatsByProx.length ? seatsByProx[idx] : idx + 1;
        used.add(seat);
        nextAssignments.push({ ...a, seat_number: seat });
      });

      const remaining = Array.from({ length: capacity }, (_, i) => i + 1).filter(
        (s) => !used.has(s)
      );
      otherList.forEach((a, idx) => {
        const seat = idx < remaining.length ? remaining[idx] : capacity + idx + 1;
        nextAssignments.push({ ...a, seat_number: seat });
      });
    }

    const liveValidation = validateSeatingClient(
      state.guests,
      state.tables,
      state.constraints,
      nextAssignments
    );
    const affected = Array.from(new Set([sourceTableId, targetTableId]));

    set({
      assignments: nextAssignments,
      liveValidation,
      highlightedTableIds: affected,
    });
  },

  clearHighlights: () => set({ highlightedTableIds: [] }),
}));
