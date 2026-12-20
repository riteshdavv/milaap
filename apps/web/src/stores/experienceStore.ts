import { create } from "zustand";
import type { CameraMode, SceneMode } from "@/types/milaap";

export type VenueOverlayMode = "normal" | "winter" | "accessibility" | "seating";

type ExperienceState = {
  scene: SceneMode;
  cameraMode: CameraMode;
  venueMode: VenueOverlayMode;
  isTransitioning: boolean;
  selectedTableId: string | null;
  selectedGuestId: string | null;
  activeAccessGuestId: string | null;
  activeDrawer: "none" | "guests" | "assistant" | "reopt" | "architecture";
  showHeatmap: boolean;
  hasSeenWinterWalkthrough: boolean;
  inspectHintDismissed: boolean;
  navPlaying: boolean;
  navTarget: "stage" | "return" | "entrance";
  navProgress: number;
  setScene: (scene: SceneMode) => void;
  setCameraMode: (mode: CameraMode) => void;
  setVenueMode: (mode: VenueOverlayMode) => void;
  markWinterWalkthroughSeen: () => void;
  dismissInspectHint: () => void;
  setTransitioning: (val: boolean) => void;
  enterVenue: () => void;
  inspectTable: (tableId: string) => void;
  returnToOverview: () => void;
  setSelectedGuestId: (guestId: string | null) => void;
  setActiveAccessGuestId: (guestId: string | null) => void;
  setActiveDrawer: (drawer: ExperienceState["activeDrawer"]) => void;
  toggleHeatmap: () => void;
  setNavPlaying: (playing: boolean) => void;
  setNavTarget: (target: "stage" | "return" | "entrance") => void;
  setNavProgress: (progress: number) => void;
  stopNavigation: () => void;
};

export const useExperienceStore = create<ExperienceState>((set) => ({
  scene: "opening",
  cameraMode: "establishing",
  venueMode: "seating",
  isTransitioning: false,
  selectedTableId: null,
  selectedGuestId: null,
  activeAccessGuestId: null,
  activeDrawer: "none",
  showHeatmap: true,
  hasSeenWinterWalkthrough: false,
  inspectHintDismissed: false,
  navPlaying: false,
  navTarget: "stage",
  navProgress: 0,

  setScene: (scene) => set({ scene }),
  setCameraMode: (cameraMode) => set({ cameraMode }),
  setVenueMode: (venueMode) =>
    set({
      venueMode,
      showHeatmap: venueMode === "winter",
      ...(venueMode !== "accessibility" ? { navPlaying: false, navProgress: 0 } : {}),
    }),
  markWinterWalkthroughSeen: () => set({ hasSeenWinterWalkthrough: true }),
  dismissInspectHint: () => set({ inspectHintDismissed: true }),
  setTransitioning: (isTransitioning) => set({ isTransitioning }),

  enterVenue: () =>
    set({
      scene: "intro",
      cameraMode: "establishing",
      selectedTableId: null,
    }),

  inspectTable: (tableId) =>
    set({
      scene: "table_inspection",
      cameraMode: "inspection",
      selectedTableId: tableId,
      selectedGuestId: null,
    }),

  returnToOverview: () =>
    set({
      scene: "venue_overview",
      cameraMode: "overview",
      selectedTableId: null,
      selectedGuestId: null,
      navPlaying: false,
      navProgress: 0,
    }),

  setSelectedGuestId: (selectedGuestId) => set({ selectedGuestId }),
  setActiveAccessGuestId: (activeAccessGuestId) =>
    set({ activeAccessGuestId, navPlaying: false, navProgress: 0 }),
  setActiveDrawer: (activeDrawer) => set({ activeDrawer }),
  toggleHeatmap: () => set((s) => ({ showHeatmap: !s.showHeatmap })),
  setNavPlaying: (navPlaying) => set({ navPlaying }),
  setNavTarget: (navTarget) => set({ navTarget, navProgress: 0, navPlaying: false }),
  setNavProgress: (navProgress) => set({ navProgress }),
  stopNavigation: () =>
    set({
      navPlaying: false,
      navProgress: 0,
      scene: "venue_overview",
      cameraMode: "overview",
    }),
}));
