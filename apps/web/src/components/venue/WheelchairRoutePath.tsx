"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { useExperienceStore } from "@/stores/experienceStore";
import { usePlanningStore } from "@/stores/planningStore";
import { buildAccessRoutes } from "@/lib/accessRoute";

/** Build a flat ground-hugging ribbon geometry with uniform UVs along a curve. */
function buildFlatRibbonGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  width: number,
  y: number,
  segments = 150
): THREE.BufferGeometry {
  const pts = curve.getSpacedPoints(segments);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const halfW = width / 2;
  let accumLen = 0;

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (i > 0) {
      accumLen += p.distanceTo(pts[i - 1]);
    }
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;

    positions.push(p.x + nx * halfW, p.y + y, p.z + nz * halfW);
    positions.push(p.x - nx * halfW, p.y + y, p.z - nz * halfW);

    const u = accumLen / 1.1;
    uvs.push(u, 0);
    uvs.push(u, 1);

    if (i < pts.length - 1) {
      const base = i * 2;
      indices.push(base, base + 2, base + 1);
      indices.push(base + 1, base + 2, base + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Crisp Google-Maps style blue route texture with clean white directional arrows. */
function createMapsArrowTexture(fillHex = "#1A73E8"): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = fillHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 6.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(46, 17);
  ctx.lineTo(74, 32);
  ctx.lineTo(46, 47);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Classic Maps blue location dot with soft pulsing accuracy halo. */
function MapsLocationDot({ position }: { position: [number, number, number] }) {
  const haloRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!haloRef.current) return;
    const t = (clock.elapsedTime * 0.65) % 1;
    const s = 0.8 + t * 0.9;
    haloRef.current.scale.set(s, s, 1);
    const mat = haloRef.current.material as THREE.MeshBasicMaterial;
    mat.opacity = (1 - t) * 0.35;
  });

  return (
    <group position={position}>
      {/* Pulsing accuracy halo (drawn beneath the crisp white border) */}
      <mesh ref={haloRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]} renderOrder={8}>
        <circleGeometry args={[0.75, 32]} />
        <meshBasicMaterial
          color="#3B82F6"
          transparent
          opacity={0.28}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-6}
        />
      </mesh>
      {/* Subtle outer shadow rim so the white border pops against white marble */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]} renderOrder={9}>
        <circleGeometry args={[0.44, 32]} />
        <meshBasicMaterial
          color="#0F172A"
          transparent
          opacity={0.35}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-6}
        />
      </mesh>
      {/* Crisp pure-white border ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0]} renderOrder={10}>
        <circleGeometry args={[0.39, 32]} />
        <meshBasicMaterial color="#FFFFFF" polygonOffset polygonOffsetFactor={-7} />
      </mesh>
      {/* Solid Maps blue center dot */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0]} renderOrder={11}>
        <circleGeometry args={[0.27, 32]} />
        <meshBasicMaterial color="#1A73E8" polygonOffset polygonOffsetFactor={-8} />
      </mesh>
    </group>
  );
}

/**
 * Renders Google-Maps-style flat, bordered navigation routes on the floor
 * with a live moving location dot synced to turn-by-turn 3D navigation.
 */
