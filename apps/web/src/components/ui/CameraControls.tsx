"use client";

import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  RotateCw,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Crosshair,
} from "lucide-react";
import { useExperienceStore } from "@/stores/experienceStore";

function dispatchCamera(action: string) {
  window.dispatchEvent(new CustomEvent("milaap-camera", { detail: action }));
}

export function CameraControls() {
  const activeDrawer = useExperienceStore((s) => s.activeDrawer);
  const cameraMode = useExperienceStore((s) => s.cameraMode);
  if (activeDrawer !== "none") return null;

  const is2d = cameraMode === "overview";
  const is3d = cameraMode === "establishing" || cameraMode === "inspection";

  const btnCls =
    "p-1.5 rounded-lg text-zinc-300 hover:text-white hover:bg-white/[0.1] transition-colors";

  return (
    <div
      className="fixed bottom-4 left-4 z-20 pointer-events-auto luxury-panel p-1.5 rounded-2xl flex items-center gap-1"
      title="2D / 3D View & Camera Controls"
    >
      {/* 2D / 3D Toggle */}
      <div className="flex items-center gap-0.5 rounded-xl bg-white/[0.04] p-0.5">
        <button
          onClick={() => dispatchCamera("view_2d")}
          className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
            is2d ? "bg-white/15 text-white" : "text-zinc-400 hover:text-zinc-200"
          }`}
          title="Top-down 2D floor plan view"
        >
          2D
        </button>
        <button
          onClick={() => dispatchCamera("view_3d")}
          className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
            is3d ? "bg-white/15 text-white" : "text-zinc-400 hover:text-zinc-200"
          }`}
          title="Angled 3D ballroom view"
        >
          3D
        </button>
      </div>

      <div className="h-4 w-px bg-white/10" />
      {/* Pan Controls */}
      <div className="flex items-center gap-0.5">
        <button onClick={() => dispatchCamera("pan_left")} className={btnCls} aria-label="Pan left" title="Pan left">
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => dispatchCamera("pan_up")} className={btnCls} aria-label="Pan forward" title="Pan up">
          <ArrowUp className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => dispatchCamera("pan_down")} className={btnCls} aria-label="Pan back" title="Pan down">
          <ArrowDown className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => dispatchCamera("pan_right")} className={btnCls} aria-label="Pan right" title="Pan right">
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="h-4 w-px bg-white/10" />

      {/* Rotate & Zoom */}
      <div className="flex items-center gap-0.5">
        <button onClick={() => dispatchCamera("rotate_left")} className={btnCls} aria-label="Rotate left" title="Rotate left">
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => dispatchCamera("rotate_right")} className={btnCls} aria-label="Rotate right" title="Rotate right">
          <RotateCw className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => dispatchCamera("zoom_in")} className={btnCls} aria-label="Zoom in" title="Zoom in">
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => dispatchCamera("zoom_out")} className={btnCls} aria-label="Zoom out" title="Zoom out">
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="h-4 w-px bg-white/10" />

      <button onClick={() => dispatchCamera("reset")} className={btnCls} aria-label="Reset view" title="Reset to full venue view">
        <Crosshair className="w-3.5 h-3.5 text-amber-200" />
      </button>
    </div>
  );
}
