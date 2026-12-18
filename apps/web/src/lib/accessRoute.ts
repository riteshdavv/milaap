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
  entranceSteps: NavStep[];
  stageSteps: NavStep[];
  returnSteps: NavStep[];
};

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
    const outX = wx + 1.75 * Math.cos(angle);
    const outZ = wz + 1.75 * Math.sin(angle);
    const aisleX = wx <= 0 ? -11.2 : 11.2;
    const aisleLabel = wx <= 0 ? "Left Clear Corridor" : "Right Clear Corridor";

    const toEntranceCurve = buildRouteCurve([
      new THREE.Vector3(seatX, 0, seatZ),
      new THREE.Vector3(outX, 0, outZ),
      new THREE.Vector3(aisleX, 0, outZ),
      new THREE.Vector3(aisleX, 0, 17.0),
      new THREE.Vector3(0, 0, 17.0),
      new THREE.Vector3(0, 0, 23.0),
    ]);

    const toStageCurve = buildRouteCurve([
      new THREE.Vector3(seatX, 0, seatZ),
      new THREE.Vector3(outX, 0, outZ),
      new THREE.Vector3(aisleX, 0, outZ),
      new THREE.Vector3(aisleX, 0, -15.5),
      new THREE.Vector3(0, 0, -15.5),
    ]);

    const toReturnCurve = buildRouteCurve([
      new THREE.Vector3(0, 0, -15.5),
      new THREE.Vector3(aisleX, 0, -15.5),
      new THREE.Vector3(aisleX, 0, outZ),
      new THREE.Vector3(outX, 0, outZ),
      new THREE.Vector3(seatX, 0, seatZ),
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
    new THREE.Vector3(0, 0, 17.0),
    new THREE.Vector3(-11.2, 0, 17.0),
    new THREE.Vector3(-11.2, 0, -15.5),
    new THREE.Vector3(0, 0, -15.5),
  ]);

  const toEntranceCurve = buildRouteCurve([
    new THREE.Vector3(0, 0, -15.5),
    new THREE.Vector3(11.2, 0, -15.5),
    new THREE.Vector3(11.2, 0, 17.0),
    new THREE.Vector3(0, 0, 17.0),
    new THREE.Vector3(0, 0, 22.5),
  ]);

  const toReturnCurve = buildRouteCurve([
    new THREE.Vector3(0, 0, -15.5),
    new THREE.Vector3(-11.2, 0, -15.5),
    new THREE.Vector3(-11.2, 0, 17.0),
    new THREE.Vector3(0, 0, 17.0),
    new THREE.Vector3(0, 0, 22.5),
  ]);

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
    stageSteps: [
      { at: 0, icon: "start", instruction: "Enter via Main Entrance Ramp" },
      { at: 0.15, icon: "left", instruction: "Follow Left Clear Corridor (1.5m wide)" },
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
