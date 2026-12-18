"use client";

import { useEffect, useMemo, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Assignment, Guest, VenueTable } from "@/types/milaap";
import { tableToWorldPosition } from "@/lib/venueCoords";

type PartBucket = {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
};

function extractMergedParts(scene: THREE.Object3D): PartBucket[] {
  scene.updateMatrixWorld(true);
  const byMat = new Map<
    string,
    { material: THREE.Material; geos: THREE.BufferGeometry[] }
  >();

  scene.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (!mat) return;

    const geo = mesh.geometry.clone();
    geo.applyMatrix4(mesh.matrixWorld);
    // Normalize attributes so mergeGeometries succeeds cleanly
    const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
    if (!nonIndexed.attributes.normal) {
      nonIndexed.computeVertexNormals();
    }
    // Keep only position and normal to avoid mismatched UV attributes
    for (const attr of Object.keys(nonIndexed.attributes)) {
      if (attr !== "position" && attr !== "normal") {
        nonIndexed.deleteAttribute(attr);
      }
    }

    const key = mat.uuid;
    const entry = byMat.get(key) ?? { material: mat, geos: [] };
    entry.geos.push(nonIndexed);
    byMat.set(key, entry);
  });

  const result: PartBucket[] = [];
  for (const { material, geos } of byMat.values()) {
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (merged) {
      result.push({ geometry: merged, material });
    }
  }
  return result;
}

function StaticInstancedParts({
  parts,
  matrices,
  castShadow = false,
  receiveShadow = false,
}: {
  parts: PartBucket[];
  matrices: THREE.Matrix4[];
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const count = matrices.length;
  if (count === 0) return null;

  return (
    <>
      {parts.map((part, idx) => (
        <InstancedBucket
          key={idx}
          geometry={part.geometry}
          material={part.material}
          matrices={matrices}
          castShadow={castShadow}
          receiveShadow={receiveShadow}
        />
      ))}
    </>
  );
}

function InstancedBucket({
  geometry,
  material,
  matrices,
  castShadow,
  receiveShadow,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  matrices: THREE.Matrix4[];
  castShadow: boolean;
  receiveShadow: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let i = 0; i < matrices.length; i++) {
      mesh.setMatrixAt(i, matrices[i]);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [matrices]);

  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, matrices.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
      frustumCulled={false}
    />
  );
}

