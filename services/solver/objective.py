"""Weighted soft-constraint objective for MILAAP."""

from __future__ import annotations

from collections import defaultdict
from typing import Any

from ortools.sat.python import cp_model

from model import SeatingModelContext
from validation import extract_conflict_pairs

# Explicit integer weight hierarchy (higher = more important to satisfy)
WEIGHT_MOVEMENT_HIGH = 250      # Preserve VIP/accessible/high-warmth/previous-RSVP placements
WEIGHT_MOVEMENT = 200           # Preserve standard placements during re-optimisation
WEIGHT_MOVEMENT_LOW = 40        # Low-warmth guests can be relocated from warm tables if needed
WEIGHT_CONFLICT_DISTANCE = 150  # Keep conflicting guests at distant tables (>16m apart)
WEIGHT_GROUP = 80               # Keep family/social groups seated together
WEIGHT_ZONE_PREF = 25           # Soft prefer_zone / avoid_zone rules
WEIGHT_WARMTH = 20              # Base winter thermal comfort shortfall (scaled by priority)
WEIGHT_PROXIMITY = 15           # Prefer sitting near specific guests
WEIGHT_STAGE = 5                # Stage visibility preference shortfall

LEVEL_TO_SCORE = {
    "low": 1,
    "medium": 3,
    "high": 5,
}


def _to_score(value: str | int | None, default: int = 1) -> int:
    if isinstance(value, int):
        return max(1, min(5, value))
    if isinstance(value, str):
        return LEVEL_TO_SCORE.get(value.lower(), default)
    return default


def _warmth_weight(desired_warmth: int) -> int:
    if desired_warmth >= 5:
        return WEIGHT_WARMTH * 3  # 60 per shortfall point for high-warmth guests
    if desired_warmth >= 3:
        return WEIGHT_WARMTH      # 20 for medium
    return WEIGHT_WARMTH // 2     # 10 for low


def _movement_weight(guest: dict[str, Any], desired_warmth: int) -> int:
    acc = guest.get("accessibility", {})
    is_vip_or_acc = (
        acc.get("requires_accessible_table", False)
        or acc.get("requires_clear_route", False)
        or str(guest.get("group_id", "")).startswith("family_late_rsvp")
    )
    if is_vip_or_acc or desired_warmth >= 5:
        return WEIGHT_MOVEMENT_HIGH
    if desired_warmth <= 1:
        return WEIGHT_MOVEMENT_LOW
    return WEIGHT_MOVEMENT


