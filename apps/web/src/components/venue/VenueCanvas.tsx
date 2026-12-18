"use client";

import { Suspense, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { usePlanningStore } from "@/stores/planningStore";
import type { Assignment, Guest } from "@/types/milaap";
import { VenueEnvironment } from "./VenueEnvironment";
import { TableGroup } from "./TableGroup";
import { InstancedBallroom } from "./InstancedBallroom";
import { VenueCamera } from "./VenueCamera";
import { WheelchairRoutePath } from "./WheelchairRoutePath";

export function VenueCanvas() {
  const tables = usePlanningStore((s) => s.tables);
  const guests = usePlanningStore((s) => s.guests);
  const assignments = usePlanningStore((s) => s.assignments);
  const highlightedTableIds = usePlanningStore((s) => s.highlightedTableIds);

  const guestMap = useMemo(() => {
    const map = new Map<string, Guest>();
    for (const g of guests) map.set(g.guest_id, g);
    return map;
  }, [guests]);

  const assignmentsByTable = useMemo(() => {
    const map = new Map<string, Assignment[]>();
    for (const a of assignments) {
      const list = map.get(a.table_id) ?? [];
      list.push(a);
      map.set(a.table_id, list);
    }
    return map;
  }, [assignments]);

  const highlightSet = useMemo(() => new Set(highlightedTableIds), [highlightedTableIds]);

  return (
    <div className="fixed inset-0 z-0 bg-[#171315]">
      <Canvas
        shadows
        dpr={[1, 1.5]}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
        camera={{ position: [0, 68, 0.01], fov: 44, near: 0.5, far: 200 }}
      >
        <color attach="background" args={["#141013"]} />
        <fog attach="fog" args={["#141013", 38, 120]} />

        {/* Procedural IBL Environment for realistic marble, gold, and crystal reflections */}
        <Environment resolution={256} frames={1}>
          <Lightformer
            form="rect"
            intensity={2.8}
            color="#FFF2D8"
            scale={[34, 22, 1]}
            position={[0, 12, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={2.0}
            color="#D7E8F8"
            scale={[20, 8, 1]}
            position={[30, 5, 0]}
            rotation={[0, -Math.PI / 2, 0]}
          />
          <Lightformer
            form="ring"
            intensity={3.5}
            color="#FFE09C"
            scale={8}
            position={[0, 8, -3]}
            rotation={[Math.PI / 2, 0, 0]}
          />
        </Environment>

        {/* Warm Evening Winter Wedding Lighting */}
        <ambientLight intensity={0.55} color="#FFE8C8" />
        <hemisphereLight args={["#FFE7C2", "#4A3628", 0.55]} />
        <directionalLight
          position={[26, 28, 12]}
          intensity={1.15}
          color="#FFD08E"
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-left={-35}
          shadow-camera-right={35}
          shadow-camera-top={25}
          shadow-camera-bottom={-25}
          shadow-camera-near={2}
          shadow-camera-far={90}
          shadow-bias={-0.0004}
          shadow-normalBias={0.03}
        />

        {/* Warm Chandelier, Mandap & Patio Heater Pool Lights */}
        <pointLight position={[0, 8.2, -3]} intensity={4.0} distance={48} decay={1.2} color="#FFD27D" />
        <pointLight position={[0, 7.5, -14]} intensity={3.5} distance={28} decay={1.3} color="#FFE0A3" />
        <pointLight position={[-20.5, 4.5, 1]} intensity={2.6} distance={26} decay={1.3} color="#FFB85C" />

        <VenueCamera />
        <Suspense fallback={null}>
          <VenueEnvironment />
          <WheelchairRoutePath />
          <InstancedBallroom
            tables={tables}
            assignments={assignments}
            guestMap={guestMap}
          />

          {tables
            .filter((t) => t.active)
            .map((table) => (
              <TableGroup
                key={table.table_id}
                table={table}
                assignments={assignmentsByTable.get(table.table_id) ?? []}
                guestMap={guestMap}
                isHighlighted={highlightSet.has(table.table_id)}
              />
            ))}
        </Suspense>
      </Canvas>
    </div>
  );
}