export function WheelchairRoutePath() {
  const venueMode = useExperienceStore((s) => s.venueMode);
  const activeAccessGuestId = useExperienceStore((s) => s.activeAccessGuestId);
  const navTarget = useExperienceStore((s) => s.navTarget);
  const navProgress = useExperienceStore((s) => s.navProgress);

  const guests = usePlanningStore((s) => s.guests);
  const tables = usePlanningStore((s) => s.tables);
  const assignments = usePlanningStore((s) => s.assignments);

  const primaryTex = useMemo(() => createMapsArrowTexture("#1A73E8"), []);
  const secondaryTex = useMemo(() => createMapsArrowTexture("#60A5FA"), []);

  const routeData = useMemo(() => {
    const built = buildAccessRoutes({
      activeAccessGuestId,
      guests,
      tables,
      assignments,
    });
    return {
      ...built,
      entranceCasingGeo: buildFlatRibbonGeometry(built.toEntranceCurve, 0.48, 0.105, 150),
      entranceFillGeo: buildFlatRibbonGeometry(built.toEntranceCurve, 0.32, 0.12, 150),
      stageCasingGeo: buildFlatRibbonGeometry(built.toStageCurve, 0.48, 0.102, 150),
      stageFillGeo: buildFlatRibbonGeometry(built.toStageCurve, 0.32, 0.118, 150),
    };
  }, [activeAccessGuestId, guests, tables, assignments]);

  useFrame((_, delta) => {
    if (primaryTex) primaryTex.offset.x -= delta * 0.75;
    if (secondaryTex) secondaryTex.offset.x -= delta * 0.75;
  });

  if (venueMode !== "accessibility" && !activeAccessGuestId) return null;

  const isStageOrReturn = navTarget === "stage" || navTarget === "return";
  const activeCurve =
    navTarget === "stage"
      ? routeData.toStageCurve
      : navTarget === "return"
        ? routeData.toReturnCurve
        : routeData.toEntranceCurve;
  const dotPt = activeCurve.getPointAt(Math.min(1, Math.max(0, navProgress)));
  const dotPos: [number, number, number] = [dotPt.x, dotPt.y + 0.13, dotPt.z];

  return (
    <group>
      {/* Entrance Route */}
      <mesh geometry={routeData.entranceCasingGeo}>
        <meshBasicMaterial
          color="#FFFFFF"
          transparent={isStageOrReturn}
          opacity={isStageOrReturn ? 0.45 : 1}
          side={THREE.DoubleSide}
          polygonOffset
          polygonOffsetFactor={-4}
        />
      </mesh>
      <mesh geometry={routeData.entranceFillGeo}>
        <meshBasicMaterial
          map={(!isStageOrReturn ? primaryTex : secondaryTex) ?? undefined}
          color="#FFFFFF"
          transparent={isStageOrReturn}
          opacity={isStageOrReturn ? 0.45 : 1}
          side={THREE.DoubleSide}
          polygonOffset
          polygonOffsetFactor={-5}
        />
      </mesh>

      {/* Mandap Stage / Return Route */}
      <mesh geometry={routeData.stageCasingGeo}>
        <meshBasicMaterial
          color="#FFFFFF"
          transparent={!isStageOrReturn}
          opacity={isStageOrReturn ? 1 : 0.45}
          side={THREE.DoubleSide}
          polygonOffset
          polygonOffsetFactor={-4}
        />
      </mesh>
      <mesh geometry={routeData.stageFillGeo}>
        <meshBasicMaterial
          map={(isStageOrReturn ? primaryTex : secondaryTex) ?? undefined}
          color="#FFFFFF"
          transparent={!isStageOrReturn}
          opacity={isStageOrReturn ? 1 : 0.45}
          side={THREE.DoubleSide}
          polygonOffset
          polygonOffsetFactor={-5}
        />
      </mesh>

      {/* Live Maps Blue Location Dot */}
      <MapsLocationDot position={dotPos} />

      {/* Origin & Destination Markers */}
      <Html position={[routeData.seatPos[0], 1.15, routeData.seatPos[2]]} center style={{ pointerEvents: "none" }}>
        <div className="px-3 py-1 rounded-full bg-white text-zinc-900 text-xs font-bold whitespace-nowrap shadow-[0_4px_14px_rgba(0,0,0,0.5)] flex items-center gap-1.5 border border-zinc-200">
          <span className="w-2.5 h-2.5 rounded-full bg-[#1A73E8]" />
          <span>{routeData.guest ? routeData.guest.name : "Main Entrance"}</span>
        </div>
      </Html>

      <Html position={[-2.8, 1.45, -13.8]} center style={{ pointerEvents: "none" }}>
        <div className="px-3 py-1 rounded-full bg-zinc-950/95 text-white text-xs font-semibold whitespace-nowrap shadow-[0_4px_14px_rgba(0,0,0,0.55)] border border-white/20 flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
          <span>Mandap Stage · {routeData.stageDistM}m</span>
        </div>
      </Html>

      <Html position={[0, 1.05, 22.6]} center style={{ pointerEvents: "none" }}>
        <div className="px-3 py-1 rounded-full bg-zinc-950/95 text-white text-xs font-semibold whitespace-nowrap shadow-[0_4px_14px_rgba(0,0,0,0.55)] border border-white/20 flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
          <span>Main Exit · {routeData.entranceDistM}m</span>
        </div>
      </Html>
    </group>
  );
}
