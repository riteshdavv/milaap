"""Independent seating plan validator for MILAAP.

Verifies every hard constraint independently of OR-Tools so correctness
is never taken on faith from the solver's status flag alone.
"""

from __future__ import annotations

from collections import defaultdict
from typing import Any


def _normalize_zone_constraints(
    constraints: list[dict[str, Any]],
) -> tuple[dict[str, set[str]], dict[str, set[str]]]:
    """Return hard required_zones and hard avoided_zones per guest_id."""
    required_zones: dict[str, set[str]] = defaultdict(set)
    avoided_zones: dict[str, set[str]] = defaultdict(set)
    for con in constraints:
        if not con.get("enabled", True):
            continue
        if con.get("priority") != "hard":
            continue
        zone = con.get("zone")
        if not zone:
            continue
        ctype = con.get("type")
        for gid in con.get("guest_ids", []):
            if ctype == "prefer_zone":
                required_zones[gid].add(zone)
            elif ctype == "avoid_zone":
                avoided_zones[gid].add(zone)
    return required_zones, avoided_zones


def _normalize_table_constraints(
    constraints: list[dict[str, Any]],
) -> tuple[dict[str, set[str]], dict[str, set[str]]]:
    """Return hard required_tables and hard avoided_tables per guest_id."""
    required_tables: dict[str, set[str]] = defaultdict(set)
    avoided_tables: dict[str, set[str]] = defaultdict(set)
    for con in constraints:
        if not con.get("enabled", True):
            continue
        if con.get("priority") != "hard":
            continue
        tid = con.get("table_id")
        if not tid:
            continue
        ctype = con.get("type")
        for gid in con.get("guest_ids", []):
            if ctype == "assign_table":
                required_tables[gid].add(tid)
            elif ctype == "avoid_table":
                avoided_tables[gid].add(tid)
    return required_tables, avoided_tables


def is_guest_eligible_for_table(
    guest: dict[str, Any],
    table: dict[str, Any],
    required_zones: set[str] | None = None,
    avoided_zones: set[str] | None = None,
    required_tables: set[str] | None = None,
    avoided_tables: set[str] | None = None,
) -> tuple[bool, str | None]:
    """Check whether a guest is allowed at a table under hard rules."""
    if not table.get("active", True):
        return False, f"Table {table['table_id']} is inactive"

    acc = guest.get("accessibility", {})
    attrs = table.get("attributes", {})

    if acc.get("requires_accessible_table", False) and not attrs.get("accessible", False):
        return False, f"Table {table['table_id']} is not wheelchair accessible"

    clear_route_ok = attrs.get("clear_route", attrs.get("accessible", False))
    if acc.get("requires_clear_route", False) and not clear_route_ok:
        return False, f"Table {table['table_id']} lacks a clear accessible route"

    zone = table.get("zone")
    if required_zones and zone not in required_zones:
        return False, f"Table {table['table_id']} zone '{zone}' not in required zones {sorted(required_zones)}"
    if avoided_zones and zone in avoided_zones:
        return False, f"Table {table['table_id']} zone '{zone}' is hard-avoided"

    tid = table["table_id"]
    if required_tables and tid not in required_tables:
        return False, f"Guest is hard-assigned to table(s) {sorted(required_tables)}"
    if avoided_tables and tid in avoided_tables:
        return False, f"Table {tid} is hard-avoided"

    return True, None


def extract_conflict_pairs(
    guests: list[dict[str, Any]],
    constraints: list[dict[str, Any]],
) -> set[tuple[str, str]]:
    """Collect all unordered hard-conflict guest pairs."""
    pairs: set[tuple[str, str]] = set()
    active_ids = {g["guest_id"] for g in guests if g.get("active", True)}

    for g in guests:
        if not g.get("active", True):
            continue
        gid = g["guest_id"]
        for other in g.get("relationships", {}).get("cannot_sit_with", []):
            if other in active_ids and other != gid:
                pairs.add(tuple(sorted((gid, other))))

    for con in constraints:
        if not con.get("enabled", True):
            continue
        if con.get("priority", "hard") != "hard":
            continue
        if con.get("type") == "cannot_share_table":
            gids = [gid for gid in con.get("guest_ids", []) if gid in active_ids]
            for i in range(len(gids)):
                for j in range(i + 1, len(gids)):
                    if gids[i] != gids[j]:
                        pairs.add(tuple(sorted((gids[i], gids[j]))))
    return pairs


def extract_must_sit_groups(
    guests: list[dict[str, Any]],
    constraints: list[dict[str, Any]],
) -> list[list[str]]:
    """Compute connected components of guests who must share a table."""
    active_ids = {g["guest_id"] for g in guests if g.get("active", True)}
    parent: dict[str, str] = {gid: gid for gid in active_ids}

    def find(x: str) -> str:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def union(a: str, b: str) -> None:
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[rb] = ra

    for g in guests:
        if not g.get("active", True):
            continue
        gid = g["guest_id"]
        for other in g.get("relationships", {}).get("must_sit_with", []):
            if other in active_ids and other != gid:
                union(gid, other)

    for con in constraints:
        if not con.get("enabled", True):
            continue
        if con.get("priority", "hard") != "hard":
            continue
        if con.get("type") == "must_share_table":
            gids = [gid for gid in con.get("guest_ids", []) if gid in active_ids]
            for i in range(1, len(gids)):
                union(gids[0], gids[i])

    comps: dict[str, list[str]] = defaultdict(list)
    for gid in sorted(active_ids):
        comps[find(gid)].append(gid)

    return [members for members in comps.values() if len(members) > 1]


