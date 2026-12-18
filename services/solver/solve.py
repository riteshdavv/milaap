"""Public entry point for MILAAP's stateless OR-Tools CP-SAT seating solver."""

from __future__ import annotations

import math
import re
import time
from collections import defaultdict
from typing import Any

from ortools.sat.python import cp_model

from constraints import add_hard_constraints
from diagnostics import run_presolve_diagnostics
from model import build_seating_model
from objective import add_soft_objective
from validation import validate_plan


STATUS_MAP = {
    cp_model.OPTIMAL: "OPTIMAL",
    cp_model.FEASIBLE: "FEASIBLE",
    cp_model.INFEASIBLE: "INFEASIBLE",
    cp_model.MODEL_INVALID: "UNKNOWN",
    cp_model.UNKNOWN: "UNKNOWN",
}


def _build_layout_50() -> list[tuple[float, float]]:
    """Mirror of apps/web/src/lib/venueCoords.ts 50-table world XZ coordinates."""
    coords: list[tuple[float, float]] = []
    wing_rows = [-12.5, -7.2, -1.9, 3.4, 8.7, 14.0]
    left_cols = [-26.2, -20.6, -15.0]
    right_cols = [15.0, 20.6, 26.2]

    for wz in wing_rows:
        for wx in left_cols:
            coords.append((wx, wz))

    coords.extend([(-7.8, -0.2), (7.8, -0.2)])
    center_cols = [-7.8, -4.0, 4.0, 7.8]
    center_rows = [4.8, 9.8, 14.8]
    for cz in center_rows:
        for cx in center_cols:
            coords.append((cx, cz))

    for wz in wing_rows:
        for wx in right_cols:
            coords.append((wx, wz))

    return coords


_LAYOUT_50 = _build_layout_50()


def _table_world_xz(table: dict[str, Any]) -> tuple[float, float]:
    """Return 3D world (x, z) for a table, matching venueCoords.ts."""
    tid = str(table.get("table_id", ""))
    match = re.search(r"\d+", tid)
    if match:
        idx = int(match.group(0)) - 1
        if 0 <= idx < len(_LAYOUT_50):
            return _LAYOUT_50[idx]
    pos = table.get("position") or {}
    x = (float(pos.get("x", 525.0)) - 525.0) * 0.058
    z = (float(pos.get("y", 210.0)) - 210.0) * 0.072 + 4.5
    return x, z


def _seats_by_aisle_proximity(table: dict[str, Any]) -> list[int]:
    """Order 1..capacity seat numbers by proximity to the table's nearest accessible aisle."""
    capacity = max(1, int(table.get("capacity", 8)))
    wx, _ = _table_world_xz(table)
    aisle_x = -11.2 if wx <= 0 else 11.2
    return sorted(
        range(1, capacity + 1),
        key=lambda s: (
            round(abs((wx + 1.18 * math.cos((2.0 * math.pi * (s - 1)) / capacity)) - aisle_x), 6),
            s,
        ),
    )


def _assign_table_seats(
    gids: list[str],
    table: dict[str, Any],
    guest_map: dict[str, dict[str, Any]],
) -> list[tuple[str, int]]:
    """Assign seat numbers so wheelchair/clear-route guests sit closest to the accessible path."""
    def _sort_key(gid: str) -> tuple[str, str, str]:
        g = guest_map[gid]
        return (g.get("group_id") or "", g.get("name", ""), gid)

    acc_gids = sorted(
        [
            gid
            for gid in gids
            if guest_map[gid].get("accessibility", {}).get("requires_accessible_table", False)
            or guest_map[gid].get("accessibility", {}).get("requires_clear_route", False)
        ],
        key=lambda gid: (
            not guest_map[gid].get("accessibility", {}).get("requires_accessible_table", False),
            *_sort_key(gid),
        ),
    )
    acc_set = set(acc_gids)
    other_gids = sorted([gid for gid in gids if gid not in acc_set], key=_sort_key)

    seats_by_prox = _seats_by_aisle_proximity(table)
    capacity = len(seats_by_prox)

    assigned: list[tuple[str, int]] = []
    used_seats: set[int] = set()

    for idx, gid in enumerate(acc_gids):
        seat_num = seats_by_prox[idx] if idx < capacity else idx + 1
        assigned.append((gid, seat_num))
        used_seats.add(seat_num)

    remaining_seats = [s for s in range(1, capacity + 1) if s not in used_seats]
    for idx, gid in enumerate(other_gids):
        seat_num = remaining_seats[idx] if idx < len(remaining_seats) else capacity + idx + 1
        assigned.append((gid, seat_num))

    return assigned


