import type { Assignment, Guest, SolveResponse, VenueTable } from "@/types/milaap";

function csvCell(val: string | number | boolean | null | undefined): string {
  const s = val == null ? "" : String(val);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

export function downloadSeatingCsv({
  guests,
  tables,
  assignments,
  planVersion,
}: {
  guests: Guest[];
  tables: VenueTable[];
  assignments: Assignment[];
  planVersion: number;
}): void {
  const tableMap = new Map(tables.map((t) => [t.table_id, t]));
  const assignMap = new Map(assignments.map((a) => [a.guest_id, a]));

  const header = [
    "guest_id",
    "name",
    "group_id",
    "table_id",
    "table_label",
    "seat_number",
    "zone",
    "warmth_score",
    "requires_accessible_table",
    "locked_table_id",
  ].join(",");

  const rows = guests.map((g) => {
    const a = assignMap.get(g.guest_id);
    const t = a ? tableMap.get(a.table_id) : undefined;
    return [
      csvCell(g.guest_id),
      csvCell(g.name),
      csvCell(g.group_id),
      csvCell(a?.table_id ?? ""),
      csvCell(t?.label ?? "Unassigned"),
      csvCell(a?.seat_number ?? ""),
      csvCell(t?.zone ?? ""),
      csvCell(t?.attributes.warmth_score ?? ""),
      csvCell(g.accessibility.requires_accessible_table),
      csvCell(g.locked_table_id ?? ""),
    ].join(",");
  });

  const csv = [header, ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `milaap-seating-roster-v${planVersion || 0}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadSeatingJson({
  eventName,
  planVersion,
  guests,
  tables,
  assignments,
  lastSolve,
}: {
  eventName: string;
  planVersion: number;
  guests: Guest[];
  tables: VenueTable[];
  assignments: Assignment[];
  lastSolve: SolveResponse | null;
}): void {
  const payload = {
    event_name: eventName,
    plan_version: planVersion,
    exported_at: new Date().toISOString(),
    solver_status: lastSolve?.status ?? null,
    objective_score: lastSolve?.objective_score ?? null,
    validation: lastSolve?.validation ?? null,
    assignments,
    tables,
    guests,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `milaap-seating-plan-v${planVersion || 0}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