def validate_plan(problem: dict[str, Any], assignments: list[dict[str, Any]]) -> dict[str, Any]:
    """Independently validate a seating plan against all hard constraints."""
    guests = [g for g in problem.get("guests", []) if g.get("active", True)]
    tables = [t for t in problem.get("tables", []) if t.get("active", True)]
    constraints = problem.get("constraints", [])

    guest_map = {g["guest_id"]: g for g in guests}
    table_map = {t["table_id"]: t for t in tables}

    violations: list[dict[str, Any]] = []

    # 1. Every active guest assigned exactly once
    guest_assignments: dict[str, list[str]] = defaultdict(list)
    table_occupants: dict[str, list[str]] = defaultdict(list)
    unknown_entries: list[dict[str, Any]] = []

    for item in assignments:
        gid = item.get("guest_id")
        tid = item.get("table_id")
        if gid not in guest_map or tid not in table_map:
            unknown_entries.append(item)
            continue
        guest_assignments[gid].append(tid)
        table_occupants[tid].append(gid)

    if unknown_entries:
        violations.append({
            "rule": "valid_entities",
            "message": f"{len(unknown_entries)} assignment(s) reference inactive or unknown guests/tables.",
            "details": unknown_entries[:5],
        })

    unassigned = [gid for gid in guest_map if len(guest_assignments[gid]) == 0]
    duplicates = [gid for gid, tids in guest_assignments.items() if len(tids) > 1]
    all_guests_seated = len(unassigned) == 0 and len(duplicates) == 0 and len(unknown_entries) == 0

    if unassigned:
        violations.append({
            "rule": "all_guests_seated",
            "message": f"{len(unassigned)} active guest(s) have no table assignment.",
            "guest_ids": unassigned[:10],
        })
    if duplicates:
        violations.append({
            "rule": "all_guests_seated",
            "message": f"{len(duplicates)} guest(s) assigned multiple times.",
            "guest_ids": duplicates[:10],
        })

    # 2. Table capacity never exceeded
    over_capacity = []
    for tid, occ in table_occupants.items():
        cap = table_map[tid]["capacity"]
        if len(occ) > cap:
            over_capacity.append({"table_id": tid, "assigned": len(occ), "capacity": cap})
    capacity_valid = len(over_capacity) == 0
    if over_capacity:
        violations.append({
            "rule": "capacity_valid",
            "message": f"{len(over_capacity)} table(s) exceed capacity.",
            "tables": over_capacity,
        })

    # 3. Conflicting guests never share a table
    conflict_pairs = extract_conflict_pairs(guests, constraints)
    conflict_hits = []
    for g1, g2 in conflict_pairs:
        t1 = guest_assignments.get(g1, [None])[0]
        t2 = guest_assignments.get(g2, [None])[0]
        if t1 is not None and t1 == t2:
            conflict_hits.append({"guest_ids": [g1, g2], "table_id": t1})
    conflicts_valid = len(conflict_hits) == 0
    if conflict_hits:
        violations.append({
            "rule": "conflicts_valid",
            "message": f"{len(conflict_hits)} forbidden guest pair(s) share a table.",
            "conflicts": conflict_hits,
        })

    # 4. Accessibility, hard zone, and hard table restrictions
    req_zones, avoid_zones = _normalize_zone_constraints(constraints)
    req_tables, avoid_tables = _normalize_table_constraints(constraints)
    accessibility_hits = []
    for gid, tids in guest_assignments.items():
        if not tids:
            continue
        tid = tids[0]
        ok, reason = is_guest_eligible_for_table(
            guest_map[gid],
            table_map[tid],
            req_zones.get(gid),
            avoid_zones.get(gid),
            req_tables.get(gid),
            avoid_tables.get(gid),
        )
        if not ok:
            accessibility_hits.append({"guest_id": gid, "table_id": tid, "reason": reason})
    accessibility_valid = len(accessibility_hits) == 0
    if accessibility_hits:
        violations.append({
            "rule": "accessibility_valid",
            "message": f"{len(accessibility_hits)} guest(s) placed at ineligible tables.",
            "details": accessibility_hits[:10],
        })

    # 5. Locked placements preserved
    locked_hits = []
    for gid, g in guest_map.items():
        locked_tid = g.get("locked_table_id")
        if locked_tid is not None:
            assigned_tids = guest_assignments.get(gid, [])
            if assigned_tids != [locked_tid]:
                locked_hits.append({
                    "guest_id": gid,
                    "expected_table_id": locked_tid,
                    "actual_table_ids": assigned_tids,
                })
    locked_assignments_valid = len(locked_hits) == 0
    if locked_hits:
        violations.append({
            "rule": "locked_assignments_valid",
            "message": f"{len(locked_hits)} locked guest placement(s) were not preserved.",
            "details": locked_hits,
        })

    # 6. Must-sit-together groups
    must_groups = extract_must_sit_groups(guests, constraints)
    split_groups = []
    for group in must_groups:
        tables_used = {
            guest_assignments[gid][0]
            for gid in group
            if guest_assignments.get(gid)
        }
        if len(tables_used) > 1:
            split_groups.append({"guest_ids": group, "tables_used": sorted(tables_used)})
    must_sit_valid = len(split_groups) == 0
    if split_groups:
        violations.append({
            "rule": "must_sit_together_valid",
            "message": f"{len(split_groups)} must-sit-together group(s) were split.",
            "details": split_groups,
        })

    return {
        "valid": len(violations) == 0,
        "checks": {
            "all_guests_seated": all_guests_seated,
            "capacity_valid": capacity_valid,
            "conflicts_valid": conflicts_valid,
            "accessibility_valid": accessibility_valid,
            "locked_assignments_valid": locked_assignments_valid,
            "must_sit_together_valid": must_sit_valid,
        },
        "violations": violations,
    }
