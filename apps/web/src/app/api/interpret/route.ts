import { NextResponse } from "next/server";
import type { Assignment, ConstraintRule, Guest, VenueTable, ZoneType } from "@/types/milaap";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_OPENROUTER_MODEL = "openrouter/free";

const VALID_TYPES = new Set<ConstraintRule["type"]>([
  "cannot_share_table",
  "must_share_table",
  "prefer_zone",
  "avoid_zone",
  "prefer_near",
  "assign_table",
  "avoid_table",
]);

const VALID_ZONES = new Set<ZoneType>([
  "heated_centre",
  "warm_inner",
  "near_window",
  "near_entrance",
]);

type RawProposedRule = {
  type?: string;
  guest_ids?: unknown;
  zone?: string | null;
  table_id?: string | null;
  priority?: string;
  reason?: string;
  confidence?: number;
};

function sanitizeProposedConstraints(
  rawRules: unknown,
  guests: Guest[],
  tables: VenueTable[]
): { rules: ConstraintRule[]; droppedReasons: string[] } {
  if (!Array.isArray(rawRules)) return { rules: [], droppedReasons: [] };

  const validGuestIds = new Set(guests.map((g) => g.guest_id));
  const validTableIds = new Set(tables.map((t) => t.table_id));
  const rules: ConstraintRule[] = [];
  const droppedReasons: string[] = [];
  const baseTs = Date.now();

  rawRules.forEach((item, idx) => {
    const raw = item as RawProposedRule;
    const type = raw.type as ConstraintRule["type"];
    if (!VALID_TYPES.has(type)) {
      droppedReasons.push(`Ignored unsupported rule type "${String(raw.type)}".`);
      return;
    }

    const rawGids = Array.isArray(raw.guest_ids) ? raw.guest_ids : [];
    const guestIds = Array.from(
      new Set(rawGids.map((id) => String(id).trim()).filter((id) => validGuestIds.has(id)))
    );

    if (guestIds.length === 0) {
      droppedReasons.push(`Rule "${raw.reason ?? type}" had no matching guest IDs.`);
      return;
    }

    if (
      (type === "cannot_share_table" || type === "must_share_table" || type === "prefer_near") &&
      guestIds.length < 2
    ) {
      droppedReasons.push(`Rule "${raw.reason ?? type}" needs at least 2 valid guests.`);
      return;
    }

    const zone = raw.zone && VALID_ZONES.has(raw.zone as ZoneType) ? (raw.zone as ZoneType) : undefined;
    if ((type === "prefer_zone" || type === "avoid_zone") && !zone) {
      droppedReasons.push(`Zone rule "${raw.reason ?? type}" did not specify a valid zone.`);
      return;
    }

    const tableId =
      raw.table_id && validTableIds.has(String(raw.table_id).trim())
        ? String(raw.table_id).trim()
        : undefined;
    if ((type === "assign_table" || type === "avoid_table") && !tableId) {
      droppedReasons.push(`Table rule "${raw.reason ?? type}" did not specify a valid table.`);
      return;
    }

    const priority: "hard" | "soft" = raw.priority === "hard" ? "hard" : "soft";
    const confidence =
      typeof raw.confidence === "number" && Number.isFinite(raw.confidence)
        ? Math.min(1, Math.max(0, raw.confidence))
        : 0.9;

    rules.push({
      constraint_id: `ai_${baseTs}_${idx}`,
      type,
      guest_ids: guestIds,
      ...(zone ? { zone } : {}),
      ...(tableId ? { table_id: tableId } : {}),
      priority,
      source: "ai_assisted",
      enabled: true,
      confidence,
      reason: typeof raw.reason === "string" && raw.reason.trim() ? raw.reason.trim() : type,
    });
  });

  return { rules, droppedReasons };
}

