"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { usePlanningStore } from "@/stores/planningStore";
import { OpeningScene } from "@/components/scenes/OpeningScene";
import { VenueErrorBoundary } from "@/components/venue/VenueErrorBoundary";

const VenueCanvas = dynamic(
  () => import("@/components/venue/VenueCanvas").then((mod) => mod.VenueCanvas),
  { ssr: false }
);
import { DialogueBox } from "@/components/characters/DialogueBox";
import { HUD } from "@/components/ui/HUD";
import { TableInspector } from "@/components/planning/TableInspector";
import { AssistantPanel } from "@/components/planning/AssistantPanel";
import { GuestDirectory } from "@/components/planning/GuestDirectory";
import { ArchitectureModal } from "@/components/planning/ArchitectureModal";

export default function HomePage() {
  const loadDefaultDataset = usePlanningStore((s) => s.loadDefaultDataset);

  useEffect(() => {
    loadDefaultDataset();
  }, [loadDefaultDataset]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-midnight">
      <VenueErrorBoundary>
        <VenueCanvas />
      </VenueErrorBoundary>
      <OpeningScene />
      <HUD />
      <TableInspector />
      <AssistantPanel />
      <GuestDirectory />
      <ArchitectureModal />
      <DialogueBox />
    </main>
  );
}
