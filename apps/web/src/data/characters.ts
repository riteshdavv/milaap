import type { Assignment, CharacterId, DialogueLine, Guest, VenueTable } from "@/types/milaap";
import { tableToWorldPosition } from "@/lib/venueCoords";

export const CHARACTERS: Record<
  CharacterId,
  {
    id: CharacterId;
    name: string;
    role: string;
    accentColor: string;
    portraits: Record<string, string>;
  }
> = {
  ananya: {
    id: "ananya",
    name: "Ananya",
    role: "Lead Event Organizer",
    accentColor: "#D9B982",
    portraits: {
      happy: "/assets/characters/ananya/happy.webp",
      worried: "/assets/characters/ananya/worried.webp",
      neutral: "/assets/characters/ananya/happy.webp",
    },
  },
  kabir: {
    id: "kabir",
    name: "Kabir",
    role: "Venue Coordinator",
    accentColor: "#7795B5",
    portraits: {
      neutral: "/assets/characters/kabir/neutral.webp",
      happy: "/assets/characters/kabir/neutral.webp",
      worried: "/assets/characters/kabir/neutral.webp",
    },
  },
  meera: {
    id: "meera",
    name: "Meera",
    role: "Family Representative",
    accentColor: "#A85D53",
    portraits: {
      neutral: "/assets/characters/meera/neutral.webp",
      happy: "/assets/characters/meera/neutral.webp",
      worried: "/assets/characters/meera/neutral.webp",
    },
  },
};

export const OPENING_DIALOGUE: DialogueLine[] = [
  {
    id: "intro-01",
    characterId: "ananya",
    expression: "happy",
    text: "Hey! You're finally here. Welcome to the Royal Winter Pavilion. Tonight we're hosting 400 guests across 50 tables.",
    next: "intro-02",
  },
  {
    id: "intro-02",
    characterId: "ananya",
    expression: "worried",
    text: "Here's the catch: it's a December wedding. Everyone wants the heated central tables, the window tables have a cold draught, and Uncle Raj and Uncle Dev refuse to sit together.",
    next: "intro-03",
  },
  {
    id: "intro-03",
    characterId: "meera",
    expression: "neutral",
    text: "Please make sure Dada Ji, Dadi Ji, Nana Ji, and Nani Ji are seated somewhere warm, away from the windows, with wheelchair-accessible routes.",
    next: "intro-04",
  },
  {
    id: "intro-04",
    characterId: "kabir",
    expression: "neutral",
    text: "I've mapped all 50 tables, thermal zones, and accessible paths in 3D. Let's switch to the venue overview and let OR-Tools + Step Functions solve it.",
    choices: [
      { label: "Open Venue Overview", action: "enter_venue" },
      { label: "Open AI Constraint Assistant", action: "open_assistant" },
    ],
  },
];

export const OVERVIEW_GUIDE_DIALOGUE: DialogueLine[] = [
  {
    id: "guide-01",
    characterId: "kabir",
    expression: "neutral",
    pointer: "optimise",
    text: "Welcome to the 2D floor plan. Whenever you're ready to seat all 400 guests, click Optimise in the top bar to run the solver.",
    next: "guide-02",
  },
  {
    id: "guide-02",
    characterId: "ananya",
    expression: "happy",
    pointer: "layers",
    text: "Use the Normal, Winter, Access, and Seating bar at the bottom to inspect heated tables, draught zones, and wheelchair corridors.",
    next: "guide-03",
  },
  {
    id: "guide-03",
    characterId: "ananya",
    expression: "neutral",
    pointer: "assistant_guests",
    text: "Need custom family rules? Open Assistant to type constraints in plain English, Guests to browse attendees, or Late RSVP for last-minute arrivals.",
    next: "guide-04",
  },
  {
    id: "guide-04",
    characterId: "kabir",
    expression: "happy",
    pointer: "camera",
    text: "Use the bottom-left controls to switch between 2D and 3D, pan, or zoom, and click any table to inspect it up close. Ready to plan?",
    choices: [
      { label: "Got It, Let's Plan", action: "close" },
      { label: "Open AI Assistant", action: "open_assistant" },
    ],
  },
];

export const WINTER_WALKTHROUGH_DIALOGUE: DialogueLine[] = [
  {
    id: "winter-01",
    characterId: "kabir",
    expression: "neutral",
    text: "Welcome to Winter Comfort view! Notice the 4 brass patio heaters warming the Left Wing (5/5 Heated Centre), ideal for grandparents and elders.",
    next: "winter-02",
  },
  {
    id: "winter-02",
    characterId: "kabir",
    expression: "neutral",
    text: "Over on the Right Wing, the frosted windows create a 2/5 draught zone and the lower-right entrance is 1/5, so our solver keeps warmth-sensitive guests away from both.",
    choices: [{ label: "Got It", action: "close" }],
  },
];

export const LOCK_CONFIRMED_DIALOGUE: DialogueLine[] = [
  {
    id: "lock-01",
    characterId: "ananya",
    expression: "happy",
    text: "Placement locked. Even if another family RSVPs tonight, this seat stays fixed.",
    choices: [{ label: "Continue", action: "close" }],
  },
];