def add_soft_objective(
    ctx: SeatingModelContext,
    previous_assignments: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Attach the weighted penalty objective to ctx.model and return term metadata."""
    model = ctx.model
    objective_terms: list[cp_model.LinearExpr] = []

    prev_table_by_guest: dict[str, str] = {}
    if previous_assignments:
        for item in previous_assignments:
            gid = item.get("guest_id")
            tid = item.get("table_id")
            if gid and tid:
                prev_table_by_guest[gid] = tid

    # Soft zone & table preferences from constraints
    soft_prefer_zones: dict[str, set[str]] = defaultdict(set)
    soft_avoid_zones: dict[str, set[str]] = defaultdict(set)
    soft_assign_tables: dict[str, set[str]] = defaultdict(set)
    soft_avoid_tables: dict[str, set[str]] = defaultdict(set)
    soft_near_pairs: set[tuple[str, str]] = set()
    active_ids = set(ctx.guest_map.keys())
    conflict_pairs = extract_conflict_pairs(ctx.guests, ctx.constraints)

    for con in ctx.constraints:
        if not con.get("enabled", True):
            continue
        if con.get("priority", "soft") != "soft":
            continue
        ctype = con.get("type")
        zone = con.get("zone")
        table_id = con.get("table_id")
        gids = [gid for gid in con.get("guest_ids", []) if gid in active_ids]
        if ctype == "prefer_zone" and zone:
            for gid in gids:
                soft_prefer_zones[gid].add(zone)
        elif ctype == "avoid_zone" and zone:
            for gid in gids:
                soft_avoid_zones[gid].add(zone)
        elif ctype == "assign_table" and table_id:
            for gid in gids:
                soft_assign_tables[gid].add(table_id)
        elif ctype == "avoid_table" and table_id:
            for gid in gids:
                soft_avoid_tables[gid].add(table_id)
        elif ctype == "prefer_near":
            for i in range(len(gids)):
                for j in range(i + 1, len(gids)):
                    pair = tuple(sorted((gids[i], gids[j])))
                    if pair not in conflict_pairs:
                        soft_near_pairs.add(pair)

    for g in ctx.guests:
        gid = g["guest_id"]
        for other in g.get("relationships", {}).get("prefer_near", []):
            if other in active_ids and other != gid:
                pair = tuple(sorted((gid, other)))
                if pair not in conflict_pairs:
                    soft_near_pairs.add(pair)

    # 1. Per-(guest, table) linear penalties: warmth, stage, soft zone, movement
    for g in ctx.guests:
        gid = g["guest_id"]
        prefs = g.get("preferences", {})
        desired_warmth = _to_score(prefs.get("warmth"), default=1)
        desired_stage = _to_score(prefs.get("stage_visibility"), default=1)
        warmth_w = _warmth_weight(desired_warmth)
        move_w = _movement_weight(g, desired_warmth)
        prev_tid = prev_table_by_guest.get(gid)

        for tid in ctx.eligible_tables[gid]:
            t = ctx.table_map[tid]
            attrs = t.get("attributes", {})
            table_warmth = int(attrs.get("warmth_score", 3))
            table_stage = int(attrs.get("stage_visibility_score", 3))
            zone = t.get("zone")

            cost = 0
            warmth_shortfall = max(0, desired_warmth - table_warmth)
            if warmth_shortfall > 0:
                cost += warmth_w * warmth_shortfall

            stage_shortfall = max(0, desired_stage - table_stage)
            if stage_shortfall > 0:
                cost += WEIGHT_STAGE * stage_shortfall

            if gid in soft_prefer_zones and zone not in soft_prefer_zones[gid]:
                cost += WEIGHT_ZONE_PREF
            if gid in soft_avoid_zones and zone in soft_avoid_zones[gid]:
                cost += WEIGHT_ZONE_PREF
            if gid in soft_assign_tables and tid not in soft_assign_tables[gid]:
                cost += WEIGHT_ZONE_PREF * 2
            if gid in soft_avoid_tables and tid in soft_avoid_tables[gid]:
                cost += WEIGHT_ZONE_PREF * 2

            if prev_tid is not None and tid != prev_tid:
                cost += move_w
            elif prev_tid is not None and tid == prev_tid:
                model.add_hint(ctx.x[(gid, tid)], 1)

            if cost > 0:
                objective_terms.append(cost * ctx.x[(gid, tid)])

    # 2. Pairwise proximity penalties (1 BoolVar per pair)
    split_vars_near: list[cp_model.IntVar] = []
    for g1, g2 in sorted(soft_near_pairs):
        split = model.new_bool_var(f"split_near_{g1}_{g2}")
        common = set(ctx.eligible_tables[g1]) & set(ctx.eligible_tables[g2])
        for tid in common:
            model.add(ctx.x[(g1, tid)] - ctx.x[(g2, tid)] <= split)
            model.add(ctx.x[(g2, tid)] - ctx.x[(g1, tid)] <= split)
        # If one guest is at a table ineligible for the other, they are definitely split
        only_g1 = [ctx.x[(g1, tid)] for tid in ctx.eligible_tables[g1] if tid not in common]
        if only_g1:
            model.add(sum(only_g1) <= split)
        only_g2 = [ctx.x[(g2, tid)] for tid in ctx.eligible_tables[g2] if tid not in common]
        if only_g2:
            model.add(sum(only_g2) <= split)
        objective_terms.append(WEIGHT_PROXIMITY * split)
        split_vars_near.append(split)

    # 3. Family/group cohesion via linear chain per group_id
    groups: dict[str, list[str]] = defaultdict(list)
    for g in ctx.guests:
        grp = g.get("group_id")
        if grp:
            groups[grp].append(g["guest_id"])

    group_chain_pairs = 0
    for grp, members in sorted(groups.items()):
        if len(members) < 2:
            continue
        for i in range(len(members) - 1):
            g1, g2 = members[i], members[i + 1]
            pair = tuple(sorted((g1, g2)))
            if pair in conflict_pairs or pair in soft_near_pairs:
                continue
            split = model.new_bool_var(f"split_grp_{grp}_{i}")
            common = set(ctx.eligible_tables[g1]) & set(ctx.eligible_tables[g2])
            for tid in common:
                model.add(ctx.x[(g1, tid)] - ctx.x[(g2, tid)] <= split)
            only_g1 = [ctx.x[(g1, tid)] for tid in ctx.eligible_tables[g1] if tid not in common]
            if only_g1:
                model.add(sum(only_g1) <= split)
            objective_terms.append(WEIGHT_GROUP * split)
            group_chain_pairs += 1

    # 4. Spatial separation for conflict pairs (keep feuding guests at distant tables, not adjacent)
    for g1, g2 in sorted(conflict_pairs):
        t_list_1 = ctx.eligible_tables[g1]
        t_list_2 = ctx.eligible_tables[g2]
        for tid1 in t_list_1:
            p1 = ctx.table_map[tid1].get("position", {})
            x1, y1 = float(p1.get("x", 0)), float(p1.get("y", 0))
            for tid2 in t_list_2:
                if tid1 == tid2:
                    continue
                p2 = ctx.table_map[tid2].get("position", {})
                x2, y2 = float(p2.get("x", 0)), float(p2.get("y", 0))
                dist_sq = (x1 - x2) ** 2 + (y1 - y2) ** 2
                if dist_sq <= 16.0 ** 2:
                    both_near = model.new_bool_var(f"near_conflict_{g1}_{g2}_{tid1}_{tid2}")
                    model.add_bool_and([ctx.x[(g1, tid1)], ctx.x[(g2, tid2)]]).only_enforce_if(both_near)
                    model.add_bool_or([ctx.x[(g1, tid1)].Not(), ctx.x[(g2, tid2)].Not()]).only_enforce_if(both_near.Not())
                    objective_terms.append(WEIGHT_CONFLICT_DISTANCE * both_near)

    if objective_terms:
        model.minimize(sum(objective_terms))

    return {
        "has_previous_assignments": bool(prev_table_by_guest),
        "soft_near_pairs_count": len(soft_near_pairs),
        "group_chain_pairs_count": group_chain_pairs,
    }
