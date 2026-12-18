"use client";

import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";

function useClonedGLB(url: string, castShadow = true, receiveShadow = true) {
  const { scene } = useGLTF(url);
  return useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = castShadow;
        child.receiveShadow = receiveShadow;
      }
    });
    return clone;
  }, [scene, castShadow, receiveShadow]);
}

export function BlenderRoundTable({ onClick, onPointerOver, onPointerOut }: {
  onClick?: (e: { stopPropagation: () => void }) => void;
  onPointerOver?: (e: { stopPropagation: () => void }) => void;
  onPointerOut?: () => void;
}) {
  const obj = useClonedGLB("/assets/models/round-table.glb", true, true);
  return (
    <primitive
      object={obj}
      onClick={onClick}
      onPointerOver={onPointerOver}
      onPointerOut={onPointerOut}
    />
  );
}

export function BlenderCenterpiece() {
  const obj = useClonedGLB("/assets/models/centerpiece.glb", true, false);
  return <primitive object={obj} position={[0, 0.71, 0]} />;
}

export function BlenderChiavariChair() {
  const obj = useClonedGLB("/assets/models/chiavari-chair.glb", true, true);
  return <primitive object={obj} />;
}

export function BlenderChandelier({
  position,
  scale = 1,
}: {
  position: [number, number, number];
  scale?: number;
}) {
  const obj = useClonedGLB("/assets/models/chandelier.glb", false, false);
  return <primitive object={obj} position={position} scale={scale} />;
}

export function BlenderMandapStage({ position }: { position: [number, number, number] }) {
  const obj = useClonedGLB("/assets/models/mandap-stage.glb", true, true);
  return <primitive object={obj} position={position} />;
}

export function BlenderEntranceArch({ position }: { position: [number, number, number] }) {
  const obj = useClonedGLB("/assets/models/entrance-arch.glb", true, true);
  return <primitive object={obj} position={position} />;
}

export function BlenderBuffetStation({ position }: { position: [number, number, number] }) {
  const obj = useClonedGLB("/assets/models/buffet-station.glb", true, true);
  return <primitive object={obj} position={position} />;
}

export function BlenderPatioHeater({ position }: { position: [number, number, number] }) {
  const obj = useClonedGLB("/assets/models/patio-heater.glb", false, true);
  return <primitive object={obj} position={position} />;
}

useGLTF.preload("/assets/models/round-table.glb");
useGLTF.preload("/assets/models/chiavari-chair.glb");
useGLTF.preload("/assets/models/centerpiece.glb");
useGLTF.preload("/assets/models/chandelier.glb");
useGLTF.preload("/assets/models/mandap-stage.glb");
useGLTF.preload("/assets/models/entrance-arch.glb");
useGLTF.preload("/assets/models/buffet-station.glb");
useGLTF.preload("/assets/models/patio-heater.glb");
useGLTF.preload("/assets/models/wall-garland.glb");
useGLTF.preload("/assets/models/wall-flower-sconce.glb");
