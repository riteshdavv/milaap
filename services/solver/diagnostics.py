"""Pre-solve validation and layered infeasibility diagnosis for MILAAP."""

from __future__ import annotations

from collections import defaultdict
from typing import Any

from validation import (
    _normalize_zone_constraints,
    extract_conflict_pairs,
    extract_must_sit_groups,
    is_guest_eligible_for_table,
)


def run_presolve_diagnostics(problem: dict[str, Any]) -> dict[str, Any]:
    """Detect structural contradictions before invoking CP-SAT.

    Returns a dict with:
      - feasible_precheck: bool
      - issues: list of structured diagnostic dicts
      - suggestions: list of human-readable remediation hints
    """
    guests = [g for g in problem.get("guests", []) if g.get("active", True)]
    tables = [t for t in problem.get("tables", []) if t.get("active", True)]
    constraints = problem.get("constraints", [])

    guest_map = {g["guest_id"]: g for g in guests}
    table_map = {t["table_id"]: t for t in tables}

    issues: list[dict[str, Any]] = []
    suggestions: list[str] = []

    if not guests:
        return {"feasible_precheck": True, "issues": [], "suggestions": []}

    if not tables:
        issues.append({
            "code": "NO_ACTIVE_TABLES",
            "message": f"There are {len(guests)} active guests but 0 active tables.",
        })
        suggestions.append("Activate or add tables with sufficient total capacity.")
        return {"feasible_precheck": False, "issues": issues, "suggestions": suggestions}

    # 1. Total capacity check
    total_capacity = sum(t["capacity"] for t in tables)
    if len(guests) > total_capacity:
        issues.append({
            "code": "INSUFFICIENT_TOTAL_CAPACITY",
            "message": f"{len(guests)} active guests require seating, but total active table capacity is {total_capacity}.",
            "shortfall": len(guests) - total_capacity,
        })
        suggestions.append(f"Add or expand tables by at least {len(guests) - total_capacity} seat(s).")

    # 2. Accessibility capacity check
    acc_guests = [
        g for g in guests
        if g.get("accessibility", {}).get("requires_accessible_table", False)
    ]
    acc_capacity = sum(
        t["capacity"] for t in tables
        if t.get("attributes", {}).get("accessible", False)
    )
    if len(acc_guests) > acc_capacity:
        issues.append({
            "code": "INSUFFICIENT_ACCESSIBLE_CAPACITY",
            "message": (
                f"{len(acc_guests)} guest(s) require wheelchair-accessible tables, "
                f"but accessible tables only provide {acc_capacity} seat(s)."
            ),
            "shortfall": len(acc_guests) - acc_capacity,
        })
        suggestions.append("Mark additional tables as wheelchair accessible or increase their capacity.")

    route_guests = [
        g for g in guests
        if g.get("accessibility", {}).get("requires_clear_route", False)
    ]
    route_capacity = sum(
        t["capacity"] for t in tables
        if t.get("attributes", {}).get("clear_route", t.get("attributes", {}).get("accessible", False))
    )
    if len(route_guests) > route_capacity:
        issues.append({
            "code": "INSUFFICIENT_CLEAR_ROUTE_CAPACITY",
            "message": (
                f"{len(route_guests)} guest(s) require clear-route tables, "
                f"but clear-route tables only provide {route_capacity} seat(s)."
            ),
            "shortfall": len(route_guests) - route_capacity,
        })
        suggestions.append("Ensure more tables have an unobstructed accessible route.")

    # 3. Per-guest eligibility & locked placement checks
    req_zones, avoid_zones = _normalize_zone_constraints(constraints)
    eligible_tables_by_guest: dict[str, list[str]] = {}
    locked_by_table: dict[str, list[str]] = defaultdict(list)

    for g in guests:
        gid = g["guest_id"]
        elig = [
            t["table_id"]
            for t in tables
            if is_guest_eligible_for_table(g, t, req_zones.get(gid), avoid_zones.get(gid))[0]
        ]
        eligible_tables_by_guest[gid] = elig
        if not elig:
            issues.append({
                "code": "NO_ELIGIBLE_TABLES_FOR_GUEST",
                "message": f"Guest '{g.get('name', gid)}' ({gid}) has 0 eligible active tables.",
                "guest_id": gid,
            })
            suggestions.append(
                f"Review accessibility or hard zone constraints for '{g.get('name', gid)}'."
            )

        locked_tid = g.get("locked_table_id")
        if locked_tid is not None:
            if locked_tid not in table_map:
                issues.append({
                    "code": "LOCKED_TABLE_UNAVAILABLE",
                    "message": (
                        f"Guest '{g.get('name', gid)}' ({gid}) is locked to table '{locked_tid}', "
                        "which is inactive or missing."
                    ),
                    "guest_id": gid,
                    "table_id": locked_tid,
                })
                suggestions.append(f"Unlock '{g.get('name', gid)}' or reactivate table '{locked_tid}'.")
            else:
                ok, reason = is_guest_eligible_for_table(
                    g, table_map[locked_tid], req_zones.get(gid), avoid_zones.get(gid)
                )
                if not ok:
                    issues.append({
                        "code": "LOCKED_TABLE_INELIGIBLE",
                        "message": (
                            f"Guest '{g.get('name', gid)}' ({gid}) is locked to table '{locked_tid}' "
                            f"which violates hard rules: {reason}"
                        ),
                        "guest_id": gid,
                        "table_id": locked_tid,
                    })
                    suggestions.append(f"Unlock '{g.get('name', gid)}' and re-optimise to a valid table.")
                locked_by_table[locked_tid].append(gid)

    for tid, locked_gids in locked_by_table.items():
        if tid in table_map and len(locked_gids) > table_map[tid]["capacity"]:
            issues.append({
                "code": "LOCKED_OVER_CAPACITY",
                "message": (
                    f"{len(locked_gids)} guests are locked to '{table_map[tid].get('label', tid)}' "
                    f"({tid}), exceeding its capacity of {table_map[tid]['capacity']}."
                ),
                "table_id": tid,
                "guest_ids": locked_gids,
            })
            suggestions.append(f"Unlock at least {len(locked_gids) - table_map[tid]['capacity']} guest(s) at {tid}.")

    # 4. Conflict pairs locked to the same table
    conflict_pairs = extract_conflict_pairs(guests, constraints)
    for g1, g2 in conflict_pairs:
        l1 = guest_map[g1].get("locked_table_id")
        l2 = guest_map[g2].get("locked_table_id")
        if l1 is not None and l1 == l2:
            issues.append({
                "code": "CONFLICTING_LOCKED_PAIR",
                "message": (
                    f"Guests '{guest_map[g1].get('name', g1)}' and '{guest_map[g2].get('name', g2)}' "
                    f"have a hard conflict but are both locked to table '{l1}'."
                ),
                "guest_ids": [g1, g2],
                "table_id": l1,
            })
            suggestions.append(f"Unlock one of the conflicting guests from table '{l1}'.")

    # 5. Must-sit-together group checks
    must_groups = extract_must_sit_groups(guests, constraints)
    for group in must_groups:
        group_set = set(group)
        # Check internal conflicts
        for g1, g2 in conflict_pairs:
            if g1 in group_set and g2 in group_set:
                issues.append({
                    "code": "MUST_SIT_WITH_CONFLICT",
                    "message": (
                        f"Guests '{guest_map[g1].get('name', g1)}' and '{guest_map[g2].get('name', g2)}' "
                        "are required to sit together and also forbidden from sharing a table."
                    ),
                    "guest_ids": [g1, g2],
                })
                suggestions.append("Resolve the contradictory must-sit-together vs cannot-sit-with rule.")

        # Check conflicting locks inside group
        locked_targets = {
            guest_map[gid].get("locked_table_id")
            for gid in group
            if guest_map[gid].get("locked_table_id") is not None
        }
        if len(locked_targets) > 1:
            issues.append({
                "code": "MUST_SIT_GROUP_LOCKED_APART",
                "message": (
                    f"A must-sit-together group of {len(group)} guests is locked across "
                    f"multiple tables: {sorted(locked_targets)}."
                ),
                "guest_ids": group,
                "table_ids": sorted(locked_targets),
            })
            suggestions.append("Unlock the conflicting placements or split the must-sit-together rule.")

        # Check common eligible tables with enough capacity
        common_tables = set(eligible_tables_by_guest[group[0]])
        for gid in group[1:]:
            common_tables &= set(eligible_tables_by_guest[gid])

        if locked_targets:
            common_tables &= locked_targets

        eligible_big_enough = [
            tid for tid in common_tables
            if tid in table_map and table_map[tid]["capacity"] >= len(group)
        ]
        if not eligible_big_enough:
            max_cap = max((table_map[tid]["capacity"] for tid in common_tables if tid in table_map), default=0)
            issues.append({
                "code": "MUST_SIT_GROUP_TOO_LARGE",
                "message": (
                    f"A must-sit-together group of {len(group)} guests cannot fit at any single "
                    f"eligible table (largest eligible table capacity: {max_cap})."
                ),
                "guest_ids": group,
                "group_size": len(group),
                "max_eligible_table_capacity": max_cap,
            })
            suggestions.append(
                f"Convert the must-sit-together rule for this {len(group)}-guest group into a soft proximity preference."
            )

    return {
        "feasible_precheck": len(issues) == 0,
        "issues": issues,
        "suggestions": list(dict.fromkeys(suggestions)),
    }
