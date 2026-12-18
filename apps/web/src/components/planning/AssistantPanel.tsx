"use client";

import { useState } from "react";
import { Sparkles, Check, X, Play } from "lucide-react";
import { useExperienceStore } from "@/stores/experienceStore";
import { usePlanningStore } from "@/stores/planningStore";
import { useDialogueStore } from "@/stores/dialogueStore";
import { buildPostSolveDialogue } from "@/data/characters";
import type { ConstraintRule } from "@/types/milaap";

const SAMPLE_PROMPT =
  "Keep the grandparents in the warm central area, away from window draughts, and keep Uncle Raj and Uncle Dev at separate tables.";

export function AssistantPanel() {
  const activeDrawer = useExperienceStore((s) => s.activeDrawer);
  const setActiveDrawer = useExperienceStore((s) => s.setActiveDrawer);

  const guests = usePlanningStore((s) => s.guests);
  const constraints = usePlanningStore((s) => s.constraints);
  const addConstraint = usePlanningStore((s) => s.addConstraint);
  const runSolve = usePlanningStore((s) => s.runSolve);
  const isSolving = usePlanningStore((s) => s.isSolving);
  const startSequence = useDialogueStore((s) => s.startSequence);

  const [instruction, setInstruction] = useState(SAMPLE_PROMPT);
  const [proposed, setProposed] = useState<ConstraintRule[]>([]);
  const [clarifications, setClarifications] = useState<string[]>([]);
  const [summary, setSummary] = useState<string | null>(null);
  const [isInterpreting, setIsInterpreting] = useState(false);

  if (activeDrawer !== "assistant") return null;

  const handleInterpret = async () => {
    setIsInterpreting(true);
    setClarifications([]);
    setSummary(null);
    try {
      const res = await fetch("/api/interpret", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instruction, guests }),
      });
      const data = await res.json();
      setProposed(data.proposed_constraints ?? []);
      setClarifications(data.needs_clarification ?? []);
      setSummary(data.summary ?? null);
    } finally {
      setIsInterpreting(false);
    }
  };

  const handleConfirmAndSolve = async () => {
    const nextConstraints = [...constraints, ...proposed];
    for (const rule of proposed) addConstraint(rule);
    setProposed([]);
    setSummary("Constraints confirmed and passed to OR-Tools CP-SAT.");
    const res = await runSolve({ constraints: nextConstraints });
    if (res && (res.status === "OPTIMAL" || res.status === "FEASIBLE")) {
      const latestState = usePlanningStore.getState();
      setActiveDrawer("none");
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

  return (
    <aside className="luxury-panel fixed left-5 top-20 bottom-6 z-20 w-80 md:w-96 rounded-2xl flex flex-col overflow-hidden">
      <div className="p-5 border-b border-white/[0.08] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-200" />
          <h2 className="font-serif text-xl text-white font-semibold">Milaap Assistant</h2>
        </div>
        <button
          onClick={() => setActiveDrawer("none")}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 space-y-4 overflow-y-auto flex-1">
        <p className="text-xs text-softgrey/80 leading-relaxed">
          AI interprets natural-language instructions into explicit, reviewable constraints.
          <span className="text-champagne"> OR-Tools CP-SAT</span> makes the actual seating
          decision.
        </p>

        <div className="space-y-2">
          <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
            Planner Instruction
          </label>
          <textarea
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            rows={3}
            className="w-full rounded-xl bg-white/[0.04] border border-white/[0.1] p-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
            placeholder="e.g. Keep grandparents warm and separate Uncle Raj and Uncle Dev..."
          />
          <button
            onClick={handleInterpret}
            disabled={isInterpreting}
            className="btn-champagne w-full py-2.5 rounded-xl font-semibold text-sm disabled:opacity-50"
          >
            {isInterpreting ? "Interpreting..." : "Parse into Constraints"}
          </button>
        </div>

        {summary && (
          <div className="p-3 rounded-xl bg-espresso/60 border border-champagne/20 text-xs text-ivory/90">
            {summary}
          </div>
        )}

        {clarifications.length > 0 && (
          <div className="p-3 rounded-xl bg-terracotta/15 border border-terracotta/40 text-xs text-ivory space-y-1">
            {clarifications.map((c, idx) => (
              <p key={idx}>{c}</p>
            ))}
          </div>
        )}

        {proposed.length > 0 && (
          <div className="space-y-2.5">
            <div className="text-[11px] uppercase tracking-wider text-champagne">
              Proposed Rules ({proposed.length}) · Review Required
            </div>
            {proposed.map((rule) => (
              <div
                key={rule.constraint_id}
                className="luxury-card p-3.5 rounded-xl space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-champagne uppercase">
                    {rule.type.replaceAll("_", " ")}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] uppercase ${
                      rule.priority === "hard"
                        ? "bg-terracotta/25 text-terracotta border border-terracotta/40"
                        : "bg-sage/25 text-sage border border-sage/40"
                    }`}
                  >
                    {rule.priority}
                  </span>
                </div>
                <p className="text-xs text-ivory/90">{rule.reason}</p>
                <p className="text-[11px] text-softgrey/65">
                  Guests: {rule.guest_ids.join(", ")}
                  {rule.zone ? ` · Zone: ${rule.zone}` : ""}
                  {rule.confidence ? ` · Confidence: ${Math.round(rule.confidence * 100)}%` : ""}
                </p>
              </div>
            ))}

            <button
              onClick={handleConfirmAndSolve}
              disabled={isSolving}
              className="w-full py-2.5 rounded-xl bg-sage text-midnight font-semibold text-sm hover:bg-ivory transition-colors flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4" />
              <Play className="w-3.5 h-3.5" />
              {isSolving ? "Solving..." : "Confirm & Run OR-Tools Solver"}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
