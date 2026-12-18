"use client";

import { X, CheckCircle2, Cpu, GitBranch, ShieldCheck } from "lucide-react";
import { useExperienceStore } from "@/stores/experienceStore";
import { usePlanningStore } from "@/stores/planningStore";

export function ArchitectureModal() {
  const activeDrawer = useExperienceStore((s) => s.activeDrawer);
  const setActiveDrawer = useExperienceStore((s) => s.setActiveDrawer);

  const lastSolve = usePlanningStore((s) => s.lastSolve);
  const planVersion = usePlanningStore((s) => s.planVersion);

  if (activeDrawer !== "architecture" && activeDrawer !== "reopt") return null;

  return (
    <aside className="luxury-panel fixed left-5 top-20 bottom-6 z-20 w-80 md:w-[26rem] rounded-2xl flex flex-col overflow-hidden">
      <div className="p-5 border-b border-white/[0.08] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-amber-200" />
          <h2 className="font-serif text-xl text-white font-semibold">Step Functions &amp; Proof</h2>
        </div>
        <button
          onClick={() => setActiveDrawer("none")}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
        {/* AWS Stack Summary */}
        <div className="luxury-card p-3.5 rounded-xl space-y-1.5">
          <div className="text-[11px] uppercase tracking-wider text-champagne font-semibold">
            3-Tier AWS Architecture
          </div>
          <p className="text-ivory/90">
            <span className="text-champagne font-medium">AWS Amplify Hosting:</span> Next.js +
            React Three Fiber 3D Venue
          </p>
          <p className="text-ivory/90">
            <span className="text-champagne font-medium">AWS Step Functions:</span> Orchestrates
            Validate → Solve → Verify → Persist
          </p>
          <p className="text-ivory/90">
            <span className="text-champagne font-medium">AWS Lambda (Container):</span> Stateless
            Python + OR-Tools CP-SAT Solver
          </p>
        </div>

        {/* Live Step Functions Execution Trace */}
        {lastSolve?.workflow_trace && (
          <div className="space-y-2">
            <div className="text-[11px] uppercase tracking-wider text-champagne font-semibold flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" /> State Machine Execution (Plan v{planVersion})
            </div>
            <div className="space-y-1.5">
              {lastSolve.workflow_trace.map((step, i) => (
                <div
                  key={step.name}
                  className="luxury-card p-3 rounded-xl flex items-start justify-between gap-2"
                >
                  <div>
                    <div className="font-medium text-ivory flex items-center gap-1.5">
                      <span className="text-champagne">{i + 1}.</span>
                      <span>{step.name}</span>
                    </div>
                    <p className="text-[11px] text-softgrey/70 mt-0.5">{step.detail}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="px-1.5 py-0.5 rounded bg-sage/20 text-sage text-[10px] font-medium">
                      {step.status}
                    </span>
                    <div className="text-[10px] text-softgrey/60 mt-1">{step.durationMs} ms</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Dynamic Re-optimisation Diff */}
        {lastSolve?.changes && (
          <div className="p-3.5 rounded-xl bg-terracotta/15 border border-terracotta/40 space-y-2.5">
            <div className="text-[11px] uppercase tracking-wider text-terracotta font-semibold">
              Dynamic Re-Optimisation Summary
            </div>
            {lastSolve.changes.summary && (
              <p className="text-xs font-medium text-ivory">{lastSolve.changes.summary}</p>
            )}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2 rounded-lg bg-midnight/70">
                <div className="text-lg font-serif text-sage">
                  {lastSolve.changes.unchanged_guests}
                </div>
                <div className="text-[10px] text-softgrey/70">Unchanged</div>
              </div>
              <div className="p-2 rounded-lg bg-midnight/70">
                <div className="text-lg font-serif text-champagne">
                  {lastSolve.changes.moved_guests}
                </div>
                <div className="text-[10px] text-softgrey/70">
                  Moved{lastSolve.changes.moved_groups !== undefined ? ` (${lastSolve.changes.moved_groups} grp)` : ""}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-midnight/70">
                <div className="text-lg font-serif text-terracotta">
                  {lastSolve.changes.newly_seated_guests}
                </div>
                <div className="text-[10px] text-softgrey/70">New RSVP</div>
              </div>
            </div>
            {lastSolve.changes.moves.length > 0 && (
              <div className="space-y-1 max-h-28 overflow-y-auto pt-1 border-t border-terracotta/25">
                {lastSolve.changes.moves.slice(0, 8).map((m) => (
                  <div
                    key={m.guest_id}
                    className="flex items-center justify-between text-[11px] text-ivory/85"
                  >
                    <span className="truncate pr-2">{m.guest_name ?? m.guest_id}</span>
                    <span className="text-champagne shrink-0 tabular-nums">
                      {m.from_table_id} → {m.to_table_id}
                    </span>
                  </div>
                ))}
                {lastSolve.changes.moves.length > 8 && (
                  <div className="text-[10px] text-softgrey/60">
                    +{lastSolve.changes.moves.length - 8} more move(s)
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Independent Validator Checks */}
        {lastSolve?.validation && (
          <div className="p-3.5 rounded-xl bg-espresso/60 border border-sage/30 space-y-2">
            <div className="text-[11px] uppercase tracking-wider text-sage font-semibold flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" /> Independent Plan Validation
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              {Object.entries(lastSolve.validation.checks).map(([key, ok]) => (
                <div key={key} className="flex items-center gap-1.5 text-ivory/90">
                  <CheckCircle2
                    className={`w-3.5 h-3.5 ${ok ? "text-sage" : "text-terracotta"}`}
                  />
                  <span className="truncate">{key.replaceAll("_", " ")}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {!lastSolve && (
          <div className="text-center py-8 text-softgrey/60">
            Click <span className="text-champagne">Optimise Plan</span> to execute the solver and
            inspect Step Functions metrics.
          </div>
        )}
      </div>
    </aside>
  );
}
