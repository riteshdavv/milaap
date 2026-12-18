import { NextResponse } from "next/server";
import type { ConstraintRule, Guest } from "@/types/milaap";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const instruction = String(body.instruction ?? "").trim();
    const guests: Guest[] = Array.isArray(body.guests) ? body.guests : [];

    if (!instruction) {
      return NextResponse.json({
        proposed_constraints: [],
        needs_clarification: ["Please enter a seating instruction."],
        summary: "No instruction provided.",
        provider: "deterministic-fallback",
      });
    }

    const lower = instruction.toLowerCase();
    const proposed: ConstraintRule[] = [];
    const clarifications: string[] = [];

    const findGuestsByKeywords = (keywords: string[]): string[] => {
      return guests
        .filter((g) => {
          const n = g.name.toLowerCase();
          return keywords.some((kw) => n.includes(kw));
        })
        .map((g) => g.guest_id);
    };

    // 1. Grandparents -> warm / heated_centre + avoid draught
    if (lower.includes("grandparent") || lower.includes("dada") || lower.includes("dadi") || lower.includes("nana") || lower.includes("nani")) {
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
        if (lower.includes("draught") || lower.includes("draft") || lower.includes("window") || lower.includes("away")) {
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

    // 2. Uncle Raj & Uncle Dev -> cannot_share_table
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

    // 3. Cousins / family near each other -> prefer_near
    if (lower.includes("cousin") || lower.includes("near each other") || lower.includes("together")) {
      const targetIds = findGuestsByKeywords(["sharma", "kapoor"]).slice(0, 4);
      if (targetIds.length >= 2) {
        proposed.push({
          constraint_id: `ai_near_${Date.now() + 3}`,
          type: "prefer_near",
          guest_ids: targetIds,
          priority: "soft",
          source: "ai_assisted",
          enabled: true,
          confidence: 0.89,
          reason: "Seat cousins/family members together or nearby",
        });
      }
    }

    // 4. Generic name-pair separation: "keep X and Y apart / separate"
    if (proposed.length === 0 && (lower.includes("separate") || lower.includes("apart") || lower.includes("not together"))) {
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
      } else {
        clarifications.push("Please name at least two specific guests from the roster to separate.");
      }
    }

    if (proposed.length === 0 && clarifications.length === 0) {
      clarifications.push(
        "Try instructions like: 'Keep grandparents in the warm central zone, away from window draughts, and separate Uncle Raj and Uncle Dev.'"
      );
    }

    return NextResponse.json({
      proposed_constraints: proposed,
      needs_clarification: clarifications,
      summary:
        proposed.length > 0
          ? `Parsed ${proposed.length} structured constraint(s) ready for review.`
          : "Need clarification before adding constraints.",
      provider: "deterministic-fallback",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Interpretation failed" },
      { status: 500 }
    );
  }
}
