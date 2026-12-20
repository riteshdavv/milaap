"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Play,
  Pause,
  Navigation,
  ArrowUp,
  CornerUpLeft,
  CornerUpRight,
  MapPin,
  X,
  MessageSquareText,
  Users,
  UserPlus,
  GitBranch,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Download,
  FileText,
  FileSpreadsheet,
  Printer,
  Upload,
  AlertTriangle,
} from "lucide-react";
import { useExperienceStore } from "@/stores/experienceStore";
import { usePlanningStore } from "@/stores/planningStore";
import { useDialogueStore } from "@/stores/dialogueStore";
import {
  WINTER_WALKTHROUGH_DIALOGUE,
  buildPostSolveDialogue,
} from "@/data/characters";
import { LateRsvpModal } from "@/components/planning/LateRsvpModal";
import { CsvImportModal } from "@/components/planning/CsvImportModal";
import { CameraControls } from "@/components/ui/CameraControls";
import {
  downloadFloorPlanSvg,
  openPrintableFloorPlan,
} from "@/lib/exportFloorPlan";
import {
  downloadSeatingCsv,
  downloadSeatingJson,
} from "@/lib/exportSeatingCsv";
import { buildAccessRoutes } from "@/lib/accessRoute";

export function HUD() {
  const scene = useExperienceStore((s) => s.scene);
  const cameraMode = useExperienceStore((s) => s.cameraMode);
  const venueMode = useExperienceStore((s) => s.venueMode);
  const activeDrawer = useExperienceStore((s) => s.activeDrawer);
  const setActiveDrawer = useExperienceStore((s) => s.setActiveDrawer);
  const setVenueMode = useExperienceStore((s) => s.setVenueMode);
  const inspectTable = useExperienceStore((s) => s.inspectTable);
  const hasSeenWinterWalkthrough = useExperienceStore((s) => s.hasSeenWinterWalkthrough);
  const markWinterWalkthroughSeen = useExperienceStore((s) => s.markWinterWalkthroughSeen);
  const returnToOverview = useExperienceStore((s) => s.returnToOverview);
  const activeAccessGuestId = useExperienceStore((s) => s.activeAccessGuestId);
  const setActiveAccessGuestId = useExperienceStore((s) => s.setActiveAccessGuestId);
  const navPlaying = useExperienceStore((s) => s.navPlaying);
  const navTarget = useExperienceStore((s) => s.navTarget);
  const navProgress = useExperienceStore((s) => s.navProgress);
  const setNavPlaying = useExperienceStore((s) => s.setNavPlaying);
  const setNavTarget = useExperienceStore((s) => s.setNavTarget);
  const setNavProgress = useExperienceStore((s) => s.setNavProgress);
  const stopNavigation = useExperienceStore((s) => s.stopNavigation);

  const guests = usePlanningStore((s) => s.guests);
  const tables = usePlanningStore((s) => s.tables);
  const eventName = usePlanningStore((s) => s.eventName);
  const assignments = usePlanningStore((s) => s.assignments);
  const highlightedTableIds = usePlanningStore((s) => s.highlightedTableIds);
  const planVersion = usePlanningStore((s) => s.planVersion);
  const lastSolve = usePlanningStore((s) => s.lastSolve);
  const liveValidation = usePlanningStore((s) => s.liveValidation);
  const isSolving = usePlanningStore((s) => s.isSolving);
  const error = usePlanningStore((s) => s.error);
  const runSolve = usePlanningStore((s) => s.runSolve);

  const [dataMenuOpen, setDataMenuOpen] = useState(false);
  const [lateRsvpOpen, setLateRsvpOpen] = useState(false);
  const [csvImportOpen, setCsvImportOpen] = useState(false);

  const startSequence = useDialogueStore((s) => s.startSequence);
  const dialogueActive = useDialogueStore((s) => s.active);
  const activePointer = useDialogueStore((s) =>
    s.active && s.currentId ? s.lines[s.currentId]?.pointer : undefined
  );

  const navInfo = useMemo(() => {
    if (venueMode !== "accessibility") return null;
    return buildAccessRoutes({ activeAccessGuestId, guests, tables, assignments });
  }, [venueMode, activeAccessGuestId, guests, tables, assignments]);

  // Escape in Access mode: 1st press stops follow-cam to 2D overview, 2nd press closes path & inspects seat's table
  useEffect(() => {
    if (venueMode !== "accessibility" || dialogueActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (navPlaying || navProgress > 0) {
        stopNavigation();
        return;
      }
      const targetTableId = navInfo?.table?.table_id ?? null;
      setActiveAccessGuestId(null);
      setVenueMode("seating");
      if (targetTableId) {
        inspectTable(targetTableId);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    venueMode,
    dialogueActive,
    navPlaying,
    navProgress,
    navInfo,
    stopNavigation,
    setActiveAccessGuestId,
    setVenueMode,
    inspectTable,
  ]);

  if (scene === "opening") return null;

  const toggleDrawer = (target: "guests" | "assistant" | "architecture") => {
    setActiveDrawer(activeDrawer === target ? "none" : target);
  };

  const handleOptimise = async () => {
    const res = await runSolve();
    if (res && (res.status === "OPTIMAL" || res.status === "FEASIBLE")) {
      const latestState = usePlanningStore.getState();
      startSequence(
        buildPostSolveDialogue({
          planVersion: res.plan_version,
          guests: latestState.guests,
          tables: latestState.tables,
          assignments: res.assignments,
        })
      );
    }
  };

  const handleLateRsvp = () => {
    setLateRsvpOpen(true);
  };

  const hasViolations = Boolean(liveValidation && !liveValidation.valid);

  return (
    <>
      <header className="fixed top-4 inset-x-4 z-20 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
        {/* Left: Compact Brand + Status Pill */}
        <div className="pointer-events-auto luxury-panel flex items-center gap-3 px-3.5 py-2 rounded-2xl max-w-full">
          <div className="flex items-center gap-2">
            <span className="font-serif text-base text-white font-semibold tracking-tight">
              Milaap
            </span>
            {planVersion > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-white/[0.08] text-zinc-300 text-[10px] font-medium tabular-nums">
                v{planVersion}
              </span>
            )}
          </div>

          <span className="text-[11px] text-zinc-400 tabular-nums whitespace-nowrap hidden sm:inline">
            {guests.length} guests · {tables.length} tables
            {lastSolve?.solver_metrics?.runtime_ms
              ? ` · ${(lastSolve.solver_metrics.runtime_ms / 1000).toFixed(1)}s`
              : ""}
          </span>

          {(lastSolve || liveValidation) && (
            <div
              className={`flex items-center gap-1.5 pl-2.5 border-l border-white/10 whitespace-nowrap text-[11px] font-medium ${
                hasViolations
                  ? "text-terracotta"
                  : lastSolve?.validation?.valid ?? true
                    ? "text-emerald-400"
                    : "text-rose-400"
              }`}
            >
              {hasViolations ? (
                <>
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{liveValidation!.violations.length} issue(s)</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{lastSolve?.status ?? "VALID"}</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Right: Clean, Ghost-Hierarchy Action Bar */}
        <div className="pointer-events-auto luxury-panel flex flex-wrap items-center gap-1 px-2 py-1.5 rounded-2xl max-w-full">
          {/* Primary CTA */}
          <div className="relative">
            <button
              onClick={handleOptimise}
              disabled={isSolving || guests.length === 0}
              className={`btn-champagne px-3.5 py-1.5 rounded-xl font-semibold text-xs flex items-center gap-1.5 disabled:opacity-50 ${
                activePointer === "optimise"
                  ? "ring-2 ring-amber-300 ring-offset-2 ring-offset-zinc-950 shadow-[0_0_24px_rgba(252,211,77,0.65)]"
                  : !dialogueActive && planVersion === 0 && !isSolving
                    ? "ring-2 ring-amber-300/70 shadow-[0_0_18px_rgba(252,211,77,0.45)]"
                    : ""
              }`}
            >
              {isSolving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>{isSolving ? "Solving..." : "Optimise"}</span>
            </button>
            {(activePointer === "optimise" || (!dialogueActive && planVersion === 0 && !isSolving)) && (
              <div className="pointer-events-none absolute top-full left-1/2 -translate-x-1/2 mt-2.5 z-50 flex flex-col items-center animate-bounce">
                <span className="w-2.5 h-2.5 rotate-45 bg-amber-300 -mb-1.5" />
                <div className="px-2.5 py-1 rounded-lg bg-amber-300 text-zinc-950 text-[10px] font-bold tracking-wider uppercase whitespace-nowrap shadow-lg">
                  {activePointer === "optimise" ? "Click to Solve" : "Click Optimise"}
                </div>
              </div>
            )}
          </div>

          {/* Secondary Re-opt Action */}
          <button
            onClick={handleLateRsvp}
            disabled={isSolving || guests.length === 0}
            className={`px-3 py-1.5 rounded-xl font-medium text-xs text-amber-200 bg-amber-300/10 hover:bg-amber-300/20 transition-colors flex items-center gap-1.5 disabled:opacity-50 ${
              activePointer === "assistant_guests"
                ? "ring-2 ring-amber-300/80 shadow-[0_0_18px_rgba(252,211,77,0.45)]"
                : ""
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Late RSVP</span>
          </button>

          <div className="h-4 w-px bg-white/10 mx-1 hidden sm:block" />

          {/* Ghost Drawer Toggles */}
          <div className="relative flex items-center gap-1">
            <button
              onClick={() => toggleDrawer("assistant")}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors flex items-center gap-1.5 ${
                activeDrawer === "assistant"
                  ? "bg-white/15 text-white"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.07]"
              } ${
                activePointer === "assistant_guests"
                  ? "ring-2 ring-amber-300/80 shadow-[0_0_18px_rgba(252,211,77,0.45)]"
                  : ""
              }`}
            >
              <MessageSquareText className="w-3.5 h-3.5" />
              <span>Assistant</span>
            </button>

            <button
              onClick={() => toggleDrawer("guests")}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors flex items-center gap-1.5 ${
                activeDrawer === "guests"
                  ? "bg-white/15 text-white"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.07]"
              } ${
                activePointer === "assistant_guests"
                  ? "ring-2 ring-amber-300/80 shadow-[0_0_18px_rgba(252,211,77,0.45)]"
                  : ""
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Guests</span>
            </button>
            {activePointer === "assistant_guests" && (
              <div className="pointer-events-none absolute top-full left-1/2 -translate-x-1/2 mt-2.5 z-50 flex flex-col items-center animate-bounce">
                <span className="w-2.5 h-2.5 rotate-45 bg-amber-300 -mb-1.5" />
                <div className="px-2.5 py-1 rounded-lg bg-amber-300 text-zinc-950 text-[10px] font-bold tracking-wider uppercase whitespace-nowrap shadow-lg">
                  Rules &amp; Guest List
                </div>
              </div>
            )}
          </div>

          <button
            onClick={() => toggleDrawer("architecture")}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors flex items-center gap-1.5 ${
              activeDrawer === "architecture"
                ? "bg-white/15 text-white"
                : "text-zinc-300 hover:text-white hover:bg-white/[0.07]"
            }`}
            title="AWS Step Functions & Validation Proof"
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span className="hidden md:inline">AWS Proof</span>
          </button>

          <div className="h-4 w-px bg-white/10 mx-1 hidden sm:block" />

          {/* Unified Import / Export Data Menu */}
          <div className="relative">
            <button
              onClick={() => setDataMenuOpen((o) => !o)}
              disabled={tables.length === 0}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors flex items-center gap-1.5 disabled:opacity-50 ${
                dataMenuOpen
                  ? "bg-white/15 text-white"
                  : "text-zinc-300 hover:text-white hover:bg-white/[0.07]"
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Data</span>
            </button>

            {dataMenuOpen && (
              <div className="luxury-panel absolute right-0 mt-2 w-60 rounded-xl p-1.5 z-50 space-y-0.5">
                <button
                  onClick={() => {
                    setDataMenuOpen(false);
                    setCsvImportOpen(true);
                  }}
                  className="w-full px-3 py-2 rounded-lg text-left text-xs text-zinc-200 hover:bg-white/[0.08] flex items-center gap-2.5"
                >
                  <Upload className="w-3.5 h-3.5 text-sky-300" />
                  <span>Import Guest CSV...</span>
                </button>
                <div className="h-px bg-white/[0.07] my-1" />
                <button
                  onClick={() => {
                    setDataMenuOpen(false);
                    downloadFloorPlanSvg({
                      eventName,
                      planVersion,
                      tables,
                      guests,
                      assignments,
                      lastSolve,
                      highlightedTableIds,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-lg text-left text-xs text-zinc-200 hover:bg-white/[0.08] flex items-center gap-2.5"
                >
                  <FileText className="w-3.5 h-3.5 text-amber-200" />
                  <span>Export 2D Floor Plan (SVG)</span>
                </button>
                <button
                  onClick={() => {
                    setDataMenuOpen(false);
                    openPrintableFloorPlan({
                      eventName,
                      planVersion,
                      tables,
                      guests,
                      assignments,
                      lastSolve,
                      highlightedTableIds,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-lg text-left text-xs text-zinc-200 hover:bg-white/[0.08] flex items-center gap-2.5"
                >
                  <Printer className="w-3.5 h-3.5 text-amber-200" />
                  <span>Printable Plan + Roster (PDF)</span>
                </button>
                <button
                  onClick={() => {
                    setDataMenuOpen(false);
                    downloadSeatingCsv({ guests, tables, assignments, planVersion });
                  }}
                  className="w-full px-3 py-2 rounded-lg text-left text-xs text-zinc-200 hover:bg-white/[0.08] flex items-center gap-2.5"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Export Seating Roster (CSV)</span>
                </button>
                <button
                  onClick={() => {
                    setDataMenuOpen(false);
                    downloadSeatingJson({
                      eventName,
                      planVersion,
                      guests,
                      tables,
                      assignments,
                      lastSolve,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-lg text-left text-xs text-zinc-200 hover:bg-white/[0.08] flex items-center gap-2.5"
                >
                  <Download className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Export Plan Snapshot (JSON)</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Bottom-Center Floating Canvas Layer Switcher (hidden during intro story, visible during HUD guide) */}
      {(!dialogueActive || Boolean(activePointer)) && (
        <div
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-40 pointer-events-auto luxury-panel flex items-center gap-1 p-1 rounded-full ${
            activePointer === "layers"
              ? "ring-2 ring-amber-300 shadow-[0_0_24px_rgba(252,211,77,0.55)]"
              : ""
          }`}
        >
          {activePointer === "layers" && (
            <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2.5 z-50 flex flex-col items-center animate-bounce">
              <div className="px-2.5 py-1 rounded-lg bg-amber-300 text-zinc-950 text-[10px] font-bold tracking-wider uppercase whitespace-nowrap shadow-lg">
                Switch Venue Overlays
              </div>
              <span className="w-2.5 h-2.5 rotate-45 bg-amber-300 -mt-1.5" />
            </div>
          )}
          {(
            [
              ["normal", "Normal"],
              ["winter", "Winter"],
              ["accessibility", "Access"],
              ["seating", "Seating"],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              onClick={() => {
                setVenueMode(mode);
                if (mode === "winter" && !hasSeenWinterWalkthrough) {
                  markWinterWalkthroughSeen();
                  startSequence(WINTER_WALKTHROUGH_DIALOGUE);
                }
              }}
              className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors ${
                venueMode === mode
                  ? "bg-white/15 text-white shadow-sm"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {label}
            </button>
          ))}
          {cameraMode === "inspection" && (
            <>
              <div className="h-3.5 w-px bg-white/10 mx-0.5" />
              <button
                onClick={returnToOverview}
                className="px-3 py-1 rounded-full text-[11px] font-medium text-amber-200 hover:bg-white/[0.08] flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Overview</span>
              </button>
            </>
          )}
        </div>
      )}

      {error && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-30 w-full max-w-md px-4 py-2 rounded-xl bg-terracotta/95 text-ivory text-xs shadow-lg text-center">
          {error}
        </div>
      )}

      {/* Google Maps Turn-by-Turn Navigation Card (Access mode) */}
      {venueMode === "accessibility" && !dialogueActive && navInfo && (() => {
        const steps =
          navTarget === "stage"
            ? navInfo.stageSteps
            : navTarget === "return"
              ? navInfo.returnSteps
              : navInfo.entranceSteps;
        const totalDist =
          navTarget === "stage"
            ? navInfo.stageDistM
            : navTarget === "return"
              ? navInfo.returnDistM
              : navInfo.entranceDistM;
        const minClearance =
          navTarget === "stage"
            ? navInfo.stageClearanceM
            : navTarget === "return"
              ? navInfo.returnClearanceM
              : navInfo.entranceClearanceM;
        const remainingM = Math.max(0, Math.round(totalDist * (1 - navProgress)));
        const currentStep = [...steps].reverse().find((s) => navProgress >= s.at) ?? steps[0];
        const StepIcon =
          currentStep.icon === "left"
            ? CornerUpLeft
            : currentStep.icon === "right"
              ? CornerUpRight
              : currentStep.icon === "arrive"
                ? MapPin
                : ArrowUp;

        return (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 pointer-events-auto w-[min(94vw,36rem)] rounded-2xl bg-zinc-950/95 border border-white/15 shadow-[0_20px_56px_rgba(0,0,0,0.75)] overflow-hidden">
            {/* Top green Maps turn banner */}
            <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#0F5132] border-b border-emerald-400/25">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-400/20 border border-emerald-300/35 flex items-center justify-center shrink-0 text-emerald-100">
                  <StepIcon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">
                    {currentStep.instruction}
                  </div>
                  <div className="text-xs text-emerald-100/90 mt-0.5">
                    {navProgress >= 0.98
                      ? `${totalDist}m route · ${minClearance}m min clearance`
                      : `${remainingM}m remaining · ${navInfo.guest ? navInfo.guest.name : "Venue Spine"}`}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (navPlaying || navProgress > 0) {
                    stopNavigation();
                    return;
                  }
                  const targetTableId = navInfo?.table?.table_id ?? null;
                  setActiveAccessGuestId(null);
                  setVenueMode("seating");
                  if (targetTableId) {
                    inspectTable(targetTableId);
                  }
                }}
                title={
                  navPlaying || navProgress > 0
                    ? "Exit Navigation & Show Full 2D Route"
                    : "Close Path & Inspect Table"
                }
                className="p-1.5 rounded-lg text-emerald-100/85 hover:text-white hover:bg-white/15 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Bottom destination switcher & playback controls */}
            <div className="px-4 py-3 bg-zinc-950 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-900 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setNavTarget("stage")}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      navTarget === "stage"
                        ? "bg-[#1A73E8] text-white shadow-sm"
                        : "text-zinc-200 hover:text-white hover:bg-white/[0.06]"
                    }`}
                  >
                    Mandap ({navInfo.stageDistM}m)
                  </button>
                  <button
                    type="button"
                    onClick={() => setNavTarget("return")}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      navTarget === "return"
                        ? "bg-[#1A73E8] text-white shadow-sm"
                        : "text-zinc-200 hover:text-white hover:bg-white/[0.06]"
                    }`}
                  >
                    Back to Seat ({navInfo.returnDistM}m)
                  </button>
                  <button
                    type="button"
                    onClick={() => setNavTarget("entrance")}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      navTarget === "entrance"
                        ? "bg-[#1A73E8] text-white shadow-sm"
                        : "text-zinc-200 hover:text-white hover:bg-white/[0.06]"
                    }`}
                  >
                    Main Exit ({navInfo.entranceDistM}m)
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {navProgress >= 0.98 && !navPlaying ? (
                    <button
                      type="button"
                      onClick={() => {
                        setNavProgress(0);
                        setNavPlaying(true);
                      }}
                      className="px-3.5 py-1.5 rounded-xl bg-[#1A73E8] hover:bg-[#1765CC] text-white text-xs font-semibold flex items-center gap-1.5 shadow-md transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Replay</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setNavPlaying(!navPlaying)}
                      className="px-3.5 py-1.5 rounded-xl bg-[#1A73E8] hover:bg-[#1765CC] text-white text-xs font-semibold flex items-center gap-1.5 shadow-md transition-colors"
                    >
                      {navPlaying ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Navigation className="w-3.5 h-3.5" />
                          <span>{navProgress > 0 ? "Resume" : "Start Navigation"}</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Interactive progress scrub bar */}
              <input
                type="range"
                min={0}
                max={1}
                step={0.005}
                value={navProgress}
                onChange={(e) => {
                  setNavPlaying(false);
                  setNavProgress(Number(e.target.value));
                }}
                aria-label="Route navigation progress"
                className="w-full h-1.5 accent-[#1A73E8] cursor-pointer"
              />
            </div>
          </div>
        );
      })()}

      {(!dialogueActive || Boolean(activePointer)) && <CameraControls />}
      {activePointer === "camera" && (
        <div className="pointer-events-none fixed bottom-16 left-6 z-50 flex flex-col items-start animate-bounce">
          <div className="px-2.5 py-1 rounded-lg bg-amber-300 text-zinc-950 text-[10px] font-bold tracking-wider uppercase whitespace-nowrap shadow-lg">
            2D / 3D &amp; Camera Controls
          </div>
          <span className="w-2.5 h-2.5 rotate-45 bg-amber-300 -mt-1.5 ml-6" />
        </div>
      )}
      <LateRsvpModal open={lateRsvpOpen} onClose={() => setLateRsvpOpen(false)} />
      <CsvImportModal open={csvImportOpen} onClose={() => setCsvImportOpen(false)} />
    </>
  );
}