export function InstancedBallroom({
  tables,
  assignments,
  guestMap,
}: {
  tables: VenueTable[];
  assignments: Assignment[];
  guestMap: Map<string, Guest>;
}) {
  const tableGltf = useGLTF("/assets/models/round-table.glb");
  const chairGltf = useGLTF("/assets/models/chiavari-chair.glb");
  const centerGltf = useGLTF("/assets/models/centerpiece.glb");
  const garlandGltf = useGLTF("/assets/models/wall-garland.glb");
  const sconceGltf = useGLTF("/assets/models/wall-flower-sconce.glb");

  const tableParts = useMemo(() => extractMergedParts(tableGltf.scene), [tableGltf.scene]);
  const chairParts = useMemo(() => extractMergedParts(chairGltf.scene), [chairGltf.scene]);
  const centerParts = useMemo(() => extractMergedParts(centerGltf.scene), [centerGltf.scene]);
  const garlandParts = useMemo(() => extractMergedParts(garlandGltf.scene), [garlandGltf.scene]);
  const sconceParts = useMemo(() => extractMergedParts(sconceGltf.scene), [sconceGltf.scene]);

  const { garlandMatrices, sconceMatrices } = useMemo(() => {
    const gMats: THREE.Matrix4[] = [];
    const sMats: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    const addGarland = (x: number, y: number, z: number, rotY: number) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      gMats.push(dummy.matrix.clone());
    };
    const addSconce = (x: number, y: number, z: number, rotY: number) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sMats.push(dummy.matrix.clone());
    };

    // North Wall (behind Mandap, facing +Z)
    for (const ax of [-22.5, -13.5, -4.5, 4.5, 13.5, 22.5]) {
      addGarland(ax, 7.1, -20.85, 0);
    }
    for (const px of [-27, -18, -9, 9, 18, 27]) {
      addSconce(px, 2.3, -20.3, 0);
    }

    // South Wall (Entrance wall, facing -Z)
    for (const ax of [-22.5, -13.5, 13.5, 22.5]) {
      addGarland(ax, 7.1, 20.85, Math.PI);
    }
    for (const px of [-27, -18, -9, 9, 18, 27]) {
      addSconce(px, 2.3, 20.3, Math.PI);
    }

    // West Wall (Catering wall, facing +X)
    for (const wz of [-11, -3, 5, 13]) {
      addGarland(-32.85, 7.1, wz, Math.PI / 2);
    }
    for (const pz of [-15, -7, 1, 9, 17]) {
      addSconce(-32.3, 2.3, pz, Math.PI / 2);
    }

    // East Wall (Winter Window wall, facing -X)
    for (const wz of [-11, -3, 5, 13]) {
      addGarland(32.85, 7.1, wz, -Math.PI / 2);
    }
    for (const pz of [-15, -7, 1, 9, 17]) {
      addSconce(32.3, 2.3, pz, -Math.PI / 2);
    }

    return { garlandMatrices: gMats, sconceMatrices: sMats };
  }, []);

  const activeTables = useMemo(() => tables.filter((t) => t.active), [tables]);

  const { tableMatrices, centerMatrices, chairMatrices, candleMatrices } =
    useMemo(() => {
      const tMats: THREE.Matrix4[] = [];
      const cMats: THREE.Matrix4[] = [];
      const chMats: THREE.Matrix4[] = [];
      const cdMats: THREE.Matrix4[] = [];

      const dummy = new THREE.Object3D();

      for (const table of activeTables) {
        const [wx, , wz] = tableToWorldPosition(table);

        dummy.position.set(wx, 0, wz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        tMats.push(dummy.matrix.clone());

        dummy.position.set(wx, 0.71, wz);
        dummy.updateMatrix();
        cMats.push(dummy.matrix.clone());

        // 3 warm votive candles around the floral centerpiece
        for (let k = 0; k < 3; k++) {
          const cAng = (2 * Math.PI * k) / 3 + 0.4;
          dummy.position.set(wx + 0.34 * Math.cos(cAng), 0.75, wz + 0.34 * Math.sin(cAng));
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          cdMats.push(dummy.matrix.clone());
        }

        const n = table.capacity;
        const radius = 1.18;
        for (let i = 0; i < n; i++) {
          const angle = (2 * Math.PI * i) / n;
          const sx = wx + radius * Math.cos(angle);
          const sz = wz + radius * Math.sin(angle);
          const rotY = -angle - Math.PI / 2;

          dummy.position.set(sx, 0, sz);
          dummy.rotation.set(0, rotY, 0);
          dummy.updateMatrix();
          chMats.push(dummy.matrix.clone());
        }
      }

      return {
        tableMatrices: tMats,
        centerMatrices: cMats,
        chairMatrices: chMats,
        candleMatrices: cdMats,
      };
    }, [activeTables]);

  const candleRef = useRef<THREE.InstancedMesh>(null);
  const candleGeo = useMemo(() => new THREE.CylinderGeometry(0.032, 0.036, 0.08, 8), []);
  const candleMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#FFF4D6",
        emissive: "#FFD078",
        emissiveIntensity: 2.2,
        roughness: 0.25,
      }),
    []
  );

  useEffect(() => {
    const mesh = candleRef.current;
    if (!mesh) return;
    for (let i = 0; i < candleMatrices.length; i++) {
      mesh.setMatrixAt(i, candleMatrices[i]);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [candleMatrices]);

  return (
    <group>
      <StaticInstancedParts
        parts={tableParts}
        matrices={tableMatrices}
        castShadow
        receiveShadow
      />
      <StaticInstancedParts parts={centerParts} matrices={centerMatrices} />
      <StaticInstancedParts parts={chairParts} matrices={chairMatrices} />
      <StaticInstancedParts parts={garlandParts} matrices={garlandMatrices} />
      <StaticInstancedParts parts={sconceParts} matrices={sconceMatrices} />

      {candleMatrices.length > 0 && (
        <instancedMesh
          ref={candleRef}
          args={[candleGeo, candleMat, candleMatrices.length]}
          frustumCulled={false}
        />
      )}
    </group>
  );
}
