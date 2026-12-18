"""Hard constraints for the MILAAP CP-SAT seating model."""

from __future__ import annotations

from model import SeatingModelContext
from validation import extract_conflict_pairs, extract_must_sit_groups


def add_hard_constraints(ctx: SeatingModelContext) -> None:
    """Add all non-negotiable hard constraints to ctx.model."""
    model = ctx.model

    # A. Every active guest must be seated at exactly one eligible table
    for g in ctx.guests:
        gid = g["guest_id"]
        vars_for_guest = [ctx.x[(gid, tid)] for tid in ctx.eligible_tables[gid]]
        model.add_exactly_one(vars_for_guest)

    # B. Table capacity must never be exceeded
    for t in ctx.tables:
        tid = t["table_id"]
        vars_for_table = [ctx.x[(gid, tid)] for gid in ctx.eligible_guests[tid]]
        if vars_for_table:
            model.add(sum(vars_for_table) <= t["capacity"])

    # C. Conflicting guests cannot share a table
    conflict_pairs = extract_conflict_pairs(ctx.guests, ctx.constraints)
    for g1, g2 in conflict_pairs:
        common_tables = set(ctx.eligible_tables[g1]) & set(ctx.eligible_tables[g2])
        for tid in common_tables:
            model.add(ctx.x[(g1, tid)] + ctx.x[(g2, tid)] <= 1)

    # D. Accessibility & hard zone restrictions are already enforced by variable eligibility in model.py

    # E. Locked placements must remain fixed
    for g in ctx.guests:
        gid = g["guest_id"]
        locked_tid = g.get("locked_table_id")
        if locked_tid is not None and (gid, locked_tid) in ctx.x:
            model.add(ctx.x[(gid, locked_tid)] == 1)

    # F. Must-sit-together groups must share the exact same table
    must_groups = extract_must_sit_groups(ctx.guests, ctx.constraints)
    all_tids = [t["table_id"] for t in ctx.tables]
    for group in must_groups:
        anchor = group[0]
        for member in group[1:]:
            for tid in all_tids:
                v_anchor = ctx.x.get((anchor, tid), 0)
                v_member = ctx.x.get((member, tid), 0)
                model.add(v_anchor == v_member)
