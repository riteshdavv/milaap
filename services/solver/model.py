"""CP-SAT model builder for MILAAP table-level seating optimisation."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from ortools.sat.python import cp_model

from validation import (
    _normalize_table_constraints,
    _normalize_zone_constraints,
    is_guest_eligible_for_table,
)


@dataclass
class SeatingModelContext:
    """Holds the CP-SAT model, decision variables, and normalized entities."""

    model: cp_model.CpModel
    guests: list[dict[str, Any]]
    tables: list[dict[str, Any]]
    constraints: list[dict[str, Any]]
    guest_map: dict[str, dict[str, Any]]
    table_map: dict[str, dict[str, Any]]
    x: dict[tuple[str, str], cp_model.IntVar]
    eligible_tables: dict[str, list[str]]
    eligible_guests: dict[str, list[str]]


def build_seating_model(problem: dict[str, Any]) -> SeatingModelContext:
    """Create the CP-SAT model and binary assignment variables x_{g,t}."""
    model = cp_model.CpModel()
    guests = [g for g in problem.get("guests", []) if g.get("active", True)]
    tables = [t for t in problem.get("tables", []) if t.get("active", True)]
    constraints = problem.get("constraints", [])

    guest_map = {g["guest_id"]: g for g in guests}
    table_map = {t["table_id"]: t for t in tables}

    req_zones, avoid_zones = _normalize_zone_constraints(constraints)
    req_tables, avoid_tables = _normalize_table_constraints(constraints)

    x: dict[tuple[str, str], cp_model.IntVar] = {}
    eligible_tables: dict[str, list[str]] = {g["guest_id"]: [] for g in guests}
    eligible_guests: dict[str, list[str]] = {t["table_id"]: [] for t in tables}

    for g in guests:
        gid = g["guest_id"]
        for t in tables:
            tid = t["table_id"]
            ok, _ = is_guest_eligible_for_table(
                g,
                t,
                req_zones.get(gid),
                avoid_zones.get(gid),
                req_tables.get(gid),
                avoid_tables.get(gid),
            )
            if ok:
                var = model.new_bool_var(f"x_{gid}_{tid}")
                x[(gid, tid)] = var
                eligible_tables[gid].append(tid)
                eligible_guests[tid].append(gid)

    return SeatingModelContext(
        model=model,
        guests=guests,
        tables=tables,
        constraints=constraints,
        guest_map=guest_map,
        table_map=table_map,
        x=x,
        eligible_tables=eligible_tables,
        eligible_guests=eligible_guests,
    )