export function buildPostReoptDialogue({
  planVersion,
  tables,
  assignments,
  movedGuests,
  unchangedGuests,
  groupName,
  guestCount,
  wheelchairGuestNames = [],
  newGuestStartIndex,
}: {
  planVersion: number;
  tables: VenueTable[];
  assignments: Assignment[];
  movedGuests: number;
  unchangedGuests: number;
  groupName?: string;
  guestCount?: number;
  wheelchairGuestNames?: string[];
  newGuestStartIndex?: number;
}): DialogueLine[] {
  const tableMap = new Map(tables.map((t) => [t.table_id, t]));
  const targetGuestId = newGuestStartIndex ? `gst_${newGuestStartIndex}` : "gst_401";
  const lateAssignment = assignments.find((a) => a.guest_id === targetGuestId);
  const lateTable = lateAssignment ? tableMap.get(lateAssignment.table_id) : undefined;

  const cleanGroup = (groupName || "Late-RSVP family").replace(/\s*\(Late RSVP\)\s*$/i, "").trim();
  const count = guestCount ?? 5;
  const wheelchairNote =
    wheelchairGuestNames.length > 0
      ? ` Wheelchair access & a clear route are locked in for ${wheelchairGuestNames.join(", ")}.`
      : "";

  return [
    {
      id: "reopt-01",
      characterId: "ananya",
      expression: "happy",
      text: `Done! All ${count} guest${count === 1 ? "" : "s"} from ${cleanGroup} are seated at ${lateTable?.label ?? "their new table"}.${wheelchairNote} Dada Ji, Dadi Ji, and Uncle Raj stayed right where they were.`,
      next: "reopt-02",
    },
    {
      id: "reopt-02",
      characterId: "kabir",
      expression: "neutral",
      text: `Plan v${planVersion} is validated with zero violations: only ${movedGuests} existing guest(s) shifted tables, while ${unchangedGuests} guests remained completely unchanged.`,
      choices: [
        ...(lateTable
          ? [
              {
                label: `Inspect ${lateTable.label}`,
                action: "inspect_table" as const,
                tableId: lateTable.table_id,
              },
            ]
          : []),
        { label: "View Step Functions Proof", action: "open_architecture" },
        { label: "Continue", action: "close" },
      ],
    },
  ];
}

export function buildPostSolveDialogue({
  planVersion,
  guests,
  tables,
  assignments,
}: {
  planVersion: number;
  guests: Guest[];
  tables: VenueTable[];
  assignments: Assignment[];
}): DialogueLine[] {
  const tableMap = new Map(tables.map((t) => [t.table_id, t]));
  const byGuest = new Map(assignments.map((a) => [a.guest_id, a.table_id]));

  const gpTableId = byGuest.get("gst_001");
  const gpTable = gpTableId ? tableMap.get(gpTableId) : undefined;

  const highWarmthGuests = guests.filter((g) => g.preferences.warmth === "high");
  const highWarmthMatched = highWarmthGuests.filter((g) => {
    const tid = byGuest.get(g.guest_id);
    const t = tid ? tableMap.get(tid) : undefined;
    return t ? t.attributes.warmth_score >= 4 : false;
  }).length;

  // Family cohesion count
  const tablesByGroup = new Map<string, Set<string>>();
  for (const g of guests) {
    const tid = byGuest.get(g.guest_id);
    if (!tid) continue;
    const set = tablesByGroup.get(g.group_id) ?? new Set<string>();
    set.add(tid);
    tablesByGroup.set(g.group_id, set);
  }
  const totalFamilies = tablesByGroup.size;
  const intactFamilies = Array.from(tablesByGroup.values()).filter((s) => s.size === 1).length;

  // Rival uncles distance
  const rajTid = byGuest.get("gst_005");
  const devTid = byGuest.get("gst_006");
  const rajTbl = rajTid ? tableMap.get(rajTid) : undefined;
  const devTbl = devTid ? tableMap.get(devTid) : undefined;
  let uncleDistStr = "across separate wings";
  if (rajTbl && devTbl) {
    const [rx, , rz] = tableToWorldPosition(rajTbl);
    const [dx, , dz] = tableToWorldPosition(devTbl);
    const dist = Math.hypot(rx - dx, rz - dz);
    uncleDistStr = `${dist.toFixed(1)} m apart`;
  }

  return [
    {
      id: "solved-01",
      characterId: "meera",
      expression: "neutral",
      text: `What a relief! Dada Ji and Dadi Ji are seated at ${gpTable?.label ?? "the heated zone"} in the Heated Centre (${gpTable?.attributes.warmth_score ?? 5}/5 warmth, wheelchair accessible), and ${highWarmthMatched} of ${highWarmthGuests.length} guests requesting warmth are in warm zones.`,
      next: "solved-02",
    },
    {
      id: "solved-02",
      characterId: "kabir",
      expression: "neutral",
      text: `${intactFamilies} of ${totalFamilies} families are seated together at their own tables, accessible corridors are unobstructed, and Uncle Raj (${rajTbl?.label ?? "West"}) and Uncle Dev (${devTbl?.label ?? "Center"}) are ${uncleDistStr}.`,
      next: "solved-03",
    },
    {
      id: "solved-03",
      characterId: "ananya",
      expression: "happy",
      text: `Plan v${planVersion} passed independent validation with zero hard-constraint violations. Click any table to inspect it in 3D, or jump straight to the grandparents' table.`,
      choices: [
        ...(gpTableId
          ? [
              {
                label: `Inspect ${gpTable?.label ?? "Grandparents' Table"}`,
                action: "inspect_table" as const,
                tableId: gpTableId,
              },
            ]
          : []),
        { label: "View Step Functions Proof", action: "open_architecture" },
        { label: "Continue Exploring", action: "close" },
      ],
    },
  ];
}
