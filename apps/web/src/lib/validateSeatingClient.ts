import type { Assignment, ConstraintRule, Guest, VenueTable } from "@/types/milaap";

export type LiveViolation = {
  rule: string;
  tableId?: string;
  guestIds: string[];
  message: string;
};

export type LiveValidationResult = {
  valid: boolean;
  violations: LiveViolation[];
  violationsByTable: Record<string, LiveViolation[]>;
};

export function validateSeatingClient(
  guests: Guest[],
  tables: VenueTable[],
  constraints: ConstraintRule[],
  assignments: Assignment[]
): LiveValidationResult {
  const violations: LiveViolation[] = [];
  const violationsByTable: Record<string, LiveViolation[]> = {};

  const pushViolation = (v: LiveViolation) => {
    violations.push(v);
    if (v.tableId) {
      if (!violationsByTable[v.tableId]) violationsByTable[v.tableId] = [];
      violationsByTable[v.tableId].push(v);
    }
  };

  const activeGuests = guests.filter((g) => g.active !== false);
  const guestMap = new Map(activeGuests.map((g) => [g.guest_id, g]));
  const tableMap = new Map(tables.filter((t) => t.active !== false).map((t) => [t.table_id, t]));

  const tableByGuest = new Map<string, string>();
  const guestsByTable = new Map<string, string[]>();

  for (const a of assignments) {
    if (!guestMap.has(a.guest_id) || !tableMap.has(a.table_id)) continue;
    tableByGuest.set(a.guest_id, a.table_id);
    const list = guestsByTable.get(a.table_id) ?? [];
    list.push(a.guest_id);
    guestsByTable.set(a.table_id, list);
  }

  // Hard zone & table rules
  const reqZones = new Map<string, Set<string>>();
  const avoidZones = new Map<string, Set<string>>();
  const reqTables = new Map<string, Set<string>>();
  const avoidTables = new Map<string, Set<string>>();
  for (const con of constraints) {
    if (!con.enabled || con.priority !== "hard") continue;
    for (const gid of con.guest_ids) {
      if (con.zone) {
        if (con.type === "prefer_zone") {
          const s = reqZones.get(gid) ?? new Set<string>();
          s.add(con.zone);
          reqZones.set(gid, s);
        } else if (con.type === "avoid_zone") {
          const s = avoidZones.get(gid) ?? new Set<string>();
          s.add(con.zone);
          avoidZones.set(gid, s);
        }
      }
      if (con.table_id) {
        if (con.type === "assign_table") {
          const s = reqTables.get(gid) ?? new Set<string>();
          s.add(con.table_id);
          reqTables.set(gid, s);
        } else if (con.type === "avoid_table") {
          const s = avoidTables.get(gid) ?? new Set<string>();
          s.add(con.table_id);
          avoidTables.set(gid, s);
        }
      }
    }
  }

  // 1. Capacity + Per-guest eligibility + Locked placements
  for (const [tid, gids] of guestsByTable.entries()) {
    const table = tableMap.get(tid)!;
    if (gids.length > table.capacity) {
      pushViolation({
        rule: "capacity",
        tableId: tid,
        guestIds: gids,
        message: `${table.label} is over capacity (${gids.length}/${table.capacity}).`,
      });
    }

    for (const gid of gids) {
      const g = guestMap.get(gid)!;
      if (g.accessibility.requires_accessible_table && !table.attributes.accessible) {
        pushViolation({
          rule: "accessibility",
          tableId: tid,
          guestIds: [gid],
          message: `${g.name} requires a wheelchair-accessible table (${table.label} is not accessible).`,
        });
      } else if (
        g.accessibility.requires_clear_route &&
        !(table.attributes.clear_route ?? table.attributes.accessible)
      ) {
        pushViolation({
          rule: "clear_route",
          tableId: tid,
          guestIds: [gid],
          message: `${g.name} requires a clear accessible route (${table.label} lacks one).`,
        });
      }

      const req = reqZones.get(gid);
      if (req && !req.has(table.zone)) {
        pushViolation({
          rule: "required_zone",
          tableId: tid,
          guestIds: [gid],
          message: `${g.name} is required to sit in ${Array.from(req).join("/")}.`,
        });
      }
      const avoid = avoidZones.get(gid);
      if (avoid && avoid.has(table.zone)) {
        pushViolation({
          rule: "avoid_zone",
          tableId: tid,
          guestIds: [gid],
          message: `${g.name} must avoid zone ${table.zone}.`,
        });
      }

      const reqTable = reqTables.get(gid);
      if (reqTable && !reqTable.has(tid)) {
        pushViolation({
          rule: "assign_table",
          tableId: tid,
          guestIds: [gid],
          message: `${g.name} is assigned to ${Array.from(reqTable).join("/")}.`,
        });
      }
      const avoidTable = avoidTables.get(gid);
      if (avoidTable && avoidTable.has(tid)) {
        pushViolation({
          rule: "avoid_table",
          tableId: tid,
          guestIds: [gid],
          message: `${g.name} must avoid ${table.label}.`,
        });
      }

      if (g.locked_table_id && g.locked_table_id !== tid) {
        pushViolation({
          rule: "locked_placement",
          tableId: tid,
          guestIds: [gid],
          message: `${g.name} is locked to ${g.locked_table_id}.`,
        });
      }
    }
  }

  // 2. Conflict pairs
  const seenConflict = new Set<string>();
  const checkConflict = (g1: string, g2: string) => {
    const key = g1 < g2 ? `${g1}|${g2}` : `${g2}|${g1}`;
    if (seenConflict.has(key)) return;
    seenConflict.add(key);
    const t1 = tableByGuest.get(g1);
    const t2 = tableByGuest.get(g2);
    if (t1 && t1 === t2) {
      const n1 = guestMap.get(g1)?.name ?? g1;
      const n2 = guestMap.get(g2)?.name ?? g2;
      const label = tableMap.get(t1)?.label ?? t1;
      pushViolation({
        rule: "conflict",
        tableId: t1,
        guestIds: [g1, g2],
        message: `${n1} and ${n2} cannot sit together at ${label}.`,
      });
    }
  };

  for (const g of activeGuests) {
    for (const other of g.relationships.cannot_sit_with) {
      if (guestMap.has(other) && other !== g.guest_id) checkConflict(g.guest_id, other);
    }
  }
  for (const con of constraints) {
    if (!con.enabled || con.priority !== "hard" || con.type !== "cannot_share_table") continue;
    const gids = con.guest_ids.filter((id) => guestMap.has(id));
    for (let i = 0; i < gids.length; i++) {
      for (let j = i + 1; j < gids.length; j++) {
        checkConflict(gids[i], gids[j]);
      }
    }
  }

  // 3. Must-sit-together pairs
  const seenMust = new Set<string>();
  const checkMust = (g1: string, g2: string) => {
    const key = g1 < g2 ? `${g1}|${g2}` : `${g2}|${g1}`;
    if (seenMust.has(key)) return;
    seenMust.add(key);
    const t1 = tableByGuest.get(g1);
    const t2 = tableByGuest.get(g2);
    if (t1 && t2 && t1 !== t2) {
      const n1 = guestMap.get(g1)?.name ?? g1;
      const n2 = guestMap.get(g2)?.name ?? g2;
      pushViolation({
        rule: "must_sit_together",
        tableId: t1,
        guestIds: [g1, g2],
        message: `${n1} (${tableMap.get(t1)?.label ?? t1}) and ${n2} (${tableMap.get(t2)?.label ?? t2}) must share a table.`,
      });
    }
  };

  for (const g of activeGuests) {
    for (const other of g.relationships.must_sit_with) {
      if (guestMap.has(other) && other !== g.guest_id) checkMust(g.guest_id, other);
    }
  }
  for (const con of constraints) {
    if (!con.enabled || con.priority !== "hard" || con.type !== "must_share_table") continue;
    const gids = con.guest_ids.filter((id) => guestMap.has(id));
    for (let i = 1; i < gids.length; i++) {
      checkMust(gids[0], gids[i]);
    }
  }

  return {
    valid: violations.length === 0,
    violations,
    violationsByTable,
  };
}
