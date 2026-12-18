"""End-to-end 400-guest winter wedding solve + late-RSVP dynamic re-optimisation test."""

from __future__ import annotations

import copy
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "services" / "solver"))

from solve import solve_seating  # noqa: E402


def test_400_guest_initial_solve_and_late_rsvp_reoptimisation():
    dataset_path = ROOT / "datasets" / "winter_wedding_400.json"
    problem = json.loads(dataset_path.read_text())

    # 1. Initial 400-guest solve
    initial = solve_seating(problem)
    assert initial["status"] in ("OPTIMAL", "FEASIBLE")
    assert initial["validation"]["valid"] is True
    assert len(initial["assignments"]) == 400

    # Verify Uncle Raj (gst_005) and Uncle Dev (gst_006) are separated
    by_guest = {a["guest_id"]: a["table_id"] for a in initial["assignments"]}
    assert by_guest["gst_005"] != by_guest["gst_006"]

    # Verify grandparents (gst_001..gst_004) are not in draught/entrance zones
    table_zone = {t["table_id"]: t["zone"] for t in problem["tables"]}
    for gid in ("gst_001", "gst_002", "gst_003", "gst_004"):
        assert table_zone[by_guest[gid]] not in ("near_window", "near_entrance")

    # 2. Dynamic re-optimisation:
    #    - Lock grandparents (gst_001..gst_004) and Uncle Raj (gst_005)
    #    - Add a late-RSVP family of 5 guests (gst_401..gst_405) who must sit together
    reopt_problem = copy.deepcopy(problem)
    for g in reopt_problem["guests"]:
        if g["guest_id"] in ("gst_001", "gst_002", "gst_003", "gst_004", "gst_005"):
            g["locked_table_id"] = by_guest[g["guest_id"]]

    late_ids = [f"gst_{i}" for i in range(401, 406)]
    for gid in late_ids:
        reopt_problem["guests"].append({
            "guest_id": gid,
            "event_id": reopt_problem["event_id"],
            "name": f"Late RSVP {gid}",
            "group_id": "family_late_rsvp",
            "accessibility": {"requires_accessible_table": False, "requires_clear_route": False},
            "preferences": {"warmth": "high", "stage_visibility": "medium"},
            "relationships": {"must_sit_with": [], "cannot_sit_with": [], "prefer_near": []},
            "locked_table_id": None,
            "active": True,
        })
    reopt_problem["constraints"].append({
        "constraint_id": "con_late_rsvp",
        "event_id": reopt_problem["event_id"],
        "type": "must_share_table",
        "guest_ids": late_ids,
        "priority": "hard",
        "source": "manual",
        "enabled": True,
    })
    reopt_problem["previous_assignments"] = initial["assignments"]

    reopt = solve_seating(reopt_problem)
    assert reopt["status"] in ("OPTIMAL", "FEASIBLE")
    assert reopt["validation"]["valid"] is True
    assert len(reopt["assignments"]) == 405

    reopt_by_guest = {a["guest_id"]: a["table_id"] for a in reopt["assignments"]}
    # Locked guests did not move
    for gid in ("gst_001", "gst_002", "gst_003", "gst_004", "gst_005"):
        assert reopt_by_guest[gid] == by_guest[gid]

    # Late RSVP family sits together at one table
    assert len({reopt_by_guest[gid] for gid in late_ids}) == 1

    # Movement metric is tracked and small
    assert reopt["changes"] is not None
    assert reopt["changes"]["newly_seated_guests"] == 5
    assert reopt["changes"]["moved_guests"] < 40  # stability check
