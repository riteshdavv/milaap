"use client";

import { useMemo, useState } from "react";
import { Html } from "@react-three/drei";
import type { Assignment, Guest, VenueTable } from "@/types/milaap";
import { tableToWorldPosition } from "@/lib/venueCoords";
import { useExperienceStore } from "@/stores/experienceStore";

type Props = {
  table: VenueTable;
  assignments: Assignment[];
  guestMap: Map<string, Guest>;
  isHighlighted: boolean;
};

/** Lightweight per-table interaction hitbox, floor status ring, and 3D place cards. */
export function TableGroup({ table, assignments, guestMap, isHighlighted }: Props) {
  const [hovered, setHovered] = useState(false);
  const selectedTableId = useExperienceStore((s) => s.selectedTableId);
  const cameraMode = useExperienceStore((s) => s.cameraMode);
  const venueMode = useExperienceStore((s) => s.venueMode);
  const isTransitioning = useExperienceStore((s) => s.isTransitioning);
  const scene = useExperienceStore((s) => s.scene);
  const inspectTable = useExperienceStore((s) => s.inspectTable);

  const isSelected = selectedTableId === table.table_id;
  const worldPos = useMemo(() => tableToWorldPosition(table), [table]);
  const occupiedCount = assignments.length;

  const ringColor = isSelected
    ? "#D9B982"
    : isHighlighted
      ? "#A85D53"
      : hovered
        ? "#F5EBDD"
        : venueMode === "accessibility"
          ? table.attributes.accessible
            ? "#7795B5"
            : "#3A333C"
          : venueMode === "winter"
            ? table.zone === "heated_centre"
              ? "#D9B982"
              : table.zone === "warm_inner"
                ? "#6E927D"
                : table.zone === "near_window"
                  ? "#7795B5"
                  : "#A85D53"
            : venueMode === "normal"
              ? "#D9B982"
              : occupiedCount > 0
                ? "#6E927D"
                : table.attributes.accessible
                  ? "#7795B5"
                  : "#5A4D43";

  const seatLabels = useMemo(() => {
    if (!isSelected || cameraMode !== "inspection") return [];
    const n = table.capacity;
    const radius = 1.44;
    const bySeat = new Map<number, Guest | undefined>();
    for (const a of assignments) {
      bySeat.set(a.seat_number, guestMap.get(a.guest_id));
    }
    return Array.from({ length: n }, (_, i) => {
      const seatNumber = i + 1;
      const angle = (2 * Math.PI * i) / n;
      return {
        seatNumber,
        x: radius * Math.cos(angle),
        y: 0.90,
        z: radius * Math.sin(angle),
        rotY: Math.PI / 2 - angle,
        guest: bySeat.get(seatNumber),
      };
    });
  }, [isSelected, cameraMode, table.capacity, assignments, guestMap]);

  const handleClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    if (isTransitioning || scene === "opening" || scene === "intro") return;
    inspectTable(table.table_id);
  };

  return (
    <group position={worldPos}>
      {/* Floor Status Halo */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
        <ringGeometry args={[1.42, 1.54, 24]} />
        <meshBasicMaterial
          color={ringColor}
          transparent
          opacity={
            isSelected || hovered || isHighlighted
              ? 0.95
              : venueMode === "normal"
                ? 0.15
                : 0.55
          }
          depthWrite={false}
        />
      </mesh>

      {/* Invisible Raycast Hitbox */}
      <mesh
        position={[0, 0.45, 0]}
        onClick={handleClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = "auto";
        }}
      >
        <cylinderGeometry args={[1.3, 1.3, 0.9, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Overhead Hover / Highlight Pill */}
      {(hovered || isHighlighted) && !isSelected && (
        <Html position={[0, 1.25, 0]} center style={{ pointerEvents: "none" }}>
          <div
            className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap border backdrop-blur-md shadow-lg ${isHighlighted
              ? "bg-rose-950/90 text-rose-100 border-rose-400/40"
              : "bg-zinc-950/90 text-zinc-100 border-white/15"
              }`}
          >
            {table.label} · <span className="tabular-nums text-zinc-400">{occupiedCount}/{table.capacity}</span>
          </div>
        </Html>
      )}

      {/* 3D Chair-Back Place Cards for the inspected table */}
      {seatLabels.map(({ seatNumber, x, y, z, rotY, guest }) => {
        const isLate = guest?.group_id?.startsWith("family_late_rsvp");
        const isLocked = Boolean(guest?.locked_table_id);
        const isAcc = Boolean(guest?.accessibility?.requires_accessible_table);
        const borderClass = !guest
          ? "border-zinc-500/70"
          : isLate
          ? "border-rose-400/80"
          : isLocked
          ? "border-amber-300/80"
          : isAcc
          ? "border-sky-400/75"
          : "border-amber-200/40";

        const cardContent = (
          <div
            className={`px-2.5 py-1.5 rounded-md bg-[#09090B] border-2 ${borderClass} ${
              guest ? "text-white" : "text-zinc-300"
            } text-sm leading-snug shadow-xl whitespace-nowrap flex items-center gap-1.5`}
            style={{ backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}
          >
            <span
              className={`${
                guest ? "text-amber-300" : "text-zinc-400"
              } font-bold tabular-nums`}
            >
              #{seatNumber}
            </span>
            <span className="max-w-[155px] truncate font-semibold tracking-tight">
              {guest ? guest.name : "Open Seat"}
            </span>
            {isLocked && <span className="text-amber-300 text-xs">🔒</span>}
            {isAcc && <span className="text-sky-300 text-xs">♿</span>}
          </div>
        );

        return (
          <group key={seatNumber} position={[x, y, z]} rotation={[0, rotY, 0]}>
            {/* Outer face (visible from behind the chair) */}
            <Html
              position={[0, 0, 0.005]}
              transform
              scale={0.18}
              style={{
                pointerEvents: "none",
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
              }}
            >
              {cardContent}
            </Html>
            {/* Inner face (visible from the front of the chair / across the table) */}
            <Html
              position={[0, 0, -0.005]}
              rotation={[0, Math.PI, 0]}
              transform
              scale={0.18}
              style={{
                pointerEvents: "none",
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
              }}
            >
              {cardContent}
            </Html>
          </group>
        );
      })}
    </group>
  );
}
