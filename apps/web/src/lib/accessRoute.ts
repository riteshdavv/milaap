import * as THREE from "three";
import type { Assignment, Guest, VenueTable } from "@/types/milaap";
import { tableToWorldPosition } from "@/lib/venueCoords";

export type NavTarget = "stage" | "return" | "entrance";

export type NavStep = {
  at: number; // progress threshold 0..1
  icon: "start" | "left" | "right" | "straight" | "arrive";
  instruction: string;
};

export type BuiltAccessRoute = {
  guest: Guest | null;
  table: VenueTable | null;
  seatPos: [number, number, number];
  toEntranceCurve: THREE.CatmullRomCurve3;
  toStageCurve: THREE.CatmullRomCurve3;
  toReturnCurve: THREE.CatmullRomCurve3;
  entranceDistM: number;
  stageDistM: number;
  returnDistM: number;
  entranceClearanceM: number;
  stageClearanceM: number;
  returnClearanceM: number;
  entranceSteps: NavStep[];
  stageSteps: NavStep[];
  returnSteps: NavStep[];
};

const TABLE_CHAIR_RADIUS = 1.55;

/** Compute real minimum corridor clearance (m) along the non-seat portion of a route. */
function computeMinClearanceM(
  curve: THREE.CatmullRomCurve3,
  tables: VenueTable[]
): number {
  if (tables.length === 0) return 1.5;
  const tablePositions = tables.map((t) => tableToWorldPosition(t));
  let minHalfClearance = Infinity;
  const samples = 40;
  for (let i = 6; i <= samples - 2; i++) {
    const pt = curve.getPointAt(i / samples);
    for (const [wx, , wz] of tablePositions) {
      const dist = Math.hypot(pt.x - wx, pt.z - wz) - TABLE_CHAIR_RADIUS;
      if (dist < minHalfClearance) {
        minHalfClearance = dist;
      }
    }
  }
  if (!Number.isFinite(minHalfClearance)) return 1.5;
  // Total corridor width between opposing table edges
  return Number(Math.max(0.9, minHalfClearance * 2).toFixed(1));
}

export function buildRouteCurve(points: THREE.Vector3[]): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.12);
}

/**
 * Builds the Google-Maps-style wheelchair routes (to Main Exit & Mandap Stage)
 * for either a specific seated guest, the first seated wheelchair guest, or
 * the default venue-wide accessible spine before solving.
 */
