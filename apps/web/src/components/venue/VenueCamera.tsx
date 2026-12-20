"use client";

import { useMemo, useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import gsap from "gsap";
import * as THREE from "three";
import { useExperienceStore } from "@/stores/experienceStore";
import { useDialogueStore } from "@/stores/dialogueStore";
import { usePlanningStore } from "@/stores/planningStore";
import { tableToWorldPosition } from "@/lib/venueCoords";
import { buildAccessRoutes } from "@/lib/accessRoute";

const DIALOGUE_CAMERA_BEATS: Record<
  string,
  { pos: [number, number, number]; target: [number, number, number]; fov?: number }
> = {
  // Ananya: Welcome to the Royal Winter Pavilion
  "intro-01": { pos: [6.2, 4.6, 11.8], target: [0, 1.4, -4.5], fov: 48 },
  // Ananya: Cold draught windows & rival uncles
  "intro-02": { pos: [8.0, 5.2, 8.5], target: [21.0, 2.0, -3.5], fov: 46 },
  // Meera: Grandparents warm & accessible in Left Wing
  "intro-03": { pos: [-8.0, 5.0, 8.5], target: [-20.5, 1.4, 0.5], fov: 46 },
  // Kabir: Sweeping 3D overview of all 50 tables
  "intro-04": { pos: [0, 20, 30], target: [0, 0, -2], fov: 46 },
  // Winter walkthrough: Heated Centre Left Wing
  "winter-01": { pos: [-9.0, 5.5, 10.0], target: [-20.5, 1.5, 0.5], fov: 46 },
  // Winter walkthrough: Right Wing draught & entrance
  "winter-02": { pos: [9.0, 5.5, 12.0], target: [20.5, 1.5, 3.0], fov: 46 },
};

export function VenueCamera() {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  const scene = useExperienceStore((s) => s.scene);
  const cameraMode = useExperienceStore((s) => s.cameraMode);
  const selectedTableId = useExperienceStore((s) => s.selectedTableId);
  const isTransitioning = useExperienceStore((s) => s.isTransitioning);
  const setTransitioning = useExperienceStore((s) => s.setTransitioning);
  const setCameraMode = useExperienceStore((s) => s.setCameraMode);
  const returnToOverview = useExperienceStore((s) => s.returnToOverview);
  const tables = usePlanningStore((s) => s.tables);
  const guests = usePlanningStore((s) => s.guests);
  const assignments = usePlanningStore((s) => s.assignments);
  const venueMode = useExperienceStore((s) => s.venueMode);
  const activeAccessGuestId = useExperienceStore((s) => s.activeAccessGuestId);
  const navPlaying = useExperienceStore((s) => s.navPlaying);
  const navTarget = useExperienceStore((s) => s.navTarget);
  const navProgress = useExperienceStore((s) => s.navProgress);
  const setNavProgress = useExperienceStore((s) => s.setNavProgress);
  const setNavPlaying = useExperienceStore((s) => s.setNavPlaying);
  const dialogueActive = useDialogueStore((s) => s.active);
  const currentDialogueId = useDialogueStore((s) => s.currentId);

  const navRoute = useMemo(() => {
    if (venueMode !== "accessibility") return null;
    return buildAccessRoutes({ activeAccessGuestId, guests, tables, assignments });
  }, [venueMode, activeAccessGuestId, guests, tables, assignments]);

  const introSwoopPlayedRef = useRef(false);
  const driftStartTimeRef = useRef<number | null>(null);

  // Escape key returns to overview (unless Access mode Maps handler owns Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (useExperienceStore.getState().venueMode === "accessibility") return;
      if (e.key === "Escape" && cameraMode === "inspection" && !isTransitioning) {
        returnToOverview();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cameraMode, isTransitioning, returnToOverview]);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    let targetPos = new THREE.Vector3(6.2, 4.6, 11.8);
    let lookAtPos = new THREE.Vector3(0, 1.4, -4.5);
    let nextFov = 48;
    let isIntroSequence = false;

    if (cameraMode === "establishing") {
      targetPos.set(6.2, 4.6, 11.8);
      lookAtPos.set(0, 1.4, -4.5);
      nextFov = 48;

      // On initial opening load, swoop from 2D top -> 3D entrance -> glide inside -> 3D dance floor
      if (useExperienceStore.getState().scene === "opening" && !introSwoopPlayedRef.current) {
        isIntroSequence = true;
        camera.position.set(0, 68, 0.01);
        controls.target.set(0, 0, 0);
        controls.update();
        driftStartTimeRef.current = null;
      }
    } else if (cameraMode === "overview") {
      targetPos.set(0, 72, 0.01);
      lookAtPos.set(0, 0, 0);
      nextFov = 44;
    } else if (cameraMode === "inspection" && selectedTableId) {
      const tbl = usePlanningStore
        .getState()
        .tables.find((t) => t.table_id === selectedTableId);
      if (tbl) {
        const [wx, , wz] = tableToWorldPosition(tbl);
        targetPos.set(wx + 1.0, 3.3, wz + 4.8);
        lookAtPos.set(wx, 0.75, wz);
        nextFov = 42;
      }
    }

    const prevDamping = controls.enableDamping;
    controls.enableDamping = false;
    setTransitioning(true);
    const tl = gsap.timeline({
      onUpdate: () => {
        if (camera instanceof THREE.PerspectiveCamera) {
          camera.updateProjectionMatrix();
        }
        controls.update();
      },
      onComplete: () => {
        if (isIntroSequence) {
          introSwoopPlayedRef.current = true;
        }
        controls.enableDamping = prevDamping;
        setTransitioning(false);
      },
    });

    if (isIntroSequence) {
      // Leg 1: 2D top-down -> 3D outside the grand entrance walkway (low aisle-level, well below arch lintel)
      tl.to(camera.position, { x: 0, y: 0.65, z: 27, duration: 1.8, ease: "power2.inOut" }, 0)
        .to(controls.target, { x: 0, y: 0.9, z: 4, duration: 1.8, ease: "power2.inOut" }, 0);
      if (camera instanceof THREE.PerspectiveCamera) {
        tl.to(camera, { fov: 48, duration: 1.8, ease: "power2.inOut" }, 0);
      }

      // Leg 2: Pass low & cleanly under the floral arch & glide down the candle-lit aisle
      tl.to(camera.position, { x: 0, y: 0.65, z: 14.5, duration: 1.6, ease: "sine.inOut" }, 1.65)
        .to(controls.target, { x: 0, y: 0.01, z: -6.0, duration: 1.6, ease: "sine.inOut" }, 1.65);

      // Leg 3: Overlapping, silky sweep onto the 3D dance floor vantage point
      tl.to(camera.position, { x: 6.2, y: 4.6, z: 11.8, duration: 2.1, ease: "power3.out" }, 2.9)
        .to(controls.target, { x: 0, y: 1.4, z: -4.5, duration: 2.1, ease: "power3.out" }, 2.9);
    } else {
      tl.to(
        camera.position,
        {
          x: targetPos.x,
          y: targetPos.y,
          z: targetPos.z,
          duration: 1.15,
          ease: "power3.inOut",
        },
        0
      );

      tl.to(
        controls.target,
        {
          x: lookAtPos.x,
          y: lookAtPos.y,
          z: lookAtPos.z,
          duration: 1.15,
          ease: "power3.inOut",
        },
        0
      );

      if (camera instanceof THREE.PerspectiveCamera) {
        tl.to(
          camera,
          {
            fov: nextFov,
            duration: 1.15,
            ease: "power3.inOut",
          },
          0
        );
      }
    }

    return () => {
      tl.kill();
      controls.enableDamping = prevDamping;
    };
  }, [camera, cameraMode, selectedTableId, setTransitioning]);

  // Sync 3D camera beats to active story dialogue lines
  useEffect(() => {
    const controls = controlsRef.current;
    if (!dialogueActive || !currentDialogueId || !controls || cameraMode === "inspection") return;
    const beat = DIALOGUE_CAMERA_BEATS[currentDialogueId];
    if (!beat) return;

    const tl = gsap.timeline({
      onUpdate: () => {
        if (camera instanceof THREE.PerspectiveCamera) {
          camera.updateProjectionMatrix();
        }
        controls.update();
      },
    });

    tl.to(
      camera.position,
      {
        x: beat.pos[0],
        y: beat.pos[1],
        z: beat.pos[2],
        duration: 1.35,
        ease: "power2.inOut",
      },
      0
    ).to(
      controls.target,
      {
        x: beat.target[0],
        y: beat.target[1],
        z: beat.target[2],
        duration: 1.35,
        ease: "power2.inOut",
      },
      0
    );

    if (beat.fov && camera instanceof THREE.PerspectiveCamera) {
      tl.to(camera, { fov: beat.fov, duration: 1.35, ease: "power2.inOut" }, 0);
    }

    return () => {
      tl.kill();
    };
  }, [camera, dialogueActive, currentDialogueId]);

  // Listen for UI 3D camera control buttons
  useEffect(() => {
    const onCameraAction = (ev: Event) => {
      const action = (ev as CustomEvent<string>).detail;
      const controls = controlsRef.current;
      if (!controls || isTransitioning) return;

      if (action === "view_2d") {
        setCameraMode("overview");
        return;
      }
      if (action === "view_3d") {
        setCameraMode("establishing");
        return;
      }
      if (action === "reset") {
        if (cameraMode === "inspection") {
          returnToOverview();
        } else if (cameraMode === "establishing") {
          gsap.to(camera.position, { x: 6.2, y: 4.6, z: 11.8, duration: 0.6, ease: "power2.out" });
          gsap.to(controls.target, {
            x: 0,
            y: 1.4,
            z: -4.5,
            duration: 0.6,
            ease: "power2.out",
            onUpdate: () => controls.update(),
          });
        } else {
          gsap.to(camera.position, { x: 0, y: 72, z: 0.01, duration: 0.6, ease: "power2.out" });
          gsap.to(controls.target, {
            x: 0,
            y: 0,
            z: 0,
            duration: 0.6,
            ease: "power2.out",
            onUpdate: () => controls.update(),
          });
        }
        return;
      }

      const runWithPausedDamping = (fn: () => void) => {
        const prevDamping = controls.enableDamping;
        controls.enableDamping = false;
        fn();
        controls.update();
        controls.enableDamping = prevDamping;
      };

      const offset = camera.position.clone().sub(controls.target);
      const dist = offset.length();

      if (action === "zoom_in" || action === "zoom_out") {
        const factor = action === "zoom_in" ? 0.8 : 1.25;
        const clampedDist = THREE.MathUtils.clamp(dist * factor, 3.5, 95);
        offset.setLength(clampedDist);
        const nextPos = controls.target.clone().add(offset);
        runWithPausedDamping(() => {
          camera.position.set(nextPos.x, Math.max(1.5, nextPos.y), nextPos.z);
        });
      } else if (action === "rotate_left" || action === "rotate_right") {
        const angle = action === "rotate_left" ? Math.PI / 10 : -Math.PI / 10;
        offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
        const nextPos = controls.target.clone().add(offset);
        runWithPausedDamping(() => {
          camera.position.copy(nextPos);
        });
      } else if (action.startsWith("pan_")) {
        const step = Math.max(2.5, dist * 0.12);
        // Derive camera right & screen-up vectors projected onto XZ plane (works in 2D top-down & 3D)
        const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
        right.y = 0;
        if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
        right.normalize();

        const screenUp = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
        screenUp.y = 0;
        if (screenUp.lengthSq() < 1e-4) screenUp.set(0, 0, -1);
        screenUp.normalize();

        const delta = new THREE.Vector3();
        if (action === "pan_left") delta.addScaledVector(right, -step);
        if (action === "pan_right") delta.addScaledVector(right, step);
        if (action === "pan_up") delta.addScaledVector(screenUp, step);
        if (action === "pan_down") delta.addScaledVector(screenUp, -step);

        runWithPausedDamping(() => {
          controls.target.add(delta);
          camera.position.add(delta);
        });
      }
    };

    window.addEventListener("milaap-camera", onCameraAction);
    return () => window.removeEventListener("milaap-camera", onCameraAction);
  }, [camera, cameraMode, isTransitioning, returnToOverview, setCameraMode]);

  // Smoothly reposition camera to the start of a newly chosen route if already in 3D view
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls || venueMode !== "accessibility" || !navRoute || cameraMode === "overview") return;
    const curve =
      navTarget === "stage"
        ? navRoute.toStageCurve
        : navTarget === "return"
          ? navRoute.toReturnCurve
          : navRoute.toEntranceCurve;
    const pt = curve.getPointAt(0);
    const lookPt = curve.getPointAt(0.09);
    const tangent = curve.getTangentAt(0);

    const tl = gsap.timeline({
      onUpdate: () => controls.update(),
    });
    tl.to(
      camera.position,
      {
        x: pt.x - tangent.x * 4.6,
        y: pt.y + 2.5,
        z: pt.z - tangent.z * 4.6,
        duration: 1.0,
        ease: "power2.inOut",
      },
      0
    ).to(
      controls.target,
      {
        x: lookPt.x,
        y: lookPt.y + 0.9,
        z: lookPt.z,
        duration: 1.0,
        ease: "power2.inOut",
      },
      0
    );

    return () => {
      tl.kill();
    };
  }, [camera, venueMode, navTarget, navRoute, cameraMode]);

  // Subtle cinematic drift on opening screen OR Google-Maps 3D follow camera during navigation
  useFrame(({ clock }, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (venueMode === "accessibility" && navRoute && (navPlaying || navProgress > 0)) {
      let nextP = navProgress;
      if (navPlaying) {
        nextP = Math.min(1, navProgress + delta * 0.085);
        setNavProgress(nextP);
        if (nextP >= 1) {
          setNavPlaying(false);
        }
      }
      const curve =
        navTarget === "stage"
          ? navRoute.toStageCurve
          : navTarget === "return"
            ? navRoute.toReturnCurve
            : navRoute.toEntranceCurve;
      const pt = curve.getPointAt(nextP);
      const lookPt = curve.getPointAt(Math.min(1, nextP + 0.09));
      const tangent = curve.getTangentAt(nextP);
      const desiredCam = new THREE.Vector3(pt.x - tangent.x * 4.6, pt.y + 2.5, pt.z - tangent.z * 4.6);
      const desiredTarget = new THREE.Vector3(lookPt.x, lookPt.y + 0.9, lookPt.z);

      const lerpAlpha = Math.min(1, delta * 4.2);
      camera.position.lerp(desiredCam, lerpAlpha);
      controls.target.lerp(desiredTarget, lerpAlpha);
      controls.update();
      return;
    }

    if (scene !== "opening" || isTransitioning) return;
    if (driftStartTimeRef.current === null) {
      driftStartTimeRef.current = clock.getElapsedTime();
    }
    const t = clock.getElapsedTime() - driftStartTimeRef.current;
    const ramp = THREE.MathUtils.smoothstep(t, 0, 2.0);
    camera.position.x = 6.2 + Math.sin(t * 0.22) * 1.15 * ramp;
    camera.position.y = 4.6 + Math.sin(t * 0.16) * 0.22 * ramp;
    camera.position.z = 11.8;
    controls.target.set(0, 1.4, -4.5);
    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={!isTransitioning && scene !== "opening" && !navPlaying}
      enableDamping
      dampingFactor={0.08}
      minDistance={3.5}
      maxDistance={95}
      maxPolarAngle={Math.PI / 2.15}
    />
  );
}
