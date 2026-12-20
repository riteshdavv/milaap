"use client";

import { useState } from "react";
import {
  UserPlus,
  X,
  Loader2,
  Flame,
  Accessibility,
  Users,
  Plus,
  ClipboardList,
  ConciergeBell,
} from "lucide-react";
import { usePlanningStore } from "@/stores/planningStore";
import { useExperienceStore } from "@/stores/experienceStore";
import { useDialogueStore } from "@/stores/dialogueStore";
import { CHARACTERS, buildPostReoptDialogue } from "@/data/characters";

type Props = {
  open: boolean;
  onClose: () => void;
};

type DraftGuest = {
  id: string;
  name: string;
  requiresAccessible: boolean;
};

const INITIAL_GUESTS: DraftGuest[] = [
  { id: "late-1", name: "Bua Ji (Late RSVP)", requiresAccessible: true },
  { id: "late-2", name: "Fufa Ji (Late RSVP)", requiresAccessible: false },
  { id: "late-3", name: "Riya Kapoor (Late RSVP)", requiresAccessible: false },
  { id: "late-4", name: "Karan Kapoor (Late RSVP)", requiresAccessible: false },
  { id: "late-5", name: "Aanya Kapoor (Late RSVP)", requiresAccessible: false },
];

const WARMTH_OPTIONS: Array<{
  value: "high" | "medium" | "low";
  label: string;
  hint: string;
}> = [
  { value: "high", label: "Heated Centre", hint: "Near brass heaters" },
  { value: "medium", label: "Balanced", hint: "Mid-pavilion" },
  { value: "low", label: "Flexible", hint: "Any available" },
];

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0][0]?.toUpperCase() ?? "?";
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function LateRsvpModal({ open, onClose }: Props) {
  const cameraMode = useExperienceStore((s) => s.cameraMode);
  const returnToOverview = useExperienceStore((s) => s.returnToOverview);
  const setActiveDrawer = useExperienceStore((s) => s.setActiveDrawer);

  const addLateRsvpFamily = usePlanningStore((s) => s.addLateRsvpFamily);
  const isSolving = usePlanningStore((s) => s.isSolving);
  const startSequence = useDialogueStore((s) => s.startSequence);

  const [groupName, setGroupName] = useState("Kapoor Family (Late RSVP)");
  const [guests, setGuests] = useState<DraftGuest[]>(INITIAL_GUESTS);
  const [warmth, setWarmth] = useState<"low" | "medium" | "high">("high");
  const [mustSitTogether, setMustSitTogether] = useState(true);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [avatarError, setAvatarError] = useState(false);

  if (!open) return null;

  const validGuests = guests
    .map((g) => ({ ...g, name: g.name.trim() }))
    .filter((g) => Boolean(g.name));
  const wheelchairGuests = validGuests.filter((g) => g.requiresAccessible);

  const updateGuestName = (id: string, name: string) => {
    setGuests((prev) => prev.map((g) => (g.id === id ? { ...g, name } : g)));
  };

  const toggleGuestWheelchair = (id: string) => {
    setGuests((prev) =>
      prev.map((g) =>
        g.id === id ? { ...g, requiresAccessible: !g.requiresAccessible } : g
      )
    );
  };

  const addGuestRow = () => {
    setGuests((prev) => [
      ...prev,
      {
        id: `late-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: "",
        requiresAccessible: false,
      },
    ]);
  };

  const removeGuestRow = (id: string) => {
    setGuests((prev) => (prev.length <= 1 ? prev : prev.filter((g) => g.id !== id)));
  };

  const applyPastedNames = () => {
    const names = pasteText
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length === 0) return;
    setGuests(
      names.map((name, idx) => ({
        id: `late-paste-${Date.now()}-${idx}`,
        name,
        requiresAccessible: false,
      }))
    );
    setPasteText("");
    setPasteOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (validGuests.length === 0 || isSolving) return;
    if (cameraMode === "inspection") returnToOverview();

    const newGuestStartIndex = usePlanningStore.getState().guests.length + 1;

    const res = await addLateRsvpFamily({
      groupName,
      guests: validGuests.map((g) => ({
        name: g.name,
        requiresAccessible: g.requiresAccessible,
      })),
      warmth,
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
          groupName,
          guestCount: validGuests.length,
          wheelchairGuestNames: wheelchairGuests.map((g) => g.name),
          newGuestStartIndex,
        })
      );
    }
  };

  const ananya = CHARACTERS.ananya;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-6">
      <div className="luxury-panel relative w-[min(92vw,1060px)] max-h-[88vh] flex flex-col rounded-3xl overflow-hidden shadow-2xl border border-white/10">
        {/* Subtle top champagne glow */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-amber-300/[0.08] via-amber-200/[0.02] to-transparent" />

        {/* Header */}
        <div className="relative shrink-0 px-8 py-5 border-b border-white/[0.08] flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-amber-300/15 border border-amber-200/25 flex items-center justify-center text-amber-200 shrink-0">
              <ConciergeBell className="w-4 h-4" />
            </div>
            <div className="space-y-0.5">
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-300">
                Late Arrival · Table Concierge
              </div>
              <h2 className="font-serif text-2xl text-white font-semibold tracking-tight leading-snug">
                Welcome Late-RSVP Guests
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="relative flex-1 min-h-0 flex flex-col text-sm">
          {/* Horizontal 2-column body */}
          <div className="flex-1 min-h-0 overflow-y-auto px-8 py-6 grid grid-cols-1 md:grid-cols-12 gap-8">
            {/* Left Column: Story & Family Preferences */}
            <div className="md:col-span-5 space-y-5 flex flex-col">
              {/* Story Beat Card */}
              <div className="flex items-start gap-3.5 rounded-2xl bg-amber-300/[0.05] border border-amber-200/15 p-4">
                <div className="relative w-11 h-11 rounded-full overflow-hidden shrink-0 border border-amber-200/30 bg-zinc-900 flex items-center justify-center mt-0.5">
                  {!avatarError ? (
                    <img
                      src={ananya.portraits.happy}
                      alt={ananya.name}
                      onError={() => setAvatarError(true)}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <span className="font-serif text-base text-amber-200">{ananya.name[0]}</span>
                  )}
                </div>
                <p className="text-zinc-200/90 leading-relaxed text-[13px]">
                  <span className="font-semibold text-amber-200">{ananya.name}:</span>{" "}
                  &ldquo;A family just arrived at the pavilion! Toggle wheelchair access for anyone
                  who needs a clear route—Dada Ji &amp; Dadi Ji&apos;s tables stay locked.&rdquo;
                </p>
              </div>

              {/* Family / Group Name */}
              <div className="space-y-2">
                <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  Family or Group Name
                </label>
                <input
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  className="w-full rounded-xl bg-white/[0.04] border border-white/[0.1] px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-200/40 focus:bg-white/[0.06] transition-colors"
                  placeholder="e.g. Kapoor Family"
                  required
                />
              </div>

              {/* Warmth Priority */}
              <div className="space-y-2">
                <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-amber-200" />
                  <span>Warmth Priority</span>
                </label>
                <div className="grid grid-cols-3 gap-2 p-1.5 rounded-xl bg-white/[0.03] border border-white/[0.08]">
                  {WARMTH_OPTIONS.map((opt) => {
                    const active = warmth === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setWarmth(opt.value)}
                        className={`px-2.5 py-2 rounded-lg text-left transition-all ${
                          active
                            ? "bg-amber-300/15 border border-amber-200/35 text-amber-100 shadow-sm"
                            : "border border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]"
                        }`}
                      >
                        <div className="text-xs font-semibold leading-tight">{opt.label}</div>
                        <div className="text-[11px] text-zinc-400/90 leading-tight mt-0.5">
                          {opt.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Keep Together */}
              <button
                type="button"
                onClick={() => setMustSitTogether((v) => !v)}
                aria-pressed={mustSitTogether}
                className="luxury-card w-full rounded-xl px-4 py-3 flex items-center justify-between text-left"
              >
                <div className="flex items-center gap-3 pr-2">
                  <div className="w-8 h-8 rounded-lg bg-amber-300/10 border border-amber-200/20 flex items-center justify-center text-amber-200 shrink-0">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-[13px] font-medium text-zinc-100">Seat family at one table</div>
                    <div className="text-[11px] text-zinc-400">
                      Accessible table if any guest needs a wheelchair
                    </div>
                  </div>
                </div>
                <span
                  className={`w-10 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                    mustSitTogether ? "bg-amber-300/80 justify-end" : "bg-white/10 justify-start"
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-zinc-950 shadow-sm" />
                </span>
              </button>
            </div>

            {/* Right Column: Interactive Guest Roster */}
            <div className="md:col-span-7 flex flex-col min-h-0 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  Guests &amp; Individual Wheelchair Access
                </label>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPasteOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-amber-200 transition-colors"
                  >
                    <ClipboardList className="w-3.5 h-3.5" />
                    <span>{pasteOpen ? "Hide paste" : "Paste list"}</span>
                  </button>
                  <span className="text-zinc-600">·</span>
                  <span className="text-xs text-amber-200/90 font-medium tabular-nums">
                    {validGuests.length} guest{validGuests.length === 1 ? "" : "s"}
                  </span>
                </div>
              </div>

              {pasteOpen && (
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3 space-y-2.5 shrink-0">
                  <textarea
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    rows={3}
                    placeholder="Paste names separated by commas or new lines..."
                    className="w-full rounded-lg bg-black/30 border border-white/[0.08] p-2.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-200/35"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setPasteOpen(false)}
                      className="px-3 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={applyPastedNames}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-200/15 text-amber-200 border border-amber-200/25 hover:bg-amber-200/25"
                    >
                      Replace List
                    </button>
                  </div>
                </div>
              )}

              <div className="flex-1 min-h-[240px] max-h-[360px] overflow-y-auto pr-1.5 space-y-2">
                {guests.map((guest, idx) => (
                  <div
                    key={guest.id}
                    className={`luxury-card rounded-xl px-3.5 py-2.5 flex items-center gap-3 ${
                      guest.requiresAccessible ? "border-sky-400/30 bg-sky-500/[0.05]" : ""
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 transition-colors ${
                        guest.requiresAccessible
                          ? "bg-sky-500/20 text-sky-200 border border-sky-400/30"
                          : "bg-white/[0.06] text-zinc-300 border border-white/[0.08]"
                      }`}
                    >
                      {getInitials(guest.name) || idx + 1}
                    </span>

                    <input
                      value={guest.name}
                      onChange={(e) => updateGuestName(guest.id, e.target.value)}
                      placeholder={`Guest ${idx + 1} name...`}
                      className="flex-1 min-w-0 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none py-0.5"
                    />

                    <button
                      type="button"
                      onClick={() => toggleGuestWheelchair(guest.id)}
                      aria-pressed={guest.requiresAccessible}
                      title={
                        guest.requiresAccessible
                          ? "Wheelchair access enabled for this guest"
                          : "Grant wheelchair access for this guest"
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all shrink-0 ${
                        guest.requiresAccessible
                          ? "bg-sky-500/15 border-sky-400/40 text-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.18)]"
                          : "bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-zinc-200 hover:border-white/20"
                      }`}
                    >
                      <Accessibility className="w-3.5 h-3.5" />
                      <span>{guest.requiresAccessible ? "Wheelchair" : "Access"}</span>
                    </button>

                    {guests.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeGuestRow(guest.id)}
                        aria-label={`Remove ${guest.name || `guest ${idx + 1}`}`}
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] transition-colors shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={addGuestRow}
                className="w-full py-2.5 rounded-xl border border-dashed border-white/[0.12] hover:border-amber-200/35 hover:bg-amber-200/[0.04] text-zinc-400 hover:text-amber-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Add Another Guest</span>
              </button>
            </div>
          </div>

          {/* Pinned Summary & Actions Footer */}
          <div className="shrink-0 px-8 py-5 border-t border-white/[0.08] bg-black/25 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-zinc-400 flex items-center gap-2">
              <span className="text-zinc-200 font-medium tabular-nums">
                {validGuests.length} guest{validGuests.length === 1 ? "" : "s"}
              </span>
              <span>·</span>
              <span className={wheelchairGuests.length > 0 ? "text-sky-300 font-medium" : ""}>
                {wheelchairGuests.length} wheelchair
              </span>
              <span>·</span>
              <span className="text-amber-200/80">
                {WARMTH_OPTIONS.find((w) => w.value === warmth)?.label}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="btn-glass px-4 py-2.5 rounded-xl text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={validGuests.length === 0 || isSolving}
                className="btn-champagne px-5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
              >
                {isSolving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UserPlus className="w-3.5 h-3.5" />
                )}
                <span>{isSolving ? "Re-optimising..." : "Seat Family & Diff"}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
