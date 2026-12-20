"use client";

import { useState } from "react";
import { MessageSquareText, Check, X, Play, AlertCircle } from "lucide-react";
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
  const tables = usePlanningStore((s) => s.tables);
  const assignments = usePlanningStore((s) => s.assignments);
  const constraints = usePlanningStore((s) => s.constraints);
  const addConstraint = usePlanningStore((s) => s.addConstraint);
  const runSolve = usePlanningStore((s) => s.runSolve);
  const isSolving = usePlanningStore((s) => s.isSolving);
  const startSequence = useDialogueStore((s) => s.startSequence);

  const [instruction, setInstruction] = useState(SAMPLE_PROMPT);
  const [proposed, setProposed] = useState<ConstraintRule[]>([]);
  const [clarifications, setClarifications] = useState<string[]>([]);
  const [summary, setSummary] = useState<string | null>(null);
  const [provider, setProvider] = useState<string | null>(null);
  const [isInterpreting, setIsInterpreting] = useState(false);

  if (activeDrawer !== "assistant") return null;

  const guestNameById = new Map(guests.map((g) => [g.guest_id, g.name]));
  const tableLabelById = new Map(tables.map((t) => [t.table_id, t.label]));

  const handleInterpret = async () => {
    setIsInterpreting(true);
    setClarifications([]);
    setSummary(null);
    setProvider(null);
    try {
      const res = await fetch("/api/interpret", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instruction, guests, tables, assignments }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        setProposed([]);
        setClarifications([data.error ?? "Failed to interpret instruction."]);
        return;
      }
      setProposed(data.proposed_constraints ?? []);
      setClarifications(data.needs_clarification ?? []);
      setSummary(data.summary ?? null);
      setProvider(data.provider ?? null);
    } catch (err) {
      setClarifications([err instanceof Error ? err.message : "Network error while interpreting."]);
    } finally {
      setIsInterpreting(false);
    }
  };

  const toggleProposedPriority = (constraintId: string) => {
    setProposed((prev) =>
      prev.map((rule) =>
        rule.constraint_id === constraintId
          ? { ...rule, priority: rule.priority === "hard" ? "soft" : "hard" }
          : rule
      )
    );
  };

  const removeProposed = (constraintId: string) => {
    setProposed((prev) => prev.filter((rule) => rule.constraint_id !== constraintId));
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
          <MessageSquareText className="w-4 h-4 text-amber-200" />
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
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !isInterpreting) {
                e.preventDefault();
                void handleInterpret();
              }
            }}
            rows={3}
            className="w-full rounded-xl bg-white/[0.04] border border-white/[0.1] p-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-200/40 transition-colors"
            placeholder="Ask about seating or add a rule (e.g. Move Uncle Raj to Table 10)..."
          />
          <button
            onClick={handleInterpret}
            disabled={isInterpreting}
            className="btn-champagne w-full py-2.5 rounded-xl font-semibold text-sm disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <MessageSquareText className="w-3.5 h-3.5" />
            {isInterpreting ? "Thinking..." : "Ask or Add Constraint"}
          </button>
        </div>

        {summary && (
          <div className="luxury-card rounded-xl p-3.5 border-l-2 border-l-amber-200/70 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-amber-200/90">
                <MessageSquareText className="w-3 h-3" />
                <span>Assistant</span>
              </div>
              {provider && (
                <span
                  title={provider}
                  className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.08] text-[10px] text-zinc-400 truncate max-w-[160px]"
                >
                  {provider.replace(/^openrouter:/, "").replace(/:free$/, "")}
                </span>
              )}
            </div>
            <p className="text-[13px] text-zinc-100 leading-relaxed">{summary}</p>
          </div>
        )}

        {clarifications.length > 0 && (
          <div className="rounded-xl p-3.5 bg-terracotta/10 border border-terracotta/30 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-terracotta">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>Needs Clarification</span>
            </div>
            <div className="text-xs text-zinc-200 leading-relaxed space-y-1">
              {clarifications.map((c, idx) => (
                <p key={idx}>{c}</p>
              ))}
            </div>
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
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-semibold text-champagne uppercase">
                    {rule.type.replaceAll("_", " ")}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleProposedPriority(rule.constraint_id)}
                      title="Click to toggle hard/soft priority"
                      className={`px-2 py-0.5 rounded-full text-[10px] uppercase transition-colors ${
                        rule.priority === "hard"
                          ? "bg-terracotta/25 text-terracotta border border-terracotta/40"
                          : "bg-sage/25 text-sage border border-sage/40"
                      }`}
                    >
                      {rule.priority}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeProposed(rule.constraint_id)}
                      title="Remove rule"
                      className="p-0.5 rounded text-zinc-400 hover:text-white hover:bg-white/[0.08]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-ivory/90">{rule.reason}</p>
                <p className="text-[11px] text-softgrey/65">
                  Guests:{" "}
                  {rule.guest_ids
                    .map((gid) => guestNameById.get(gid) ?? gid)
                    .join(", ")}
                  {rule.zone ? ` · Zone: ${rule.zone}` : ""}
                  {rule.table_id
                    ? ` · Table: ${tableLabelById.get(rule.table_id) ?? rule.table_id}`
                    : ""}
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