function runDeterministicFallback(instruction: string, guests: Guest[]) {
  const lower = instruction.toLowerCase();
  const proposed: ConstraintRule[] = [];
  const clarifications: string[] = [];

  const findGuestsByKeywords = (keywords: string[]): string[] =>
    guests
      .filter((g) => {
        const n = g.name.toLowerCase();
        return keywords.some((kw) => n.includes(kw));
      })
      .map((g) => g.guest_id);

  if (
    lower.includes("grandparent") ||
    lower.includes("dada") ||
    lower.includes("dadi") ||
    lower.includes("nana") ||
    lower.includes("nani")
  ) {
    const gpIds = findGuestsByKeywords(["dada", "dadi", "nana", "nani", "grandparent"]);
    if (gpIds.length > 0) {
      if (lower.includes("warm") || lower.includes("heat") || lower.includes("central")) {
        proposed.push({
          constraint_id: `ai_warm_${Date.now()}`,
          type: "prefer_zone",
          guest_ids: gpIds,
          zone: "heated_centre",
          priority: "soft",
          source: "ai_assisted",
          enabled: true,
          confidence: 0.96,
          reason: "Prioritise heated central tables for grandparents",
        });
      }
      if (
        lower.includes("draught") ||
        lower.includes("draft") ||
        lower.includes("window") ||
        lower.includes("away")
      ) {
        proposed.push({
          constraint_id: `ai_nodraught_${Date.now() + 1}`,
          type: "avoid_zone",
          guest_ids: gpIds,
          zone: "near_window",
          priority: "hard",
          source: "ai_assisted",
          enabled: true,
          confidence: 0.94,
          reason: "Keep grandparents away from draught-prone window tables",
        });
      }
    } else {
      clarifications.push("Could not find guests matching grandparents in the event roster.");
    }
  }

  if (lower.includes("raj") && lower.includes("dev")) {
    const raj = findGuestsByKeywords(["uncle raj", "raj"]);
    const dev = findGuestsByKeywords(["uncle dev", "dev"]);
    if (raj.length > 0 && dev.length > 0) {
      proposed.push({
        constraint_id: `ai_sep_${Date.now() + 2}`,
        type: "cannot_share_table",
        guest_ids: [raj[0], dev[0]],
        priority: "hard",
        source: "ai_assisted",
        enabled: true,
        confidence: 0.98,
        reason: "Separate Uncle Raj and Uncle Dev at different tables",
      });
    }
  }

  if (
    proposed.length === 0 &&
    (lower.includes("separate") || lower.includes("apart") || lower.includes("not together"))
  ) {
    const matched = guests
      .filter((g) => lower.includes(g.name.toLowerCase()))
      .map((g) => g.guest_id);
    if (matched.length >= 2) {
      proposed.push({
        constraint_id: `ai_pair_${Date.now() + 4}`,
        type: "cannot_share_table",
        guest_ids: matched.slice(0, 2),
        priority: "hard",
        source: "ai_assisted",
        enabled: true,
        confidence: 0.91,
        reason: "Keep specified guests at separate tables",
      });
    }
  }

  if (proposed.length === 0 && clarifications.length === 0) {
    clarifications.push(
      "OPENROUTER_API_KEY is not configured, so only basic keyword rules are active. Add OPENROUTER_API_KEY to apps/web/.env.local for full natural-language parsing."
    );
  }

  return {
    proposed_constraints: proposed,
    needs_clarification: clarifications,
    summary:
      proposed.length > 0
        ? `Parsed ${proposed.length} constraint(s) via local fallback (set OPENROUTER_API_KEY for full AI parsing).`
        : "Need clarification or OPENROUTER_API_KEY before adding constraints.",
    provider: "deterministic-fallback",
  };
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const instruction = String(body.instruction ?? "").trim();
    const guests: Guest[] = Array.isArray(body.guests) ? body.guests : [];
    const tables: VenueTable[] = Array.isArray(body.tables) ? body.tables : [];
    const assignments: Assignment[] = Array.isArray(body.assignments) ? body.assignments : [];

    if (!instruction) {
      return NextResponse.json({
        proposed_constraints: [],
        needs_clarification: ["Please enter a seating instruction."],
        summary: "No instruction provided.",
        provider: "none",
      });
    }

    const groqKey = process.env.GROQ_API_KEY?.trim();
    const openrouterKey = process.env.OPENROUTER_API_KEY?.trim();
    if (!groqKey && !openrouterKey) {
      return NextResponse.json(runDeterministicFallback(instruction, guests));
    }

    const useGroq = Boolean(groqKey);
    const providerName = useGroq ? "groq" : "openrouter";
    const apiUrl = useGroq ? GROQ_URL : OPENROUTER_URL;
    const apiKey = (groqKey || openrouterKey)!;
    const model = useGroq
      ? process.env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL
      : process.env.OPENROUTER_MODEL?.trim() || DEFAULT_OPENROUTER_MODEL;
    const tableByGuest = new Map<string, string>();
    for (const a of assignments) {
      tableByGuest.set(a.guest_id, a.table_id);
    }

    const stopWords = new Set([
      "the", "and", "for", "with", "from", "into", "near", "away", "keep", "move",
      "put", "seat", "sit", "table", "tables", "zone", "guest", "guests", "must",
      "should", "not", "never", "please", "their", "them", "they", "same", "different",
      "separate", "apart", "together", "heated", "centre", "center", "warm", "window",
      "entrance", "accessible", "wheelchair", "prefer", "avoid", "family",
    ]);
    const tokens = Array.from(
      new Set(
        instruction
          .toLowerCase()
          .split(/[^a-z0-9_]+/)
          .filter((t) => t.length >= 2 && !stopWords.has(t))
      )
    );

    const activeGuests = guests.filter((g) => g.active !== false);
    const matchedGuests = activeGuests.filter((g) => {
      const hay = `${g.guest_id} ${g.name} ${g.group_id}`.toLowerCase();
      return tokens.some((tok) => hay.includes(tok));
    });
    const seenIds = new Set(matchedGuests.map((g) => g.guest_id));
    const selectedGuests = [...matchedGuests];
    // Prioritize guests with accessibility needs so general wheelchair queries never miss them
    for (const g of activeGuests) {
      if (selectedGuests.length >= 60) break;
      if (g.accessibility?.requires_accessible_table && !seenIds.has(g.guest_id)) {
        seenIds.add(g.guest_id);
        selectedGuests.push(g);
      }
    }
    for (const g of activeGuests) {
      if (selectedGuests.length >= 60) break;
      if (!seenIds.has(g.guest_id)) {
        seenIds.add(g.guest_id);
        selectedGuests.push(g);
      }
    }

    const compactRoster = selectedGuests
      .slice(0, 60)
      .map((g) => {
        const curTable = tableByGuest.get(g.guest_id) ?? "unseated";
        const acc = g.accessibility?.requires_accessible_table ? "|acc_req" : "";
        return `${g.guest_id}|${g.name}|${g.group_id}|${curTable}${acc}`;
      })
      .join("\n");

    const compactTables = tables
      .filter((t) => t.active !== false)
      .map(
        (t) =>
          `${t.table_id}|${t.label}|${t.zone}|c${t.capacity}${
            t.attributes?.accessible ? "|acc" : ""
          }`
      )
      .join("\n");

    const systemPrompt = `You are the AI constraint parser for MILAAP, a wedding seating optimizer powered by OR-Tools CP-SAT.
Convert the planner's natural-language instruction into structured JSON constraints using ONLY the provided guest_ids, table_ids, and zones.

Allowed constraint types:
- "cannot_share_table": guest_ids (2+ guests) must NOT sit at the same table.
- "must_share_table": guest_ids (2+ guests) MUST sit at the same table.
- "prefer_near": guest_ids (2+ guests) should sit together/nearby (usually priority "soft").
- "prefer_zone": guest_ids (1+ guests) should be in "zone".
- "avoid_zone": guest_ids (1+ guests) should avoid "zone".
- "assign_table": guest_ids (1+ guests) should sit at "table_id" (use for "move X to Table Y" or "put X at Table Y").
- "avoid_table": guest_ids (1+ guests) should NOT sit at "table_id" (use for "move X off their current table" using their current table_id).

Allowed zones: "heated_centre", "warm_inner", "near_window", "near_entrance".
Allowed priority: "hard" (strict requirement, e.g., must, never, move to, separate, keep away from) or "soft" (preference, e.g., prefer, try to, ideally).

Rules:
1. Return ONLY valid JSON with keys: "proposed_constraints", "needs_clarification", "summary".
2. Every guest_id and table_id MUST exist in the provided lists. Never invent IDs.
3. If the planner asks a question about the current seating plan (e.g., "Where are grandparents seated?", "Who is at Table 5?", "Are X and Y at the same table?"), answer it directly and concisely in "summary" using the provided guest current_table and table labels/zones, and return "proposed_constraints": [] and "needs_clarification": [].
4. In "summary" and "reason", write natural, human-friendly text using guest names, table labels (e.g., "Table 8"), and readable zone names ("heated centre", "warm inner", "near window", "near entrance") — never include raw internal IDs like "gst_001" or "tbl_008" in prose.
5. If the planner says "swap A and B", emit two "assign_table" rules swapping their current table_ids (with priority "hard").
6. Group terms like "grandparents" refer to all matching grandparent guests (e.g., Dada Ji, Dadi Ji, Nana Ji, Nani Ji). Only add a question to "needs_clarification" if a guest name is genuinely ambiguous among unrelated people, not found, or requires data not in the roster (e.g., dietary restrictions).`;

    const userPrompt = `Planner instruction:
"""${instruction}"""

Tables (table_id | label | zone | capacity):
${compactTables || "(none provided)"}

Guests (guest_id | name | group_id | current_table):
${compactRoster || "(none provided)"}`;

    const headers: Record<string, string> = {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    };
    if (!useGroq) {
      headers["HTTP-Referer"] = "http://localhost:3000";
      headers["X-Title"] = "Milaap Seating Planner";
    }

    const upstream = await fetch(apiUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!upstream.ok) {
      const errText = await upstream.text();
      return NextResponse.json(
        { error: `${useGroq ? "Groq" : "OpenRouter"} error (${upstream.status}): ${errText.slice(0, 300)}` },
        { status: 502 }
      );
    }

    const completion = await upstream.json();
    const content: string = completion?.choices?.[0]?.message?.content ?? "{}";

    let parsed: {
      proposed_constraints?: unknown;
      needs_clarification?: unknown;
      summary?: unknown;
    } = {};
    try {
      parsed = JSON.parse(content);
    } catch {
      const match = content.match(/\{[\s\S]*\}/);
      if (match) {
        parsed = JSON.parse(match[0]);
      } else {
        throw new Error("Model did not return valid JSON.");
      }
    }

    const { rules, droppedReasons } = sanitizeProposedConstraints(
      parsed.proposed_constraints,
      guests,
      tables
    );

    const clarifications = Array.isArray(parsed.needs_clarification)
      ? parsed.needs_clarification.map((c) => String(c).trim()).filter(Boolean)
      : [];
    clarifications.push(...droppedReasons);

    const summary =
      typeof parsed.summary === "string" && parsed.summary.trim()
        ? parsed.summary.trim()
        : rules.length > 0
        ? `Parsed ${rules.length} structured constraint(s) ready for review.`
        : "Need clarification before adding constraints.";

    const resolvedModel =
      typeof completion?.model === "string" && completion.model.trim()
        ? completion.model.trim()
        : model;

    return NextResponse.json({
      proposed_constraints: rules,
      needs_clarification: clarifications,
      summary,
      provider: `${providerName}:${resolvedModel}`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Interpretation failed" },
      { status: 500 }
    );
  }
}
