import type { Guest } from "@/types/milaap";

export type CsvImportResult = {
  guests: Guest[];
  warnings: string[];
  summary: {
    total: number;
    groups: number;
    accessible: number;
    highWarmth: number;
  };
};

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      out.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out;
}

function parseBool(val: string | undefined): boolean {
  if (!val) return false;
  const v = val.trim().toLowerCase();
  return v === "true" || v === "1" || v === "yes" || v === "y";
}

function parseWarmth(val: string | undefined): "low" | "medium" | "high" {
  const v = (val ?? "").trim().toLowerCase();
  if (v === "high" || v === "5" || v === "4") return "high";
  if (v === "low" || v === "1" || v === "2") return "low";
  return "medium";
}

function parseIdList(val: string | undefined): string[] {
  if (!val) return [];
  return val
    .split(/[;|]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Parse a guest CSV (matching datasets/sample-guests.csv or simpler variants)
 * into MILAAP Guest[] objects.
 */
export function parseGuestsCsv(csvText: string, eventId = "evt_winter_2026"): CsvImportResult {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((l) => l.trim().length > 0);

  if (lines.length < 2) {
    throw new Error("CSV must include a header row and at least one guest row.");
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().trim());
  const idx = (name: string, ...aliases: string[]): number => {
    for (const candidate of [name, ...aliases]) {
      const i = headers.indexOf(candidate);
      if (i !== -1) return i;
    }
    return -1;
  };

  const iGuestId = idx("guest_id", "id");
  const iName = idx("name", "guest_name", "full_name");
  const iGroup = idx("group_id", "family", "group");
  const iAcc = idx("requires_accessible_table", "accessible", "wheelchair");
  const iRoute = idx("requires_clear_route", "clear_route");
  const iWarmth = idx("warmth", "warmth_preference");
  const iStage = idx("stage_visibility", "stage");
  const iMust = idx("must_sit_with");
  const iCannot = idx("cannot_sit_with");
  const iNear = idx("prefer_near");
  const iLocked = idx("locked_table_id");

  if (iName === -1) {
    throw new Error("CSV header must contain a 'name' column.");
  }

  const guests: Guest[] = [];
  const warnings: string[] = [];
  const groupSet = new Set<string>();

  for (let r = 1; r < lines.length; r++) {
    const cols = parseCsvLine(lines[r]);
    const name = cols[iName]?.trim();
    if (!name) {
      warnings.push(`Row ${r + 1}: skipped empty guest name.`);
      continue;
    }

    const guestId =
      (iGuestId !== -1 && cols[iGuestId]?.trim()) ||
      `gst_${String(guests.length + 1).padStart(3, "0")}`;
    const groupId = (iGroup !== -1 && cols[iGroup]?.trim()) || `group_${guests.length + 1}`;
    const reqAcc = iAcc !== -1 ? parseBool(cols[iAcc]) : false;
    const reqRoute = iRoute !== -1 ? parseBool(cols[iRoute]) : reqAcc;

    groupSet.add(groupId);
    guests.push({
      guest_id: guestId,
      event_id: eventId,
      name,
      group_id: groupId,
      accessibility: {
        requires_accessible_table: reqAcc,
        requires_clear_route: reqRoute,
      },
      preferences: {
        warmth: iWarmth !== -1 ? parseWarmth(cols[iWarmth]) : "medium",
        stage_visibility: iStage !== -1 ? parseWarmth(cols[iStage]) : "medium",
      },
      relationships: {
        must_sit_with: iMust !== -1 ? parseIdList(cols[iMust]) : [],
        cannot_sit_with: iCannot !== -1 ? parseIdList(cols[iCannot]) : [],
        prefer_near: iNear !== -1 ? parseIdList(cols[iNear]) : [],
      },
      locked_table_id: iLocked !== -1 && cols[iLocked]?.trim() ? cols[iLocked].trim() : null,
      active: true,
    });
  }

  if (guests.length === 0) {
    throw new Error("No valid guest rows found in CSV.");
  }

  return {
    guests,
    warnings,
    summary: {
      total: guests.length,
      groups: groupSet.size,
      accessible: guests.filter((g) => g.accessibility.requires_accessible_table).length,
      highWarmth: guests.filter((g) => g.preferences.warmth === "high").length,
    },
  };
}