export function buildAccessRoutes({
  activeAccessGuestId,
  guests,
  tables,
  assignments,
}: {
  activeAccessGuestId: string | null;
  guests: Guest[];
  tables: VenueTable[];
  assignments: Assignment[];
}): BuiltAccessRoute {
  let targetGuestId = activeAccessGuestId;
  if (!targetGuestId && assignments.length > 0) {
    const assignedSet = new Set(assignments.map((a) => a.guest_id));
    const wcGuest = guests.find(
      (g) =>
        (g.accessibility.requires_clear_route || g.accessibility.requires_accessible_table) &&
        assignedSet.has(g.guest_id)
    );
    targetGuestId = wcGuest?.guest_id ?? null;
  }

  const guest = targetGuestId ? (guests.find((g) => g.guest_id === targetGuestId) ?? null) : null;
  const assign = targetGuestId ? assignments.find((a) => a.guest_id === targetGuestId) : undefined;
  const table = assign ? (tables.find((t) => t.table_id === assign.table_id) ?? null) : null;

  if (guest && assign && table) {
    const [wx, , wz] = tableToWorldPosition(table);
    const angle = (2 * Math.PI * (assign.seat_number - 1)) / table.capacity;
    const seatX = wx + 1.18 * Math.cos(angle);
    const seatZ = wz + 1.18 * Math.sin(angle);
    const outX = wx + 2.05 * Math.cos(angle);
    const outZ = wz + 2.05 * Math.sin(angle);
    const aisleX = wx <= 0 ? -11.2 : 11.2;
    const aisleLabel = wx <= 0 ? "Left Clear Corridor" : "Right Clear Corridor";

    // Only step straight to the aisle if this table is adjacent to the aisle AND the seat faces it
    const isAdjacentCol =
      Math.abs(Math.abs(wx) - 15.0) < 1.0 || Math.abs(Math.abs(wx) - 7.8) < 1.0;
    const facesAisle = Math.abs(outX - aisleX) < Math.abs(wx - aisleX);

    const exitFromSeatPts: THREE.Vector3[] = [
      new THREE.Vector3(seatX, 0, seatZ),
      new THREE.Vector3(outX, 0, outZ),
    ];

    if (isAdjacentCol && facesAisle) {
      exitFromSeatPts.push(new THREE.Vector3(aisleX, 0, outZ));
    } else {
      // Route via the open walkway between table rows so we never pass under neighboring tables
      const halfRowGap = Math.abs(wx) > 11.2 ? 2.65 : 2.3;
      const corridorZ = outZ >= wz ? wz + halfRowGap : wz - halfRowGap;
      const sideX = outX >= wx ? wx + 2.35 : wx - 2.35;
      if (Math.abs(outZ - wz) < 1.4) {
        exitFromSeatPts.push(new THREE.Vector3(sideX, 0, outZ));
        exitFromSeatPts.push(new THREE.Vector3(sideX, 0, corridorZ));
      } else {
        exitFromSeatPts.push(new THREE.Vector3(outX, 0, corridorZ));
      }
      exitFromSeatPts.push(new THREE.Vector3(aisleX, 0, corridorZ));
    }

    const toEntranceCurve = buildRouteCurve([
      ...exitFromSeatPts,
      new THREE.Vector3(aisleX, 0, 17.4),
      new THREE.Vector3(0, 0, 17.4),
      new THREE.Vector3(0, 0, 23.0),
    ]);

    const toStageCurve = buildRouteCurve([
      ...exitFromSeatPts,
      new THREE.Vector3(aisleX, 0, -10.8),
      new THREE.Vector3(-2.8, 0, -10.8),
      new THREE.Vector3(-2.8, 0.24, -12.4),
      new THREE.Vector3(-2.8, 0.48, -13.8),
    ]);

    const toReturnCurve = buildRouteCurve([
      new THREE.Vector3(-2.8, 0.48, -13.8),
      new THREE.Vector3(-2.8, 0.24, -12.4),
      new THREE.Vector3(-2.8, 0, -10.8),
      new THREE.Vector3(aisleX, 0, -10.8),
      ...[...exitFromSeatPts].reverse(),
    ]);

    return {
      guest,
      table,
      seatPos: [seatX, 0.125, seatZ],
      toEntranceCurve,
      toStageCurve,
      toReturnCurve,
      entranceDistM: Math.round(toEntranceCurve.getLength()),
      stageDistM: Math.round(toStageCurve.getLength()),
      returnDistM: Math.round(toReturnCurve.getLength()),
      entranceClearanceM: computeMinClearanceM(toEntranceCurve, tables),
      stageClearanceM: computeMinClearanceM(toStageCurve, tables),
      returnClearanceM: computeMinClearanceM(toReturnCurve, tables),
      entranceSteps: [
        { at: 0, icon: "start", instruction: `Depart ${table.label} (${guest.name})` },
        { at: 0.16, icon: wx <= 0 ? "right" : "left", instruction: `Merge onto ${aisleLabel}` },
        { at: 0.65, icon: wx <= 0 ? "left" : "right", instruction: "Turn toward Main Entrance Foyer" },
        { at: 0.94, icon: "arrive", instruction: "Arrived at Main Exit (Clear Route)" },
      ],
      stageSteps: [
        { at: 0, icon: "start", instruction: `Depart ${table.label} (${guest.name})` },
        { at: 0.16, icon: wx <= 0 ? "left" : "right", instruction: `Merge onto ${aisleLabel}` },
        { at: 0.65, icon: wx <= 0 ? "right" : "left", instruction: "Turn toward Mandap Stage" },
        { at: 0.94, icon: "arrive", instruction: "Arrived at Mandap Stage" },
      ],
      returnSteps: [
        { at: 0, icon: "start", instruction: "Depart Mandap Stage" },
        { at: 0.15, icon: wx <= 0 ? "left" : "right", instruction: `Follow ${aisleLabel} back` },
        { at: 0.78, icon: wx <= 0 ? "right" : "left", instruction: `Turn in toward ${table.label}` },
        { at: 0.94, icon: "arrive", instruction: `Back at ${table.label} (${guest.name})` },
      ],
    };
  }

  // Fallback: venue-wide accessible spine before Optimise is run
  const toStageCurve = buildRouteCurve([
    new THREE.Vector3(0, 0, 22.5),
    new THREE.Vector3(0, 0, 17.4),
    new THREE.Vector3(-11.2, 0, 17.4),
    new THREE.Vector3(-11.2, 0, -10.8),
    new THREE.Vector3(-2.8, 0, -10.8),
    new THREE.Vector3(-2.8, 0.24, -12.4),
    new THREE.Vector3(-2.8, 0.48, -13.8),
  ]);

  const toEntranceCurve = buildRouteCurve([
    new THREE.Vector3(-2.8, 0.48, -13.8),
    new THREE.Vector3(11.2, 0, -10.8),
    new THREE.Vector3(11.2, 0, 17.4),
    new THREE.Vector3(0, 0, 17.4),
    new THREE.Vector3(0, 0, 22.5),
  ]);

  const toReturnCurve = buildRouteCurve([
    new THREE.Vector3(-2.8, 0.48, -13.8),
    new THREE.Vector3(-2.8, 0.24, -12.4),
    new THREE.Vector3(-2.8, 0, -10.8),
    new THREE.Vector3(-11.2, 0, -10.8),
    new THREE.Vector3(-11.2, 0, 17.4),
    new THREE.Vector3(0, 0, 17.4),
    new THREE.Vector3(0, 0, 22.5),
  ]);

  const stageClearanceM = computeMinClearanceM(toStageCurve, tables);

  return {
    guest: null,
    table: null,
    seatPos: [0, 0.125, 22.5],
    toEntranceCurve,
    toStageCurve,
    toReturnCurve,
    entranceDistM: Math.round(toEntranceCurve.getLength()),
    stageDistM: Math.round(toStageCurve.getLength()),
    returnDistM: Math.round(toReturnCurve.getLength()),
    entranceClearanceM: computeMinClearanceM(toEntranceCurve, tables),
    stageClearanceM,
    returnClearanceM: computeMinClearanceM(toReturnCurve, tables),
    stageSteps: [
      { at: 0, icon: "start", instruction: "Enter via Main Entrance Ramp" },
      { at: 0.15, icon: "left", instruction: `Follow Left Clear Corridor (${stageClearanceM}m clear)` },
      { at: 0.78, icon: "right", instruction: "Turn toward Mandap Stage" },
      { at: 0.94, icon: "arrive", instruction: "Arrived at Mandap Stage" },
    ],
    returnSteps: [
      { at: 0, icon: "start", instruction: "Depart Mandap Stage" },
      { at: 0.15, icon: "left", instruction: "Follow Left Clear Corridor back" },
      { at: 0.78, icon: "right", instruction: "Turn toward Main Entrance" },
      { at: 0.94, icon: "arrive", instruction: "Back at Main Entrance" },
    ],
    entranceSteps: [
      { at: 0, icon: "start", instruction: "Depart Mandap Stage" },
      { at: 0.2, icon: "right", instruction: "Follow Right Clear Corridor" },
      { at: 0.8, icon: "right", instruction: "Turn toward Main Exit" },
      { at: 0.94, icon: "arrive", instruction: "Arrived at Main Exit" },
    ],
  };
}