def solve_seating(problem: dict[str, Any]) -> dict[str, Any]:
    """Solve a seating problem and independently validate the resulting plan.

    Input:
      problem: dict with keys guests, tables, constraints, previous_assignments, options
    Output:
      dict with status, assignments, objective_score, solver_metrics, validation,
      changes, and diagnostics.
    """
    t0 = time.perf_counter()
    options = problem.get("options", {})
    time_limit = float(options.get("time_limit_seconds", 10.0))
    num_workers = int(options.get("num_search_workers", 4))
    previous_assignments = problem.get("previous_assignments") or []

    # Layer 1: Pre-solve structural diagnostics
    presolve = run_presolve_diagnostics(problem)
    if not presolve["feasible_precheck"]:
        elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)
        return {
            "status": "INFEASIBLE",
            "assignments": [],
            "objective_score": None,
            "solver_metrics": {
                "runtime_ms": elapsed_ms,
                "guest_count": len([g for g in problem.get("guests", []) if g.get("active", True)]),
                "table_count": len([t for t in problem.get("tables", []) if t.get("active", True)]),
                "constraint_count": len(problem.get("constraints", [])),
                "presolve_rejected": True,
            },
            "validation": {
                "valid": False,
                "checks": {},
                "violations": [],
            },
            "changes": None,
            "diagnostics": {
                "summary": "Pre-solve check detected hard constraint contradictions.",
                "issues": presolve["issues"],
                "suggestions": presolve["suggestions"],
            },
        }

    # Layer 2: Build and solve CP-SAT model
    ctx = build_seating_model(problem)
    add_hard_constraints(ctx)
    obj_meta = add_soft_objective(ctx, previous_assignments=previous_assignments)

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = time_limit
    solver.parameters.num_search_workers = num_workers

    raw_status = solver.solve(ctx.model)
    status_str = STATUS_MAP.get(raw_status, "UNKNOWN")
    elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)

    base_metrics = {
        "runtime_ms": elapsed_ms,
        "wall_time_s": round(solver.wall_time, 4),
        "guest_count": len(ctx.guests),
        "table_count": len(ctx.tables),
        "constraint_count": len(ctx.constraints),
        "decision_variables": len(ctx.x),
        "num_branches": solver.num_branches,
        "num_conflicts": solver.num_conflicts,
        "presolve_rejected": False,
        **obj_meta,
    }

    if status_str not in ("OPTIMAL", "FEASIBLE"):
        diag_summary = (
            "No valid seating assignment exists under the current hard constraints."
            if status_str == "INFEASIBLE"
            else f"Solver timed out after {time_limit}s without finding a feasible solution."
        )
        return {
            "status": status_str,
            "assignments": [],
            "objective_score": None,
            "solver_metrics": base_metrics,
            "validation": {
                "valid": False,
                "checks": {},
                "violations": [],
            },
            "changes": None,
            "diagnostics": {
                "summary": diag_summary,
                "issues": [],
                "suggestions": [
                    "Check whether multiple must-sit-together groups and conflict pairs compete for the same limited accessible or warm tables.",
                    "Try unlocking non-critical placements or increasing solver time_limit_seconds.",
                ],
            },
        }

    # Extract table assignments and assign seat numbers (aisle-closest seats first for accessible guests)
    by_table: dict[str, list[str]] = defaultdict(list)
    for (gid, tid), var in ctx.x.items():
        if solver.boolean_value(var):
            by_table[tid].append(gid)

    assignments: list[dict[str, Any]] = []
    assigned_table_by_guest: dict[str, str] = {}
    for tid in sorted(by_table.keys()):
        table_obj = ctx.table_map[tid]
        for gid, seat_num in _assign_table_seats(by_table[tid], table_obj, ctx.guest_map):
            assignments.append({
                "guest_id": gid,
                "table_id": tid,
                "seat_number": seat_num,
            })
            assigned_table_by_guest[gid] = tid

    assignments.sort(key=lambda a: (a["table_id"], a["seat_number"]))

    # Independent validation gate
    validation = validate_plan(problem, assignments)

    # Compute movement diff if previous_assignments were provided
    changes = None
    if previous_assignments:
        prev_map = {item["guest_id"]: item["table_id"] for item in previous_assignments if "guest_id" in item and "table_id" in item}
        moved = []
        unchanged = 0
        newly_seated = 0
        moved_groups_set: set[str] = set()
        edge_counts: dict[tuple[str, str], int] = defaultdict(int)

        for gid, new_tid in assigned_table_by_guest.items():
            old_tid = prev_map.get(gid)
            if old_tid is None:
                newly_seated += 1
            elif old_tid != new_tid:
                guest_obj = ctx.guest_map.get(gid, {})
                moved_groups_set.add(guest_obj.get("group_id") or gid)
                edge_counts[(old_tid, new_tid)] += 1
                moved.append({
                    "guest_id": gid,
                    "guest_name": guest_obj.get("name", gid),
                    "group_id": guest_obj.get("group_id", ""),
                    "from_table_id": old_tid,
                    "to_table_id": new_tid,
                })
            else:
                unchanged += 1

        # Detect table-to-table swaps (A->B paired with B->A)
        swaps: list[dict[str, Any]] = []
        seen_pairs: set[tuple[str, str]] = set()
        for (t_from, t_to), count_ab in sorted(edge_counts.items()):
            pair = tuple(sorted((t_from, t_to)))
            if pair in seen_pairs:
                continue
            count_ba = edge_counts.get((t_to, t_from), 0)
            if count_ab > 0 and count_ba > 0:
                seen_pairs.add(pair)
                swaps.append({
                    "table_a": pair[0],
                    "table_b": pair[1],
                    "count": min(count_ab, count_ba),
                })

        total_swaps = sum(s["count"] for s in swaps)
        if not moved:
            diff_summary = (
                f"0 moves — {newly_seated} new guest(s) seated with zero disruption"
                if newly_seated > 0
                else "No seating changes"
            )
        else:
            parts = [f"{len(moved_groups_set)} group(s) moved ({len(moved)} guest(s))"]
            if swaps:
                swap_labels = ", ".join(
                    f"{ctx.table_map.get(s['table_a'], {}).get('label', s['table_a'])}/"
                    f"{ctx.table_map.get(s['table_b'], {}).get('label', s['table_b'])}"
                    for s in swaps[:3]
                )
                parts.append(f"{total_swaps} swap(s) at {swap_labels}")
            diff_summary = ", ".join(parts)

        changes = {
            "moved_guests": len(moved),
            "moved_groups": len(moved_groups_set),
            "unchanged_guests": unchanged,
            "newly_seated_guests": newly_seated,
            "swaps": swaps,
            "summary": diff_summary,
            "moves": moved,
        }

    return {
        "status": status_str,
        "assignments": assignments,
        "objective_score": int(round(solver.objective_value)),
        "solver_metrics": base_metrics,
        "validation": validation,
        "changes": changes,
        "diagnostics": None,
    }
