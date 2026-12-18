"""Unit tests for MILAAP's OR-Tools solver, diagnostics, and independent validator."""

from __future__ import annotations

import sys
from pathlib import Path

SOLVER_DIR = Path(__file__).resolve().parents[2] / "services" / "solver"
sys.path.insert(0, str(SOLVER_DIR))

from solve import solve_seating  # noqa: E402
from validation import validate_plan  # noqa: E402


def _make_table(tid: str, cap: int = 4, zone: str = "heated_centre", accessible: bool = True, warmth: int = 5) -> dict:
    return {
        "table_id": tid,
        "label": tid,
        "capacity": cap,
        "zone": zone,
        "position": {"x": 100, "y": 100},
        "attributes": {
            "accessible": accessible,
            "clear_route": accessible,
            "warmth_score": warmth,
            "stage_visibility_score": 4,
            "near_window": zone == "near_window",
            "near_entrance": zone == "near_entrance",
        },
        "active": True,
    }


def _make_guest(
    gid: str,
    name: str | None = None,
    accessible: bool = False,
    clear_route: bool = False,
    warmth: str = "medium",
    must_sit_with: list[str] | None = None,
    cannot_sit_with: list[str] | None = None,
    locked_table_id: str | None = None,
) -> dict:
    return {
        "guest_id": gid,
        "name": name or gid,
        "group_id": "fam_1",
        "accessibility": {
            "requires_accessible_table": accessible,
            "requires_clear_route": clear_route,
        },
        "preferences": {"warmth": warmth, "stage_visibility": "medium"},
        "relationships": {
            "must_sit_with": must_sit_with or [],
            "cannot_sit_with": cannot_sit_with or [],
            "prefer_near": [],
        },
        "locked_table_id": locked_table_id,
        "active": True,
    }


def test_every_guest_assigned_once_and_capacity_respected():
    problem = {
        "guests": [_make_guest(f"g{i}") for i in range(1, 7)],
        "tables": [_make_table("t1", cap=3), _make_table("t2", cap=3)],
        "constraints": [],
    }
    res = solve_seating(problem)
    assert res["status"] in ("OPTIMAL", "FEASIBLE")
    assert res["validation"]["valid"] is True
    assert len(res["assignments"]) == 6


def test_validator_rejects_over_capacity():
    problem = {
        "guests": [_make_guest("g1"), _make_guest("g2"), _make_guest("g3")],
        "tables": [_make_table("t1", cap=2), _make_table("t2", cap=2)],
        "constraints": [],
    }
    tampered = [
        {"guest_id": "g1", "table_id": "t1", "seat_number": 1},
        {"guest_id": "g2", "table_id": "t1", "seat_number": 2},
        {"guest_id": "g3", "table_id": "t1", "seat_number": 3},
    ]
    v = validate_plan(problem, tampered)
    assert v["valid"] is False
    assert v["checks"]["capacity_valid"] is False


def test_conflicting_uncles_separated():
    problem = {
        "guests": [
            _make_guest("raj", "Uncle Raj", cannot_sit_with=["dev"]),
            _make_guest("dev", "Uncle Dev", cannot_sit_with=["raj"]),
        ],
        "tables": [_make_table("t1", cap=4), _make_table("t2", cap=4)],
        "constraints": [],
    }
    res = solve_seating(problem)
    assert res["status"] in ("OPTIMAL", "FEASIBLE")
    assert res["validation"]["valid"] is True
    by_guest = {a["guest_id"]: a["table_id"] for a in res["assignments"]}
    assert by_guest["raj"] != by_guest["dev"]


