"use client";

import { ArrowRight } from "lucide-react";
import { OPENING_DIALOGUE } from "@/data/characters";
import { useDialogueStore } from "@/stores/dialogueStore";
import { useExperienceStore } from "@/stores/experienceStore";

export function OpeningScene() {
  const scene = useExperienceStore((s) => s.scene);
  const enterVenue = useExperienceStore((s) => s.enterVenue);
  const startSequence = useDialogueStore((s) => s.startSequence);

  if (scene !== "opening") return null;

  const handleEnter = () => {
    enterVenue();
    startSequence(OPENING_DIALOGUE);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-gradient-to-tr from-zinc-950/95 via-zinc-950/50 to-transparent p-6 md:p-14">
      <div className="max-w-lg space-y-5 rounded-3xl bg-zinc-950/55 backdrop-blur-md border border-amber-200/15 p-7 md:p-9 shadow-[0_24px_80px_rgba(0,0,0,0.65)]">
        <div className="inline-flex items-center gap-3 text-[11px] font-medium tracking-[0.24em] text-amber-100/90 uppercase">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.8)]" />
          <span>Winter Wedding · 20 December</span>
          <span className="h-px w-10 bg-gradient-to-r from-amber-200/70 to-transparent" />
        </div>

        <h1 className="font-serif text-6xl md:text-8xl tracking-tight text-white font-medium leading-[0.95] drop-shadow-[0_4px_20px_rgba(0,0,0,0.55)]">
          Milaap
        </h1>

        <p className="text-sm md:text-base text-zinc-200 max-w-md leading-relaxed">
          400 guests across 50 tables. Seat every family with winter warmth, clear
          accessible routes, and zero table conflicts.
        </p>

        <div className="pt-2">
          <button
            type="button"
            onClick={handleEnter}
            className="btn-champagne relative z-50 cursor-pointer inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full font-medium text-sm shadow-lg"
          >
            <span>Enter Venue</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
