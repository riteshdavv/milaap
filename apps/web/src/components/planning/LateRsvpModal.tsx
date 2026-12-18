"use client";

import { useState } from "react";
import { UserPlus, X, Loader2, Flame, Accessibility, Users } from "lucide-react";
import { usePlanningStore } from "@/stores/planningStore";
import { useExperienceStore } from "@/stores/experienceStore";
import { useDialogueStore } from "@/stores/dialogueStore";
import { buildPostReoptDialogue } from "@/data/characters";

type Props = {
  open: boolean;
  onClose: () => void;
};

const DEFAULT_GUEST_LIST = [
  "Bua Ji (Late RSVP)",
  "Fufa Ji (Late RSVP)",
  "Riya Kapoor (Late RSVP)",
  "Karan Kapoor (Late RSVP)",
  "Aanya Kapoor (Late RSVP)",
].join("\n");

export function LateRsvpModal({ open, onClose }: Props) {
  const cameraMode = useExperienceStore((s) => s.cameraMode);
  const returnToOverview = useExperienceStore((s) => s.returnToOverview);
  const setActiveDrawer = useExperienceStore((s) => s.setActiveDrawer);

  const addLateRsvpFamily = usePlanningStore((s) => s.addLateRsvpFamily);
  const isSolving = usePlanningStore((s) => s.isSolving);
  const startSequence = useDialogueStore((s) => s.startSequence);

  const [groupName, setGroupName] = useState("Kapoor Family (Late RSVP)");
  const [guestText, setGuestText] = useState(DEFAULT_GUEST_LIST);
  const [warmth, setWarmth] = useState<"low" | "medium" | "high">("high");
  const [requiresAccessible, setRequiresAccessible] = useState(false);
  const [mustSitTogether, setMustSitTogether] = useState(true);

  if (!open) return null;

  const parsedNames = guestText
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedNames.length === 0 || isSolving) return;
    if (cameraMode === "inspection") returnToOverview();

    const res = await addLateRsvpFamily({
      groupName,
      guestNames: parsedNames,
      warmth,
      requiresAccessible,
      mustSitTogether,
    });

    onClose();
    if (res && (res.status === "OPTIMAL" || res.status === "FEASIBLE")) {
      setActiveDrawer("architecture");
      startSequence(
        buildPostReoptDialogue({
          planVersion: res.plan_version,
          tables: usePlanningStore.getState().tables,
          assignments: res.assignments,
          movedGuests: res.changes?.moved_guests ?? 0,
          unchangedGuests: res.changes?.unchanged_guests ?? 400,
        })
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
      <div className="luxury-panel w-full max-w-md rounded-2xl overflow-hidden shadow-2xl">
        <div className="p-5 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-amber-200" />
            <h2 className="font-serif text-xl text-white font-semibold">Add Late-RSVP Guests</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          <p className="text-softgrey/80 leading-relaxed">
            Re-solves using the current plan as a hint with a heavy move penalty so existing guests
            stay put while the new family is seated.
          </p>

          <div className="space-y-1.5">
            <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
              Family / Group Name
            </label>
            <input
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              className="w-full rounded-xl bg-white/[0.04] border border-white/[0.1] px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-white/25"
              placeholder="e.g. Kapoor Family"
              required
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                Guest Names (one per line or comma-separated)
              </label>
              <span className="text-[11px] text-champagne tabular-nums">
                {parsedNames.length} guest(s)
              </span>
            </div>
            <textarea
              value={guestText}
              onChange={(e) => setGuestText(e.target.value)}
              rows={5}
              className="w-full rounded-xl bg-white/[0.04] border border-white/[0.1] p-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
              placeholder="Enter guest names..."
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                <Flame className="w-3 h-3 text-amber-200" /> Warmth Priority
              </label>
              <select
                value={warmth}
                onChange={(e) => setWarmth(e.target.value as "low" | "medium" | "high")}
                className="w-full rounded-xl bg-midnight border border-white/[0.1] px-3 py-2 text-xs text-zinc-100 focus:outline-none"
              >
                <option value="high">High (Heated Centre)</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            <div className="space-y-2 pt-4">
              <label className="flex items-center gap-2 text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requiresAccessible}
                  onChange={(e) => setRequiresAccessible(e.target.checked)}
                  className="rounded border-white/20 bg-white/5"
                />
                <Accessibility className="w-3.5 h-3.5 text-sky-300" />
                <span>Wheelchair table</span>
              </label>
              <label className="flex items-center gap-2 text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mustSitTogether}
                  onChange={(e) => setMustSitTogether(e.target.checked)}
                  className="rounded border-white/20 bg-white/5"
                />
                <Users className="w-3.5 h-3.5 text-amber-200" />
                <span>Keep together</span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="btn-glass px-4 py-2 rounded-xl text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={parsedNames.length === 0 || isSolving}
              className="btn-champagne px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
            >
              {isSolving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <UserPlus className="w-3.5 h-3.5" />
              )}
              {isSolving ? "Re-optimising..." : `Seat ${parsedNames.length} Guest(s) & Diff`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
