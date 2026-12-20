"use client";

import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { Accessibility, Lock } from "lucide-react";
import type { Assignment, Guest, VenueTable } from "@/types/milaap";
import { tableToWorldPosition } from "@/lib/venueCoords";
import { useExperienceStore } from "@/stores/experienceStore";
import { usePlanningStore } from "@/stores/planningStore";
import { useDialogueStore } from "@/stores/dialogueStore";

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
  const inspectHintDismissed = useExperienceStore((s) => s.inspectHintDismissed);
  const dismissInspectHint = useExperienceStore((s) => s.dismissInspectHint);
  const planVersion = usePlanningStore((s) => s.planVersion);
  const dialogueActive = useDialogueStore((s) => s.active);

  const pulseRingRef = useRef<THREE.Mesh>(null);

  const isSelected = selectedTableId === table.table_id;
  const worldPos = useMemo(() => tableToWorldPosition(table), [table]);
  const isHintTargetTable =
    Math.abs(worldPos[0] + 20.6) < 0.3 && Math.abs(worldPos[2] + 7.2) < 0.3;
  const showTableHint =
    isHintTargetTable &&
    planVersion > 0 &&
    !dialogueActive &&
    cameraMode !== "inspection" &&
    venueMode !== "accessibility" &&
    !inspectHintDismissed;

  useFrame(({ clock }) => {
    if (!showTableHint || !pulseRingRef.current) return;
    const t = (clock.elapsedTime * 0.75) % 1;
    const s = 1 + t * 0.95;
    pulseRingRef.current.scale.set(s, s, 1);
    const mat = pulseRingRef.current.material as THREE.MeshBasicMaterial;
    mat.opacity = (1 - t) * 0.8;
  });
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
        const isAcc = Boolean(
          guest?.accessibility?.requires_accessible_table ||
            guest?.accessibility?.requires_clear_route
        );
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
            {isLocked && (
              <span className="inline-flex items-center justify-center rounded bg-amber-300/15 p-0.5 text-amber-300 shrink-0">
                <Lock className="w-3.5 h-3.5" />
              </span>
            )}
            {isAcc && (
              <span className="inline-flex items-center justify-center rounded bg-sky-400/20 p-0.5 text-sky-300 shrink-0">
                <Accessibility className="w-3.5 h-3.5" />
              </span>
            )}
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

      {/* Repeating Left-Side Pointer Hint on a Left-Wing Table */}
      {showTableHint && (
        <>
          <mesh ref={pulseRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
            <ringGeometry args={[1.65, 1.92, 32]} />
            <meshBasicMaterial color="#FCD34D" transparent opacity={0.8} depthWrite={false} />
          </mesh>
          <Html position={[0, 2.2, 0]} center style={{ pointerEvents: "auto" }}>
            <div className="flex flex-col items-center animate-bounce select-none">
              <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-amber-300 text-zinc-950 text-xs font-bold whitespace-nowrap shadow-[0_10px_30px_rgba(0,0,0,0.6)] border border-amber-100">
                <span>Click any table to inspect 3D view</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    dismissInspectHint();
                  }}
                  aria-label="Dismiss table inspect hint"
                  className="ml-0.5 px-1 rounded hover:bg-zinc-950/15 text-zinc-900 font-bold leading-none"
                >
                  ×
                </button>
              </div>
              <span className="w-3 h-3 rotate-45 bg-amber-300 -mt-1.5 border-r border-b border-amber-100/60" />
            </div>
          </Html>
        </>
      )}
    </group>
  );
}
