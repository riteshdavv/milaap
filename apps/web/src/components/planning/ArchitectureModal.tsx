"use client";

import { useState } from "react";
import {
  X,
  CheckCircle2,
  GitBranch,
  ShieldCheck,
  Layers,
  Cpu,
  Globe,
  Workflow,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import { useExperienceStore } from "@/stores/experienceStore";
import { usePlanningStore } from "@/stores/planningStore";

function formatDuration(ms: number): string {
  if (ms >= 1000) return `${(ms / 1000).toFixed(ms >= 10000 ? 1 : 2)} s`;
  return `${ms} ms`;
}

export function ArchitectureModal() {
  const activeDrawer = useExperienceStore((s) => s.activeDrawer);
  const setActiveDrawer = useExperienceStore((s) => s.setActiveDrawer);
  const inspectTable = useExperienceStore((s) => s.inspectTable);

  const lastSolve = usePlanningStore((s) => s.lastSolve);
  const planVersion = usePlanningStore((s) => s.planVersion);
  const tables = usePlanningStore((s) => s.tables);

  const [tab, setTab] = useState<"proof" | "stack">("proof");
  const [showAllMoves, setShowAllMoves] = useState(false);

  if (activeDrawer !== "architecture" && activeDrawer !== "reopt") return null;

  const tableLabelMap = new Map(tables.map((t) => [t.table_id, t.label]));
  const formatTable = (id: string) => {
    const label = tableLabelMap.get(id);
    if (label) return label;
    const m = id.match(/^tbl_0*(\d+)$/i);
    return m ? `Table ${m[1]}` : id;
  };

  const trace = lastSolve?.workflow_trace ?? [];
  const totalDurationMs = Math.max(
    1,
    trace.reduce((acc, s) => acc + (s.durationMs || 0), 0)
  );

  return (
    <aside className="luxury-panel fixed left-5 top-20 bottom-6 z-20 w-80 md:w-[26rem] rounded-2xl flex flex-col overflow-hidden">
      {/* Subtle top champagne glow */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-amber-300/[0.07] via-amber-200/[0.02] to-transparent" />

      {/* Header */}
      <div className="relative shrink-0 px-5 pt-4 pb-3 border-b border-white/[0.08] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-amber-300/10 border border-amber-200/20 flex items-center justify-center text-amber-200 shrink-0">
              <GitBranch className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-serif text-xl text-white font-semibold truncate leading-none">
                  Step Functions &amp; Proof
                </h2>
                {planVersion > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 shrink-0 tabular-nums">
                    v{planVersion}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveDrawer("none")}
            aria-label="Close Step Functions drawer"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Tab Switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.07]">
          <button
            type="button"
            onClick={() => setTab("proof")}
            className={`py-1.5 rounded-lg text-[11px] font-medium transition-all flex items-center justify-center gap-1.5 ${
              tab === "proof"
                ? "bg-amber-300/15 text-amber-100 border border-amber-200/30 shadow-sm"
                : "text-zinc-400 hover:text-zinc-200 border border-transparent"
            }`}
          >
            <Workflow className="w-3.5 h-3.5" />
            <span>Live Proof</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("stack")}
            className={`py-1.5 rounded-lg text-[11px] font-medium transition-all flex items-center justify-center gap-1.5 ${
              tab === "stack"
                ? "bg-amber-300/15 text-amber-100 border border-amber-200/30 shadow-sm"
                : "text-zinc-400 hover:text-zinc-200 border border-transparent"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>AWS Stack</span>
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="relative flex-1 overflow-y-auto px-5 py-4 space-y-4 text-xs">
        {tab === "proof" ? (
          <>
            {!lastSolve ? (
              <div className="text-center py-12 px-4 space-y-2">
                <div className="w-10 h-10 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-amber-200/80 mx-auto">
                  <Workflow className="w-5 h-5" />
                </div>
                <p className="text-sm text-zinc-200 font-medium">No Execution Trace Yet</p>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Click <span className="text-amber-200 font-medium">Optimise</span> in the top bar
                  to run the OR-Tools solver and inspect the Step Functions proof.
                </p>
              </div>
            ) : (
              <>
                {/* Dynamic Re-Optimisation Diff (shown first when present) */}
                {lastSolve.changes && (
                  <div className="rounded-xl bg-amber-300/[0.05] border border-amber-200/20 p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-200">
                        Dynamic Re-Optimisation Diff
                      </span>
                      <span className="text-[10px] text-emerald-300 font-medium">
                        Hint-preserved
                      </span>
                    </div>

                    {lastSolve.changes.summary && (
                      <p className="text-xs text-zinc-100 leading-relaxed">
                        {lastSolve.changes.summary}
                      </p>
                    )}

                    <div className="luxury-card rounded-xl grid grid-cols-3 divide-x divide-white/[0.07] py-2.5 text-center">
                      <div className="px-2">
                        <div className="text-lg font-sans font-semibold text-emerald-300 tabular-nums">
                          {lastSolve.changes.unchanged_guests}
                        </div>
                        <div className="text-[10px] text-zinc-400">Unchanged</div>
                      </div>
                      <div className="px-2">
                        <div className="text-lg font-sans font-semibold text-amber-200 tabular-nums">
                          {lastSolve.changes.moved_guests}
                        </div>
                        <div className="text-[10px] text-zinc-400">
                          Moved
                          {lastSolve.changes.moved_groups !== undefined
                            ? ` (${lastSolve.changes.moved_groups} grp)`
                            : ""}
                        </div>
                      </div>
                      <div className="px-2">
                        <div className="text-lg font-sans font-semibold text-rose-300 tabular-nums">
                          {lastSolve.changes.newly_seated_guests}
                        </div>
                        <div className="text-[10px] text-zinc-400">New RSVP</div>
                      </div>
                    </div>

                    {lastSolve.changes.moves.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-white/[0.08]">
                        <div className="flex items-center justify-between text-[10px] text-zinc-400">
                          <span className="uppercase tracking-wider font-medium">
                            Seat Shifts ({lastSolve.changes.moves.length})
                          </span>
                          {lastSolve.changes.moves.length > 5 && (
                            <button
                              type="button"
                              onClick={() => setShowAllMoves((v) => !v)}
                              className="text-amber-200 hover:text-amber-100 font-medium transition-colors"
                            >
                              {showAllMoves
                                ? "Show fewer"
                                : `Show all ${lastSolve.changes.moves.length}`}
                            </button>
                          )}
                        </div>

                        <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
                          {(showAllMoves
                            ? lastSolve.changes.moves
                            : lastSolve.changes.moves.slice(0, 5)
                          ).map((m) => (
                            <div
                              key={m.guest_id}
                              className="px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06] flex items-center justify-between gap-2 text-[11px]"
                            >
                              <span className="truncate text-zinc-100 font-medium">
                                {m.guest_name ?? m.guest_id}
                              </span>
                              <button
                                type="button"
                                onClick={() => inspectTable(m.to_table_id)}
                                title={`Inspect ${formatTable(m.to_table_id)}`}
                                className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-300/10 border border-amber-200/20 text-amber-200 hover:bg-amber-300/20 transition-colors tabular-nums text-[10px] font-medium"
                              >
                                <span className="text-zinc-400">{formatTable(m.from_table_id)}</span>
                                <ArrowRight className="w-2.5 h-2.5 text-zinc-500" />
                                <span>{formatTable(m.to_table_id)}</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Vertical State Machine Timeline */}
                {trace.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                        State Machine Execution
                      </span>
                      <span className="text-[11px] text-zinc-400 tabular-nums">
                        Total {formatDuration(totalDurationMs)}
                      </span>
                    </div>

                    <div className="relative pl-5 space-y-2.5">
                      {/* Connecting vertical rail */}
                      <div className="pointer-events-none absolute left-[7px] top-2.5 bottom-2.5 w-px bg-white/[0.12]" />

                      {trace.map((step, i) => {
                        const pct = Math.max(
                          4,
                          Math.round(((step.durationMs || 0) / totalDurationMs) * 100)
                        );
                        const ok = step.status === "SUCCEEDED";
                        return (
                          <div key={step.name} className="relative">
                            {/* Timeline node dot */}
                            <span
                              className={`absolute -left-5 top-3 w-3.5 h-3.5 rounded-full border-2 border-[#0c0c10] flex items-center justify-center ${
                                ok ? "bg-emerald-400" : "bg-amber-300"
                              }`}
                            />

                            <div className="luxury-card rounded-xl p-3 space-y-1.5">
                              <div className="flex items-center justify-between gap-2">
                                <div className="font-medium text-zinc-100 flex items-center gap-1.5 min-w-0">
                                  <span className="text-amber-200/80 text-[11px] tabular-nums">
                                    0{i + 1}
                                  </span>
                                  <span className="truncate">{step.name}</span>
                                </div>
                                <span className="text-[11px] font-medium text-zinc-300 tabular-nums shrink-0">
                                  {formatDuration(step.durationMs)}
                                </span>
                              </div>

                              <p className="text-[11px] text-zinc-400 leading-snug">
                                {step.detail}
                              </p>

                              {/* Subtle proportional duration bar */}
                              <div className="h-1 w-full rounded-full bg-white/[0.06] overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    ok ? "bg-emerald-400/75" : "bg-amber-300/75"
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Independent Validator Checks */}
                {lastSolve.validation && (
                  <div className="luxury-card rounded-xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-300 flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5" /> Independent Validation
                      </span>
                      <span className="text-[10px] text-zinc-400">All hard rules</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      {Object.entries(lastSolve.validation.checks).map(([key, ok]) => (
                        <div key={key} className="flex items-center gap-1.5 text-zinc-200">
                          {ok ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                          )}
                          <span className="truncate capitalize">
                            {key.replaceAll("_", " ")}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        ) : (
          /* AWS Stack Tab */
          <div className="space-y-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
              3-Tier Serverless Architecture
            </div>

            <div className="luxury-card rounded-xl p-3.5 flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-300/10 border border-amber-200/20 flex items-center justify-center text-amber-200 shrink-0">
                <Globe className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-zinc-100">AWS Amplify Hosting</div>
                <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                  Serves the Next.js App Router frontend and React Three Fiber 3D pavilion.
                </p>
              </div>
            </div>

            <div className="luxury-card rounded-xl p-3.5 flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-400/20 flex items-center justify-center text-emerald-300 shrink-0">
                <Workflow className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-zinc-100">AWS Step Functions</div>
                <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                  Orchestrates Validate → Solve → Verify → Persist with an auditable execution
                  trace per plan version.
                </p>
              </div>
            </div>

            <div className="luxury-card rounded-xl p-3.5 flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-400/20 flex items-center justify-center text-sky-300 shrink-0">
                <Cpu className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-zinc-100">AWS Lambda (Container)</div>
                <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                  Runs the stateless Python + OR-Tools CP-SAT constraint solver with warm-start
                  move penalties for Late-RSVP re-optimisation.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
