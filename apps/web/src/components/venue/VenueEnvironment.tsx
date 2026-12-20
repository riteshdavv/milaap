"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html, MeshReflectorMaterial } from "@react-three/drei";
import * as THREE from "three";
import { useExperienceStore } from "@/stores/experienceStore";
import {
  createCarpetTexture,
  createGoldJaliTexture,
  createMarbleTexture,
  createWoodFloorTexture,
} from "@/lib/ballroomTextures";
import {
  BlenderBuffetStation,
  BlenderChandelier,
  BlenderEntranceArch,
  BlenderMandapStage,
  BlenderPatioHeater,
} from "./BallroomModels";

function FairyLightParticles() {
  const ref = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const count = 220;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 58;
      arr[i * 3 + 1] = 1.6 + Math.random() * 6.8;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 36;
    }
    return arr;
  }, []);

  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.rotation.y = Math.sin(clock.elapsedTime * 0.08) * 0.03;
    }
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={positions.length / 3}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.16}
        color="#FFE29E"
        transparent
        opacity={0.85}
        sizeAttenuation
        depthWrite={false}
      />
    </points>
  );
}

function FairyLightCanopy() {
  const bulbPositions = useMemo(() => {
    const pts: [number, number, number][] = [];
    const spans: { z: number; xSpan: number; sag: number }[] = [
      { z: -12, xSpan: 22, sag: 1.3 },
      { z: -6, xSpan: 24, sag: 1.5 },
      { z: 0, xSpan: 24, sag: 1.6 },
      { z: 6, xSpan: 24, sag: 1.5 },
      { z: 12, xSpan: 22, sag: 1.3 },
    ];
    for (const span of spans) {
      const steps = 16;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = (t - 0.5) * span.xSpan;
        const curve = 4 * t * (1 - t);
        const y = 8.6 - curve * span.sag;
        pts.push([x, y, span.z]);
      }
    }
    return pts;
  }, []);

  return (
    <group>
      {bulbPositions.map((pos, idx) => (
        <mesh key={`canopy-bulb-${idx}`} position={pos}>
          <sphereGeometry args={[0.065, 6, 6]} />
          <meshBasicMaterial color="#FFE4A3" />
        </mesh>
      ))}
    </group>
  );
}

function AisleCandleLantern({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Brass Pedestal Base */}
      <mesh position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.16, 0.2, 0.12, 10]} />
        <meshStandardMaterial color="#C89B54" metalness={0.85} roughness={0.25} />
      </mesh>
      {/* Warm Glowing Hurricane Candle */}
      <mesh position={[0, 0.28, 0]}>
        <cylinderGeometry args={[0.1, 0.11, 0.34, 10]} />
        <meshBasicMaterial color="#FFE29A" />
      </mesh>
      {/* Soft Floor Amber Halo */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}>
        <circleGeometry args={[0.55, 14]} />
        <meshBasicMaterial color="#F59E0B" transparent opacity={0.14} depthWrite={false} />
      </mesh>
    </group>
  );
}

