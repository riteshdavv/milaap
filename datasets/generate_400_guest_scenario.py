"""Deterministic generator for MILAAP's 400-guest winter wedding dataset.

Coordinates (position.x, position.y) match the 3D ballroom (wx, wz) 1-to-1:
  - Left Wing (tbl_001..tbl_018):   heated_centre (warmth 5/5, 4 brass heaters)
  - Center Wing (tbl_019..tbl_032): warm_inner    (warmth 4/5, flanking aisle & dance floor)
  - Right Wing top (tbl_033..tbl_042): near_window (warmth 2/5, frosted winter windows)
  - Right Wing bot (tbl_043..tbl_050): near_entrance (warmth 1/5, cold entrance draught)
"""

from __future__ import annotations

import csv
import json
import random
from pathlib import Path
from typing import Any


def _build_50_table_specs(event_id: str) -> list[dict[str, Any]]:
    tables: list[dict[str, Any]] = []
    wing_rows = [-12.5, -7.2, -1.9, 3.4, 8.7, 14.0]
    left_cols = [-26.2, -20.6, -15.0]
    right_cols = [15.0, 20.6, 26.2]

    idx = 1

    def add_table(wx: float, wz: float, cap: int, zone: str, warmth: int, stage: int, acc: bool, route: bool) -> None:
        nonlocal idx
        tables.append({
            "table_id": f"tbl_{idx:03d}",
            "event_id": event_id,
            "label": f"Table {idx}",
            "capacity": cap,
            "zone": zone,
            "position": {"x": wx, "y": wz},
            "attributes": {
                "accessible": acc,
                "clear_route": route,
                "warmth_score": warmth,
                "stage_visibility_score": stage,
                "near_window": zone == "near_window",
                "near_entrance": zone == "near_entrance",
            },
            "active": True,
        })
        idx += 1

    # 1. Left Wing: 18 tables -> heated_centre (5/5 warmth, 144 seats)
    for r_i, wz in enumerate(wing_rows):
        for c_i, wx in enumerate(left_cols):
            # Tables closest to the accessible corridor (col 2, wx=-15.0) + row 0-3 are wheelchair accessible
            is_acc = (c_i == 2) or (r_i in (1, 2) and c_i == 1)
            add_table(wx, wz, 8, "heated_centre", 5, max(2, 5 - r_i // 2), is_acc, is_acc)

    # 2. Center Wing: 14 tables -> warm_inner (4/5 warmth, 140 seats)
    add_table(-7.8, -0.2, 10, "warm_inner", 4, 5, True, True)
    add_table(7.8, -0.2, 10, "warm_inner", 4, 5, True, True)
    for r_i, cz in enumerate((4.8, 9.8, 14.8)):
        for cx in (-7.8, -4.0, 4.0, 7.8):
            is_acc = r_i == 0 and abs(cx) == 7.8
            add_table(cx, cz, 10, "warm_inner", 4, 4 - (r_i // 2), is_acc, is_acc)

    # 3. Right Wing: 18 tables -> top 10 near_window (2/5), bottom 8 near_entrance (1/5)
    right_coords = [(wx, wz) for wz in wing_rows for wx in right_cols]
    for i, (wx, wz) in enumerate(right_coords):
        if i < 10:
            is_acc = wx == 15.0 and i < 6
            add_table(wx, wz, 8, "near_window", 2, 3, is_acc, is_acc)
        else:
            is_acc = False
            add_table(wx, wz, 10, "near_entrance", 1, 2, is_acc, is_acc)

    return tables


def generate_winter_wedding_scenario(seed: int = 42, guest_count: int = 400) -> dict[str, Any]:
    """Generate a deterministic winter wedding problem with 50 tables and N guests."""
    rng = random.Random(seed)
    event_id = "evt_winter_2026"
    tables = _build_50_table_specs(event_id)

    guests: list[dict[str, Any]] = [
        {
            "guest_id": "gst_001",
            "event_id": event_id,
            "name": "Dada Ji (Grandfather)",
            "group_id": "family_01",
            "accessibility": {"requires_accessible_table": True, "requires_clear_route": True},
            "preferences": {"warmth": "high", "stage_visibility": "high"},
            "relationships": {"must_sit_with": ["gst_002"], "cannot_sit_with": [], "prefer_near": ["gst_003"]},
            "locked_table_id": None,
            "active": True,
        },
        {
            "guest_id": "gst_002",
            "event_id": event_id,
            "name": "Dadi Ji (Grandmother)",
            "group_id": "family_01",
            "accessibility": {"requires_accessible_table": True, "requires_clear_route": True},
            "preferences": {"warmth": "high", "stage_visibility": "high"},
            "relationships": {"must_sit_with": ["gst_001"], "cannot_sit_with": [], "prefer_near": ["gst_003"]},
            "locked_table_id": None,
            "active": True,
        },
        {
            "guest_id": "gst_003",
            "event_id": event_id,
            "name": "Nana Ji",
            "group_id": "family_02",
            "accessibility": {"requires_accessible_table": True, "requires_clear_route": True},
            "preferences": {"warmth": "high", "stage_visibility": "high"},
            "relationships": {"must_sit_with": ["gst_004"], "cannot_sit_with": [], "prefer_near": ["gst_001"]},
            "locked_table_id": None,
            "active": True,
        },
        {
            "guest_id": "gst_004",
            "event_id": event_id,
            "name": "Nani Ji",
            "group_id": "family_02",
            "accessibility": {"requires_accessible_table": True, "requires_clear_route": True},
            "preferences": {"warmth": "high", "stage_visibility": "high"},
            "relationships": {"must_sit_with": ["gst_003"], "cannot_sit_with": [], "prefer_near": []},
            "locked_table_id": None,
            "active": True,
        },
        {
            "guest_id": "gst_005",
            "event_id": event_id,
            "name": "Uncle Raj",
            "group_id": "family_03",
            "accessibility": {"requires_accessible_table": False, "requires_clear_route": False},
            "preferences": {"warmth": "high", "stage_visibility": "medium"},
            "relationships": {"must_sit_with": [], "cannot_sit_with": ["gst_006"], "prefer_near": []},
            "locked_table_id": None,
            "active": True,
        },
        {
            "guest_id": "gst_006",
            "event_id": event_id,
            "name": "Uncle Dev",
            "group_id": "family_04",
            "accessibility": {"requires_accessible_table": False, "requires_clear_route": False},
            "preferences": {"warmth": "high", "stage_visibility": "medium"},
            "relationships": {"must_sit_with": [], "cannot_sit_with": ["gst_005"], "prefer_near": []},
            "locked_table_id": None,
            "active": True,
        },
    ]

    first_names = ["Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Ananya", "Diya", "Isha", "Kavya", "Meera", "Rohan", "Priya", "Kabir", "Neha", "Siddharth", "Pooja"]
    last_names = ["Sharma", "Kapoor", "Verma", "Malhotra", "Mehta", "Patel", "Joshi", "Nair", "Reddy", "Bhatia"]

    # Assign nuclear families of 3, 4, or 5 members with consistent warmth & must_share_table
    family_warmth: dict[str, str] = {}
    family_members: dict[str, list[str]] = {}
    fam_num = 5
    idx = 7
    while idx <= guest_count:
        fam_size = rng.choice([3, 4, 5])
        fam_size = min(fam_size, guest_count - idx + 1)
        group_id = f"family_{fam_num:02d}"
        r = rng.random()
        warmth = "high" if r < 0.30 else ("medium" if r < 0.72 else "low")
        family_warmth[group_id] = warmth
        family_members[group_id] = []

        for offset in range(fam_size):
            cur_idx = idx + offset
            gid = f"gst_{cur_idx:03d}"
            needs_wheelchair = (cur_idx % 33 == 0)
            needs_route = needs_wheelchair or (cur_idx % 24 == 0)
            stage_vis = "high" if rng.random() < 0.35 else ("medium" if rng.random() < 0.6 else "low")

            guests.append({
                "guest_id": gid,
                "event_id": event_id,
                "name": f"{rng.choice(first_names)} {rng.choice(last_names)} #{cur_idx}",
                "group_id": group_id,
                "accessibility": {
                    "requires_accessible_table": needs_wheelchair,
                    "requires_clear_route": needs_route,
                },
                "preferences": {
                    "warmth": warmth,
                    "stage_visibility": stage_vis,
                },
                "relationships": {
                    "must_sit_with": [],
                    "cannot_sit_with": [],
                    "prefer_near": [],
                },
                "locked_table_id": None,
                "active": True,
            })
            family_members[group_id].append(gid)

        idx += fam_size
        fam_num += 1

    # Link each nuclear family so family members stay together at the same table
    for members in family_members.values():
        if len(members) > 1:
            anchor = members[0]
            for m in members[1:]:
                g_anchor = guests[int(anchor.split("_")[1]) - 1]
                g_m = guests[int(m.split("_")[1]) - 1]
                g_anchor["relationships"]["must_sit_with"].append(m)
                g_m["relationships"]["must_sit_with"].append(anchor)

    constraints: list[dict[str, Any]] = [
        {
            "constraint_id": "con_001",
            "event_id": event_id,
            "type": "cannot_share_table",
            "guest_ids": ["gst_005", "gst_006"],
            "priority": "hard",
            "source": "manual",
            "enabled": True,
        },
        {
            "constraint_id": "con_002",
            "event_id": event_id,
            "type": "avoid_zone",
            "guest_ids": ["gst_001", "gst_002", "gst_003", "gst_004"],
            "zone": "near_window",
            "priority": "hard",
            "source": "manual",
            "enabled": True,
        },
        {
            "constraint_id": "con_003",
            "event_id": event_id,
            "type": "avoid_zone",
            "guest_ids": ["gst_001", "gst_002", "gst_003", "gst_004"],
            "zone": "near_entrance",
            "priority": "hard",
            "source": "manual",
            "enabled": True,
        },
    ]

    con_idx = 4
    for idx in range(15, guest_count - 20, 29):
        g1 = guests[idx]["guest_id"]
        g2 = guests[idx + 7]["guest_id"]
        constraints.append({
            "constraint_id": f"con_{con_idx:03d}",
            "event_id": event_id,
            "type": "cannot_share_table",
            "guest_ids": [g1, g2],
            "priority": "hard",
            "source": "imported",
            "enabled": True,
        })
        con_idx += 1

    for idx in range(20, guest_count - 15, 21):
        g1 = guests[idx]["guest_id"]
        g2 = guests[idx + 3]["guest_id"]
        constraints.append({
            "constraint_id": f"con_{con_idx:03d}",
            "event_id": event_id,
            "type": "prefer_near",
            "guest_ids": [g1, g2],
            "priority": "soft",
            "source": "imported",
            "enabled": True,
        })
        con_idx += 1

    return {
        "event_id": event_id,
        "name": "Winter Shaadi — 400 Guests",
        "guests": guests,
        "tables": tables,
        "constraints": constraints,
        "options": {"time_limit_seconds": 10.0, "num_search_workers": 4},
    }


def write_datasets(out_dir: Path) -> None:
    scenario = generate_winter_wedding_scenario(seed=42, guest_count=400)
    (out_dir / "winter_wedding_400.json").write_text(json.dumps(scenario, indent=2))
    (out_dir / "sample-venue.json").write_text(json.dumps({"tables": scenario["tables"]}, indent=2))

    csv_path = out_dir / "sample-guests.csv"
    with csv_path.open("w", newline="") as f:
        writer = csv.DictWriter(
            f,
            fieldnames=[
                "guest_id",
                "name",
                "group_id",
                "requires_accessible_table",
                "requires_clear_route",
                "warmth",
                "stage_visibility",
                "must_sit_with",
                "cannot_sit_with",
                "prefer_near",
            ],
        )
        writer.writeheader()
        for g in scenario["guests"]:
            writer.writerow({
                "guest_id": g["guest_id"],
                "name": g["name"],
                "group_id": g["group_id"],
                "requires_accessible_table": g["accessibility"]["requires_accessible_table"],
                "requires_clear_route": g["accessibility"]["requires_clear_route"],
                "warmth": g["preferences"]["warmth"],
                "stage_visibility": g["preferences"]["stage_visibility"],
                "must_sit_with": ";".join(g["relationships"]["must_sit_with"]),
                "cannot_sit_with": ";".join(g["relationships"]["cannot_sit_with"]),
                "prefer_near": ";".join(g["relationships"]["prefer_near"]),
            })


if __name__ == "__main__":
    write_datasets(Path(__file__).resolve().parent)
    print("Generated aligned winter_wedding_400.json, sample-venue.json, and sample-guests.csv")