def test_accessibility_and_warmth_for_grandparents():
    problem = {
        "guests": [
            _make_guest("dada", "Dada Ji", accessible=True, clear_route=True, warmth="high", must_sit_with=["dadi"]),
            _make_guest("dadi", "Dadi Ji", accessible=True, clear_route=True, warmth="high", must_sit_with=["dada"]),
            _make_guest("cousin1"),
            _make_guest("cousin2"),
        ],
        "tables": [
            _make_table("t_window", cap=4, zone="near_window", accessible=False, warmth=1),
            _make_table("t_warm", cap=4, zone="heated_centre", accessible=True, warmth=5),
        ],
        "constraints": [],
    }
    res = solve_seating(problem)
    assert res["status"] == "OPTIMAL"
    assert res["validation"]["valid"] is True
    by_guest = {a["guest_id"]: a["table_id"] for a in res["assignments"]}
    assert by_guest["dada"] == "t_warm"
    assert by_guest["dadi"] == "t_warm"


def test_locked_placement_preserved():
    problem = {
        "guests": [
            _make_guest("g1", locked_table_id="t2"),
            _make_guest("g2"),
        ],
        "tables": [
            _make_table("t1", cap=4, warmth=5),
            _make_table("t2", cap=4, warmth=2),
        ],
        "constraints": [],
    }
    res = solve_seating(problem)
    assert res["validation"]["valid"] is True
    by_guest = {a["guest_id"]: a["table_id"] for a in res["assignments"]}
    assert by_guest["g1"] == "t2"


def test_infeasible_must_sit_group_too_large_diagnosed():
    problem = {
        "guests": [_make_guest(f"g{i}") for i in range(1, 6)],
        "tables": [_make_table("t1", cap=4), _make_table("t2", cap=4)],
        "constraints": [
            {
                "constraint_id": "c1",
                "type": "must_share_table",
                "guest_ids": ["g1", "g2", "g3", "g4", "g5"],
                "priority": "hard",
                "enabled": True,
            }
        ],
    }
    res = solve_seating(problem)
    assert res["status"] == "INFEASIBLE"
    assert res["diagnostics"] is not None
    codes = {issue["code"] for issue in res["diagnostics"]["issues"]}
    assert "MUST_SIT_GROUP_TOO_LARGE" in codes


def test_infeasible_accessible_shortfall_diagnosed():
    problem = {
        "guests": [
            _make_guest("g1", accessible=True),
            _make_guest("g2", accessible=True),
            _make_guest("g3", accessible=True),
        ],
        "tables": [
            _make_table("t1", cap=2, accessible=True),
            _make_table("t2", cap=4, accessible=False),
        ],
        "constraints": [],
    }
    res = solve_seating(problem)
    assert res["status"] == "INFEASIBLE"
    codes = {issue["code"] for issue in res["diagnostics"]["issues"]}
    assert "INSUFFICIENT_ACCESSIBLE_CAPACITY" in codes


def test_wheelchair_guests_assigned_seats_closest_to_aisle():
    # tbl_19 is at wx = -7.8 (closest to x=-11.2 aisle is seat #5 at angle=pi)
    # tbl_20 is at wx = +7.8 (closest to x=+11.2 aisle is seat #1 at angle=0)
    guests = [
        _make_guest("a_regular_1", name="Aaron", locked_table_id="tbl_19"),
        _make_guest("b_regular_2", name="Bella", locked_table_id="tbl_19"),
        _make_guest("z_wheelchair_left", name="Zara", accessible=True, clear_route=True, locked_table_id="tbl_19"),
        _make_guest("a_regular_3", name="Adam", locked_table_id="tbl_20"),
        _make_guest("z_wheelchair_right", name="Zoya", accessible=True, clear_route=True, locked_table_id="tbl_20"),
    ]
    problem = {
        "guests": guests,
        "tables": [
            _make_table("tbl_19", cap=8, accessible=True),
            _make_table("tbl_20", cap=8, accessible=True),
        ],
        "constraints": [],
    }
    res = solve_seating(problem)
    assert res["status"] in ("OPTIMAL", "FEASIBLE")
    assert res["validation"]["valid"] is True
    by_guest = {a["guest_id"]: a for a in res["assignments"]}
    assert by_guest["z_wheelchair_left"]["seat_number"] == 5
    assert by_guest["z_wheelchair_right"]["seat_number"] == 1