function MandapRamp({ position }: { position: [number, number, number] }) {
  // Gentle 1:6 slope rising from y=0 (front, z=+1.4) up to y=0.44 (stage deck, z=-1.4)
  const length = 2.8;
  const height = 0.44;
  const slopeAngle = Math.atan2(height, length);
  const slopeLen = Math.hypot(length, height);

  return (
    <group position={position}>
      {/* Solid marble ramp wedge base */}
      <mesh position={[0, height / 2, 0]} rotation={[slopeAngle, 0, 0]} receiveShadow castShadow>
        <boxGeometry args={[1.6, 0.08, slopeLen]} />
        <meshStandardMaterial color="#EFE6D8" roughness={0.35} metalness={0.08} />
      </mesh>
      {/* Crimson velvet non-slip runner strip */}
      <mesh position={[0, height / 2 + 0.044, 0]} rotation={[slopeAngle, 0, 0]} receiveShadow>
        <boxGeometry args={[1.22, 0.015, slopeLen - 0.06]} />
        <meshStandardMaterial color="#8B2635" roughness={0.85} />
      </mesh>
      {/* Brass handrails on both sides */}
      {[-0.78, 0.78].map((rx) => (
        <group key={`ramp-rail-${rx}`} position={[rx, 0, 0]}>
          {/* Front & rear posts */}
          <mesh position={[0, 0.36, 1.25]}>
            <cylinderGeometry args={[0.03, 0.035, 0.72, 8]} />
            <meshStandardMaterial color="#D4AF6A" metalness={0.85} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0.58, -1.25]}>
            <cylinderGeometry args={[0.03, 0.035, 1.16, 8]} />
            <meshStandardMaterial color="#D4AF6A" metalness={0.85} roughness={0.22} />
          </mesh>
          {/* Sloped top handrail bar */}
          <mesh position={[0, 0.72 + height / 2, 0]} rotation={[slopeAngle, 0, 0]}>
            <boxGeometry args={[0.05, 0.04, slopeLen]} />
            <meshStandardMaterial color="#D4AF6A" metalness={0.85} roughness={0.22} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function FloralUrn({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Fluted Brass Pedestal */}
      <mesh position={[0, 0.45, 0]} castShadow>
        <cylinderGeometry args={[0.26, 0.34, 0.9, 12]} />
        <meshStandardMaterial color="#D4AF6A" metalness={0.82} roughness={0.26} />
      </mesh>
      {/* Urn Bowl */}
      <mesh position={[0, 0.98, 0]} castShadow>
        <cylinderGeometry args={[0.45, 0.22, 0.28, 12]} />
        <meshStandardMaterial color="#C89B54" metalness={0.85} roughness={0.24} />
      </mesh>
      {/* Marigold & Crimson Rose Floral Mound */}
      <mesh position={[0, 1.24, 0]}>
        <sphereGeometry args={[0.44, 12, 10]} />
        <meshStandardMaterial color="#F59E0B" roughness={0.75} />
      </mesh>
      <mesh position={[-0.22, 1.18, 0.2]}>
        <sphereGeometry args={[0.24, 10, 8]} />
        <meshStandardMaterial color="#B91C1C" roughness={0.72} />
      </mesh>
      <mesh position={[0.24, 1.2, -0.18]}>
        <sphereGeometry args={[0.23, 10, 8]} />
        <meshStandardMaterial color="#FB923C" roughness={0.72} />
      </mesh>
      <mesh position={[0.16, 1.38, 0.16]}>
        <sphereGeometry args={[0.2, 10, 8]} />
        <meshStandardMaterial color="#FDE68A" roughness={0.7} />
      </mesh>
    </group>
  );
}

function WallSconce({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh>
        <boxGeometry args={[0.18, 0.45, 0.12]} />
        <meshStandardMaterial color="#D9B982" metalness={0.85} roughness={0.22} />
      </mesh>
      <mesh position={[0, 0.22, 0.16]}>
        <sphereGeometry args={[0.14, 10, 10]} />
        <meshBasicMaterial color="#FFE29E" />
      </mesh>
    </group>
  );
}

function BacklitWallArch({
  position,
  rotationY = 0,
  marbleTexture,
  jaliTexture,
  isJali = false,
}: {
  position: [number, number, number];
  rotationY?: number;
  marbleTexture: THREE.CanvasTexture;
  jaliTexture: THREE.CanvasTexture;
  isJali?: boolean;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Warm Golden Cove Backlight Frame */}
      <mesh position={[0, 4.2, -0.04]}>
        <planeGeometry args={[5.4, 7.2]} />
        <meshBasicMaterial color="#F7C97E" />
      </mesh>
      {/* Recessed Marble or Gold Jali Niche */}
      <mesh position={[0, 4.2, 0.04]}>
        <planeGeometry args={[4.9, 6.7]} />
        <meshStandardMaterial
          map={isJali ? jaliTexture : marbleTexture}
          roughness={isJali ? 0.42 : 0.25}
          metalness={isJali ? 0.65 : 0.05}
        />
      </mesh>
      {/* Top Gold Arch Molding */}
      <mesh position={[0, 7.55, 0.12]}>
        <boxGeometry args={[5.6, 0.24, 0.2]} />
        <meshStandardMaterial color="#D9B982" metalness={0.82} roughness={0.22} />
      </mesh>
    </group>
  );
}

export function VenueEnvironment() {
  const scene = useExperienceStore((s) => s.scene);
  const showHeatmap = useExperienceStore((s) => s.showHeatmap);
  const venueMode = useExperienceStore((s) => s.venueMode);
  const cameraMode = useExperienceStore((s) => s.cameraMode);

  const carpetTexture = useMemo(() => createCarpetTexture(), []);
  const woodFloorTexture = useMemo(() => createWoodFloorTexture(), []);
  const marbleTexture = useMemo(() => createMarbleTexture(), []);
  const jaliTexture = useMemo(() => createGoldJaliTexture(), []);

  const columnPositionsX = [-27, -18, -9, 0, 9, 18, 27];
  const sideWallZ = [-15, -7, 1, 9, 17];

  return (
    <group>
      {/* Outer Palace Grounds & Landscaped Winter Courtyard (eliminates empty void) */}
      <group position={[0, -0.14, 0]}>
        {/* Extended evening garden lawn / stone grounds */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[260, 220]} />
          <meshStandardMaterial color="#1B1F1C" roughness={0.95} metalness={0.02} />
        </mesh>

        {/* Subtle architectural courtyard paving grid */}
        <gridHelper
          args={[220, 44, "#2F2A26", "#23201E"]}
          position={[0, 0.01, 0]}
        />

        {/* Raised Sandstone Terrace Plinth framing the 68x44 ballroom */}
        <mesh position={[0, 0.05, 0]} receiveShadow>
          <boxGeometry args={[76, 0.1, 52]} />
          <meshStandardMaterial color="#3B312B" roughness={0.85} metalness={0.05} />
        </mesh>

        {/* Inner Marble Promenade Apron */}
        <mesh position={[0, 0.105, 0]} receiveShadow>
          <boxGeometry args={[71.5, 0.03, 47.5]} />
          <meshStandardMaterial
            map={marbleTexture}
            color="#CFC0AE"
            roughness={0.45}
            metalness={0.08}
          />
        </mesh>

        {/* Front Grand Entry Walkway (leading into the entrance arch at z = +22) */}
        <mesh position={[0, 0.11, 34]} receiveShadow>
          <boxGeometry args={[10, 0.04, 24]} />
          <meshStandardMaterial color="#4A3B33" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.132, 34]} receiveShadow>
          <boxGeometry args={[4.4, 0.01, 24]} />
          <meshStandardMaterial color="#7C2D36" roughness={0.88} />
        </mesh>

        {/* Landscaped Winter Hedges & Warm Courtyard Lantern Bollards */}
        {[-36.5, 36.5].map((hx) => (
          <mesh key={`hedge-side-${hx}`} position={[hx, 0.48, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.4, 0.76, 46]} />
            <meshStandardMaterial color="#253629" roughness={0.92} />
          </mesh>
        ))}
        {[-24.5, 24.5].map((hz) =>
          [-21, 21].map((hx) => (
            <mesh key={`hedge-fb-${hz}-${hx}`} position={[hx, 0.48, hz]} castShadow receiveShadow>
              <boxGeometry args={[28, 0.76, 1.4]} />
              <meshStandardMaterial color="#253629" roughness={0.92} />
            </mesh>
          ))
        )}

        {/* Warm Brass Courtyard Lantern Posts along the outer terrace */}
        {[-35.2, -18, 0, 18, 35.2].flatMap((lx) =>
          [-23.5, 23.5].map((lz) => (
            <group key={`lantern-${lx}-${lz}`} position={[lx, 0.12, lz]}>
              <mesh position={[0, 0.55, 0]}>
                <cylinderGeometry args={[0.08, 0.11, 1.1, 8]} />
                <meshStandardMaterial color="#2B2420" metalness={0.6} roughness={0.4} />
              </mesh>
              <mesh position={[0, 1.18, 0]}>
                <sphereGeometry args={[0.16, 10, 10]} />
                <meshBasicMaterial color="#FFE1A0" />
              </mesh>
            </group>
          ))
        )}
      </group>

      {/* Rich Walnut Hardwood Floor Base (y = 0) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[68, 44]} />
        <meshStandardMaterial
          map={woodFloorTexture}
          roughness={0.32}
          metalness={0.1}
        />
      </mesh>

      {/* Organized Inset Taupe-Champagne Carpet Blocks (symmetric, framing all 50 tables) */}
      <group position={[0, 0.012, 0]}>
        {[
          // Left wing 3x6 carpet block
          { x: -20.8, z: 0.75, w: 15.6, d: 31.5 },
          // Right wing 3x6 carpet block
          { x: 20.8, z: 0.75, w: 15.6, d: 31.5 },
          // Central front carpet blocks (flanking entrance runner, framing all 7 tables per side)
          { x: -6.0, z: 7.3, w: 7.4, d: 19.5 },
          { x: 6.0, z: 7.3, w: 7.4, d: 19.5 },
        ].map((blk, i) => (
          <mesh
            key={`rug-${i}`}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[blk.x, 0, blk.z]}
            receiveShadow
          >
            <planeGeometry args={[blk.w, blk.d]} />
            <meshStandardMaterial
              map={carpetTexture}
              roughness={0.88}
              metalness={0.02}
              polygonOffset
              polygonOffsetFactor={-1}
            />
          </mesh>
        ))}
      </group>

      {/* Two Long Glossy Ivory Marble Runner Aisles (y = 0.022, flanking central zone) */}
      {[-11.2, 11.2].map((rx) => (
        <group key={`ivory-aisle-${rx}`} position={[rx, 0.022, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[2.3, 37.5]} />
            <meshStandardMaterial
              map={marbleTexture}
              color="#F8F3EB"
              roughness={0.18}
              metalness={0.12}
              polygonOffset
              polygonOffsetFactor={-2}
            />
          </mesh>
        </group>
      ))}

      {/* Cream & Gold Coffered Ballroom Ceiling (hidden in top-down overview & opening swoop) */}
      {cameraMode !== "overview" && scene !== "opening" && (
        <group>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 10.3, 0]}>
            <planeGeometry args={[68, 44]} />
            <meshStandardMaterial color="#F1E7D8" roughness={0.55} />
          </mesh>
          {[-18, -6, 6, 18].map((bz) => (
            <group key={`beam-z-${bz}`} position={[0, 10.0, bz]}>
              <mesh>
                <boxGeometry args={[66, 0.45, 0.72]} />
                <meshStandardMaterial color="#E5D7C3" roughness={0.45} />
              </mesh>
              <mesh position={[0, -0.24, 0]}>
                <boxGeometry args={[66, 0.05, 0.78]} />
                <meshBasicMaterial color="#FFE2A3" />
              </mesh>
            </group>
          ))}
          {[-20, -10, 0, 10, 20].map((bx) => (
            <group key={`beam-x-${bx}`} position={[bx, 10.0, 0]}>
              <mesh>
                <boxGeometry args={[0.72, 0.45, 42]} />
                <meshStandardMaterial color="#E5D7C3" roughness={0.45} />
              </mesh>
              <mesh position={[0, -0.24, 0]}>
                <boxGeometry args={[0.78, 0.05, 42]} />
                <meshBasicMaterial color="#FFE2A3" />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Ivory Marble Perimeter Walls (All 4 Sides, South wall split for Grand Entrance) */}
      <mesh position={[0, 5.2, -21.5]} receiveShadow>
        <boxGeometry args={[68, 10.4, 0.6]} />
        <meshStandardMaterial map={marbleTexture} roughness={0.28} metalness={0.04} />
      </mesh>
      <mesh position={[-19, 5.2, 21.5]} receiveShadow>
        <boxGeometry args={[30, 10.4, 0.6]} />
        <meshStandardMaterial map={marbleTexture} roughness={0.28} metalness={0.04} />
      </mesh>
      <mesh position={[19, 5.2, 21.5]} receiveShadow>
        <boxGeometry args={[30, 10.4, 0.6]} />
        <meshStandardMaterial map={marbleTexture} roughness={0.28} metalness={0.04} />
      </mesh>
      <mesh position={[-33.5, 5.2, 0]} receiveShadow>
        <boxGeometry args={[0.6, 10.4, 44]} />
        <meshStandardMaterial map={marbleTexture} roughness={0.28} metalness={0.04} />
      </mesh>
      <mesh position={[33.5, 5.2, 0]} receiveShadow>
        <boxGeometry args={[0.6, 10.4, 44]} />
        <meshStandardMaterial map={marbleTexture} roughness={0.28} metalness={0.04} />
      </mesh>

      {/* Backlit Marble & Gold Jali Wall Arches (North + South Walls) */}
      {[-22.5, -13.5, -4.5, 4.5, 13.5, 22.5].map((ax, idx) => (
        <BacklitWallArch
          key={`north-arch-${ax}`}
          position={[ax, 0, -21.1]}
          marbleTexture={marbleTexture}
          jaliTexture={jaliTexture}
          isJali={idx % 2 === 0}
        />
      ))}
      {[-22.5, -13.5, 13.5, 22.5].map((ax, idx) => (
        <BacklitWallArch
          key={`south-arch-${ax}`}
          position={[ax, 0, 21.1]}
          rotationY={Math.PI}
          marbleTexture={marbleTexture}
          jaliTexture={jaliTexture}
          isJali={idx % 2 === 1}
        />
      ))}

      {/* Backlit Wall Arches along Left Catering Wall */}
      {[-11, -3, 5, 13].map((wz, idx) => (
        <BacklitWallArch
          key={`west-arch-${wz}`}
          position={[-33.1, 0, wz]}
          rotationY={Math.PI / 2}
          marbleTexture={marbleTexture}
          jaliTexture={jaliTexture}
          isJali={idx % 2 === 1}
        />
      ))}

      {/* Classical Marble & Gold Pilasters + Wall Sconces */}
      {columnPositionsX.map((px) => (
        <group key={`back-col-${px}`} position={[px, 0, -20.8]}>
          <mesh position={[0, 5, 0]} castShadow>
            <boxGeometry args={[0.95, 10, 0.7]} />
            <meshStandardMaterial map={marbleTexture} roughness={0.25} />
          </mesh>
          <WallSconce position={[0, 3.3, 0.42]} />
        </group>
      ))}
      {sideWallZ.map((pz) => (
        <group key={`side-col-${pz}`}>
          <group position={[-32.8, 0, pz]}>
            <mesh position={[0, 5, 0]} castShadow>
              <boxGeometry args={[0.7, 10, 0.95]} />
              <meshStandardMaterial map={marbleTexture} roughness={0.25} />
            </mesh>
            <WallSconce position={[0.42, 3.3, 0]} rotationY={Math.PI / 2} />
          </group>
          <group position={[32.8, 0, pz]}>
            <mesh position={[0, 5, 0]} castShadow>
              <boxGeometry args={[0.7, 10, 0.95]} />
              <meshStandardMaterial map={marbleTexture} roughness={0.25} />
            </mesh>
            <WallSconce position={[-0.42, 3.3, 0]} rotationY={-Math.PI / 2} />
          </group>
        </group>
      ))}

      {/* Tall Winter-Night Arched Windows along Right / Draught Wall */}
      {[-11, -3, 5, 13].map((wz) => (
        <group key={`win-${wz}`} position={[33.1, 4.5, wz]}>
          <mesh>
            <boxGeometry args={[0.14, 6.8, 4.5]} />
            <meshStandardMaterial color="#D9B982" metalness={0.8} roughness={0.25} />
          </mesh>
          <mesh position={[-0.08, 0, 0]}>
            <boxGeometry args={[0.06, 6.4, 4.1]} />
            <meshStandardMaterial
              color="#9EC3E6"
              emissive="#6A8FB5"
              emissiveIntensity={0.65}
              roughness={0.15}
            />
          </mesh>
        </group>
      ))}

      {/* Grand Crystal Chandeliers (hidden in top-down overview so tables stay unobstructed) */}
      {cameraMode !== "overview" && (
        <group>
          <BlenderChandelier position={[0, 8.6, -3]} scale={1.65} />
          <BlenderChandelier position={[-16, 8.6, -10]} scale={1.0} />
          <BlenderChandelier position={[16, 8.6, -10]} scale={1.0} />
          <BlenderChandelier position={[-16, 8.6, 8]} scale={1.0} />
          <BlenderChandelier position={[16, 8.6, 8]} scale={1.0} />
        </group>
      )}

      {/* Circular Polished Walnut Wood Central Dance Floor */}
      <group position={[0, 0.038, -4.5]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <ringGeometry args={[6.15, 6.32, 64]} />
          <meshStandardMaterial color="#D9B982" roughness={0.3} metalness={0.7} polygonOffset polygonOffsetFactor={-2} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
          <circleGeometry args={[6.15, 64]} />
          <MeshReflectorMaterial
            mirror={0.48}
            blur={[260, 80]}
            resolution={512}
            mixBlur={0.85}
            mixStrength={0.6}
            roughness={0.22}
            depthScale={0.5}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.4}
            color="#A87650"
            metalness={0.15}
            map={woodFloorTexture}
          />
        </mesh>
      </group>

      {/* Royal Indian Mandap Stage (Blender GLB) + Accessible Wheelchair Ramp */}
      <BlenderMandapStage position={[0, 0, -15.5]} />
      <MandapRamp position={[-2.8, 0, -12.4]} />
      {cameraMode === "overview" && (
        <Html position={[0, 2.5, -15.5]} center style={{ pointerEvents: "none" }}>
          <div className="px-3 py-1 rounded-full bg-midnight/85 border border-champagne/50 text-champagne text-[11px] tracking-[0.2em] uppercase whitespace-nowrap">
            Royal Mandap &amp; Stage
          </div>
        </Html>
      )}

      {/* Grand Floral Entrance Arch & Reflective Marble Entry Runner */}
      <BlenderEntranceArch position={[0, 0, 18.8]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 10.5]} receiveShadow>
        <planeGeometry args={[3.4, 16.8]} />
        <meshStandardMaterial map={marbleTexture} roughness={0.2} metalness={0.12} polygonOffset polygonOffsetFactor={-1} />
      </mesh>

      {/* Buffet & Warm Beverage Catering Counters (tight against West service wall, clear of tables) */}
      <BlenderBuffetStation position={[-31.6, 0, -5.5]} />
      <BlenderBuffetStation position={[-31.6, 0, 5.5]} />

      {/* Physical Brass Winter Patio Heaters inside Heated Centre Left Wing + Warm Glow Halos */}
      {[
        [-23.4, 0, -4.5],
        [-17.8, 0, -4.5],
        [-23.4, 0, 6.0],
        [-17.8, 0, 6.0],
      ].map(([hx, hy, hz], i) => (
        <group key={`heater-${i}`} position={[hx, hy, hz]}>
          <BlenderPatioHeater position={[0, 0, 0]} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.032, 0]}>
            <circleGeometry args={[2.1, 24]} />
            <meshBasicMaterial color="#F59E0B" transparent opacity={0.18} depthWrite={false} />
          </mesh>
        </group>
      ))}

      {/* Accessible Clear-Route Corridors: subtle Maps-style aisle tint */}
      {(venueMode === "accessibility" || venueMode === "seating") && (
        <group position={[0, 0.028, 0]}>
          {[-11.2, 11.2].map((cx) => (
            <mesh key={`access-corridor-${cx}`} rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, 0.5]}>
              <planeGeometry args={[1.25, 34]} />
              <meshBasicMaterial
                color="#60A5FA"
                transparent
                opacity={venueMode === "accessibility" ? 0.14 : 0.06}
                depthWrite={false}
              />
            </mesh>
          ))}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 17.4]}>
            <planeGeometry args={[23.6, 1.35]} />
            <meshBasicMaterial
              color="#60A5FA"
              transparent
              opacity={venueMode === "accessibility" ? 0.14 : 0.06}
              depthWrite={false}
            />
          </mesh>
        </group>
      )}

      {/* Subtle Ambient Fairy-Light Particles & Draped Canopy */}
      <FairyLightParticles />
      {cameraMode !== "overview" && <FairyLightCanopy />}

      {/* Glowing Aisle Candle Lanterns & Marigold-Rose Floral Urns */}
      {[15.0, 11.8, 8.6, 5.4].flatMap((lz) =>
        [-2.05, 2.05].map((lx) => (
          <AisleCandleLantern key={`aisle-lantern-${lx}-${lz}`} position={[lx, 0, lz]} />
        ))
      )}
      <FloralUrn position={[-5.8, 0, -13.2]} />
      <FloralUrn position={[5.8, 0, -13.2]} />
      <FloralUrn position={[-4.6, 0, 19.6]} />
      <FloralUrn position={[4.6, 0, 19.6]} />

      {/* Thermal Zone Overlays (1-to-1 with solver zones; subtle in Seating, vivid in Winter) */}
      {(showHeatmap || venueMode === "seating") && (
        <group position={[0, 0.018, 0]}>
          {/* Left Wing: Heated Centre (5/5 Warmth) */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-20.8, 0, 0.75]}>
            <planeGeometry args={[15.6, 31.5]} />
            <meshBasicMaterial
              color="#F59E0B"
              transparent
              opacity={showHeatmap ? 0.18 : 0.07}
              depthWrite={false}
            />
          </mesh>
          {/* Center Wing: Warm Inner (4/5 Warmth) */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 7.3]}>
            <planeGeometry args={[18.8, 19.5]} />
            <meshBasicMaterial
              color="#6E927D"
              transparent
              opacity={showHeatmap ? 0.15 : 0.05}
              depthWrite={false}
            />
          </mesh>
          {/* Right Wing Top: Window Draught (2/5 Warmth) */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[20.8, 0, -4.5]}>
            <planeGeometry args={[15.6, 20.5]} />
            <meshBasicMaterial
              color="#38BDF8"
              transparent
              opacity={showHeatmap ? 0.18 : 0.07}
              depthWrite={false}
            />
          </mesh>
          {/* Right Wing Bottom: Cold Entrance (1/5 Warmth) */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[20.8, 0, 11.3]}>
            <planeGeometry args={[15.6, 11.5]} />
            <meshBasicMaterial
              color="#EF4444"
              transparent
              opacity={showHeatmap ? 0.18 : 0.07}
              depthWrite={false}
            />
          </mesh>

          {cameraMode === "overview" && (
            <>
              <Html position={[-20.8, 0.2, 17.5]} center style={{ pointerEvents: "none" }}>
                <div className="px-2.5 py-0.5 rounded bg-zinc-950/90 border border-amber-400/50 text-amber-200 text-[10px] tracking-wider uppercase whitespace-nowrap">
                  Heated Centre · 5/5 Warmth (4 Heaters)
                </div>
              </Html>
              <Html position={[0, 0.2, 17.5]} center style={{ pointerEvents: "none" }}>
                <div className="px-2.5 py-0.5 rounded bg-zinc-950/90 border border-emerald-400/50 text-emerald-200 text-[10px] tracking-wider uppercase whitespace-nowrap">
                  Warm Inner · 4/5 Warmth
                </div>
              </Html>
              <Html position={[20.8, 0.2, -15.5]} center style={{ pointerEvents: "none" }}>
                <div className="px-2.5 py-0.5 rounded bg-zinc-950/90 border border-sky-400/50 text-sky-200 text-[10px] tracking-wider uppercase whitespace-nowrap">
                  Window Draught · 2/5 Warmth
                </div>
              </Html>
              <Html position={[20.8, 0.2, 17.5]} center style={{ pointerEvents: "none" }}>
                <div className="px-2.5 py-0.5 rounded bg-zinc-950/90 border border-rose-400/50 text-rose-200 text-[10px] tracking-wider uppercase whitespace-nowrap">
                  Cold Entrance · 1/5 Warmth
                </div>
              </Html>
            </>
          )}
        </group>
      )}
    </group>
  );
}
