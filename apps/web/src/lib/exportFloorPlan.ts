import type { Assignment, Guest, SolveResponse, VenueTable } from "@/types/milaap";
import { tableToWorldPosition } from "@/lib/venueCoords";

type FloorPlanInput = {
  eventName: string;
  planVersion: number;
  tables: VenueTable[];
  guests: Guest[];
  assignments: Assignment[];
  lastSolve: SolveResponse | null;
  highlightedTableIds: string[];
};

function escapeXml(str: string): string {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function buildArchitecturalFloorPlanSvg({
  eventName,
  planVersion,
  tables,
  guests,
  assignments,
  lastSolve,
  highlightedTableIds,
}: FloorPlanInput): string {
  const activeTables = tables.filter((t) => t.active);
  const highlightSet = new Set(highlightedTableIds);

  const occupancyByTable = new Map<string, number>();
  for (const a of assignments) {
    occupancyByTable.set(a.table_id, (occupancyByTable.get(a.table_id) ?? 0) + 1);
  }

  // Map worldX (-33..33) -> SVG X (320..1340), worldZ (-21..21) -> SVG Y (60..880)
  const mapX = (wx: number) => 320 + ((wx + 33.5) / 67) * 1020;
  const mapY = (wz: number) => 60 + ((wz + 21.5) / 43) * 820;

  const tableSvgs = activeTables
    .map((table) => {
      const [wx, , wz] = tableToWorldPosition(table);
      const cx = mapX(wx);
      const cy = mapY(wz);
      const r = 19;
      const occ = occupancyByTable.get(table.table_id) ?? 0;
      const isHighlight = highlightSet.has(table.table_id);
      const isAcc = table.attributes.accessible;
      const numLabel = table.label.replace("Table ", "");

      // Chair arcs around table
      const chairs = Array.from({ length: table.capacity }, (_, i) => {
        const ang = (2 * Math.PI * i) / table.capacity;
        const chx = cx + (r + 5.5) * Math.cos(ang);
        const chy = cy + (r + 5.5) * Math.sin(ang);
        const deg = (ang * 180) / Math.PI + 90;
        return `<rect x="${(chx - 4).toFixed(1)}" y="${(chy - 3).toFixed(
          1
        )}" width="8" height="6" rx="1.5" transform="rotate(${deg.toFixed(1)} ${chx.toFixed(
          1
        )} ${chy.toFixed(1)})" fill="${
          isHighlight ? "#FCA5A5" : "#E4E4E7"
        }" stroke="#18181B" stroke-width="0.9" />`;
      }).join("");

      const fill = isHighlight ? "#DC2626" : occ > 0 ? "#E4E4E7" : "#FAFAFA";
      const textFill = isHighlight ? "#FFFFFF" : "#18181B";
      const strokeColor = isAcc ? "#0284C7" : "#18181B";
      const strokeWidth = isAcc ? "2.2" : "1.2";

      return `
        <g>
          ${chairs}
          <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${fill}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />
          <text x="${cx.toFixed(1)}" y="${(cy + 1).toFixed(
        1
      )}" text-anchor="middle" dominant-baseline="middle" font-size="10.5" font-weight="700" fill="${textFill}">${escapeXml(
        numLabel
      )}</text>
          <text x="${cx.toFixed(1)}" y="${(cy + r + 15).toFixed(
        1
      )}" text-anchor="middle" font-size="8.5" fill="#52525B">${occ}/${table.capacity}</text>
        </g>
      `;
    })
    .join("\n");

  const stageX = mapX(-6.2);
  const stageY = mapY(-17.8);
  const stageW = mapX(6.2) - stageX;
  const stageH = mapY(-13.2) - stageY;

  const dfX = mapX(-8.3);
  const dfY = mapY(-10.3);
  const dfW = mapX(8.3) - dfX;
  const dfH = mapY(1.3) - dfY;

  // Dance floor grid lines
  const dfGridLines: string[] = [];
  for (let i = 1; i < 6; i++) {
    const gx = dfX + (dfW * i) / 6;
    dfGridLines.push(
      `<line x1="${gx.toFixed(1)}" y1="${dfY.toFixed(1)}" x2="${gx.toFixed(1)}" y2="${(
        dfY + dfH
      ).toFixed(1)}" stroke="#CBD5E1" stroke-width="0.8" />`
    );
  }
  for (let j = 1; j < 4; j++) {
    const gy = dfY + (dfH * j) / 4;
    dfGridLines.push(
      `<line x1="${dfX.toFixed(1)}" y1="${gy.toFixed(1)}" x2="${(dfX + dfW).toFixed(
        1
      )}" y2="${gy.toFixed(1)}" stroke="#CBD5E1" stroke-width="0.8" />`
    );
  }

  const statusText = lastSolve
    ? `${lastSolve.status} · ${lastSolve.validation?.valid ? "Valid" : "Check"}`
    : "Draft Layout";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1400 940" width="1400" height="940" font-family="Plus Jakarta Sans, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif">
  <rect width="1400" height="940" fill="#FFFFFF" />

  <!-- Left CAD Legend & Specification Panel -->
  <rect x="24" y="24" width="268" height="892" rx="6" fill="#FAFAFA" stroke="#D4D4D8" stroke-width="1.2" />
  <text x="44" y="64" font-size="22" font-weight="700" fill="#18181B">MILAAP</text>
  <text x="44" y="86" font-size="11" font-weight="600" letter-spacing="1.5" fill="#71717A">ARCHITECTURAL FLOOR PLAN</text>
  <line x1="44" y1="104" x2="272" y2="104" stroke="#E4E4E7" stroke-width="1" />

  <text x="44" y="130" font-size="11" font-weight="700" fill="#18181B">${escapeXml(eventName)}</text>
  <text x="44" y="150" font-size="11" fill="#52525B">Plan Version: v${planVersion || 0}</text>
  <text x="44" y="168" font-size="11" fill="#52525B">Guests: ${guests.length} · Tables: ${activeTables.length}</text>
  <text x="44" y="186" font-size="11" fill="#52525B">Solver: ${escapeXml(statusText)}</text>

  <line x1="44" y1="208" x2="272" y2="208" stroke="#E4E4E7" stroke-width="1" />
  <text x="44" y="232" font-size="11" font-weight="700" letter-spacing="1" fill="#18181B">LEGEND</text>

  <!-- Legend Items -->
  <circle cx="62" cy="264" r="11" fill="#E4E4E7" stroke="#18181B" stroke-width="1.2" />
  <text x="86" y="268" font-size="11" fill="#27272A">Seated Banquet Table</text>

  <circle cx="62" cy="300" r="11" fill="#DC2626" stroke="#18181B" stroke-width="1.2" />
  <text x="86" y="304" font-size="11" fill="#27272A">Updated / Late-RSVP Table</text>

  <circle cx="62" cy="336" r="11" fill="#E4E4E7" stroke="#0284C7" stroke-width="2.2" />
  <text x="86" y="340" font-size="11" fill="#27272A">Wheelchair Accessible</text>

  <rect x="50" y="362" width="24" height="16" fill="#FEF9C3" stroke="#18181B" stroke-width="1.2" />
  <text x="86" y="374" font-size="11" fill="#27272A">Royal Mandap &amp; Stage</text>

  <rect x="50" y="396" width="24" height="16" fill="#F8FAFC" stroke="#18181B" stroke-width="1.2" />
  <text x="86" y="408" font-size="11" fill="#27272A">Central Dance Floor</text>

  <rect x="50" y="430" width="24" height="14" fill="#F4F4F5" stroke="#18181B" stroke-width="1.2" />
  <text x="86" y="441" font-size="11" fill="#27272A">Buffet &amp; Service Stations</text>

  <circle cx="62" cy="468" r="7" fill="#F59E0B" stroke="#18181B" stroke-width="1" />
  <text x="86" y="472" font-size="11" fill="#27272A">Winter Patio Heater</text>

  <line x1="44" y1="504" x2="272" y2="504" stroke="#E4E4E7" stroke-width="1" />
  <text x="44" y="528" font-size="11" font-weight="700" letter-spacing="1" fill="#18181B">THERMAL ZONES</text>
  <rect x="44" y="544" width="14" height="14" fill="#FEF3C7" stroke="#D97706" stroke-width="1" />
  <text x="66" y="555" font-size="10.5" fill="#3F3F46">Heated Centre (Warmth 5/5)</text>
  <rect x="44" y="568" width="14" height="14" fill="#DCFCE7" stroke="#16A34A" stroke-width="1" />
  <text x="66" y="579" font-size="10.5" fill="#3F3F46">Warm Inner (Warmth 4/5)</text>
  <rect x="44" y="592" width="14" height="14" fill="#E0F2FE" stroke="#0284C7" stroke-width="1" />
  <text x="66" y="603" font-size="10.5" fill="#3F3F46">Window Draught (Warmth 2/5)</text>
  <rect x="44" y="616" width="14" height="14" fill="#FEE2E2" stroke="#DC2626" stroke-width="1" />
  <text x="66" y="627" font-size="10.5" fill="#3F3F46">Cold Entrance (Warmth 1/5)</text>

  <!-- Scale Bar -->
  <text x="44" y="846" font-size="10" font-weight="600" fill="#52525B">SCALE</text>
  <rect x="44" y="856" width="45" height="7" fill="#18181B" />
  <rect x="89" y="856" width="45" height="7" fill="#FFFFFF" stroke="#18181B" stroke-width="1" />
  <rect x="134" y="856" width="45" height="7" fill="#18181B" />
  <rect x="179" y="856" width="45" height="7" fill="#FFFFFF" stroke="#18181B" stroke-width="1" />
  <text x="44" y="880" font-size="10" fill="#18181B">0m</text>
  <text x="130" y="880" font-size="10" fill="#18181B">5m</text>
  <text x="216" y="880" font-size="10" fill="#18181B">10m</text>

  <!-- Ballroom Outer Architectural Walls -->
  <rect x="320" y="60" width="1020" height="820" fill="#FFFFFF" stroke="#18181B" stroke-width="4" />
  <rect x="325" y="65" width="1010" height="810" fill="none" stroke="#18181B" stroke-width="0.9" />

  <!-- Subtle Winter Zone Shading -->
  <rect x="${mapX(-23.8).toFixed(1)}" y="${mapY(-4.5).toFixed(1)}" width="${(
    mapX(-11.2) - mapX(-23.8)
  ).toFixed(1)}" height="${(mapY(14.5) - mapY(-4.5)).toFixed(1)}" fill="#FEF3C7" opacity="0.35" />
  <rect x="${mapX(-11).toFixed(1)}" y="${mapY(-4.5).toFixed(1)}" width="${(
    mapX(1) - mapX(-11)
  ).toFixed(1)}" height="${(mapY(14.5) - mapY(-4.5)).toFixed(1)}" fill="#DCFCE7" opacity="0.35" />
  <rect x="${mapX(2).toFixed(1)}" y="${mapY(-4.5).toFixed(1)}" width="${(
    mapX(14) - mapX(2)
  ).toFixed(1)}" height="${(mapY(14.5) - mapY(-4.5)).toFixed(1)}" fill="#E0F2FE" opacity="0.4" />
  <rect x="${mapX(15).toFixed(1)}" y="${mapY(-4.5).toFixed(1)}" width="${(
    mapX(27) - mapX(15)
  ).toFixed(1)}" height="${(mapY(14.5) - mapY(-4.5)).toFixed(1)}" fill="#FEE2E2" opacity="0.35" />

  <!-- Grand Entrance Doors (Bottom) -->
  <path d="M ${mapX(-2.5).toFixed(1)} 880 A 38 38 0 0 1 ${mapX(-2.5 + 2.5).toFixed(
    1
  )} 842" fill="none" stroke="#18181B" stroke-width="1" stroke-dasharray="3,2" />
  <path d="M ${mapX(2.5).toFixed(1)} 880 A 38 38 0 0 0 ${mapX(2.5 - 2.5).toFixed(
    1
  )} 842" fill="none" stroke="#18181B" stroke-width="1" stroke-dasharray="3,2" />
  <text x="${mapX(0).toFixed(1)}" y="902" text-anchor="middle" font-size="11" font-weight="600" fill="#18181B">MAIN ENTRANCE &amp; FLORAL ARCH</text>

  <!-- Right Wall Winter Windows -->
  <rect x="1336" y="180" width="8" height="120" fill="#BAE6FD" stroke="#0284C7" stroke-width="1.2" />
  <rect x="1336" y="380" width="8" height="120" fill="#BAE6FD" stroke="#0284C7" stroke-width="1.2" />
  <rect x="1336" y="580" width="8" height="120" fill="#BAE6FD" stroke="#0284C7" stroke-width="1.2" />

  <!-- Buffet Stations (Left Wall) -->
  <rect x="${mapX(-30).toFixed(1)}" y="${mapY(-8.5).toFixed(1)}" width="22" height="90" fill="#F4F4F5" stroke="#18181B" stroke-width="1.2" />
  <rect x="${mapX(-30).toFixed(1)}" y="${mapY(1.5).toFixed(1)}" width="22" height="90" fill="#F4F4F5" stroke="#18181B" stroke-width="1.2" />
  <text x="${(mapX(-30) + 11).toFixed(1)}" y="${(mapY(-8.5) - 8).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="600" fill="#3F3F46">BUFFET</text>

  <!-- Patio Heaters -->
  <circle cx="${mapX(-23.4).toFixed(1)}" cy="${mapY(-4.5).toFixed(1)}" r="7" fill="#F59E0B" stroke="#18181B" stroke-width="1" />
  <circle cx="${mapX(-17.8).toFixed(1)}" cy="${mapY(-4.5).toFixed(1)}" r="7" fill="#F59E0B" stroke="#18181B" stroke-width="1" />
  <circle cx="${mapX(-23.4).toFixed(1)}" cy="${mapY(6.0).toFixed(1)}" r="7" fill="#F59E0B" stroke="#18181B" stroke-width="1" />
  <circle cx="${mapX(-17.8).toFixed(1)}" cy="${mapY(6.0).toFixed(1)}" r="7" fill="#F59E0B" stroke="#18181B" stroke-width="1" />

  <!-- Royal Mandap & Stage -->
  <rect x="${stageX.toFixed(1)}" y="${stageY.toFixed(1)}" width="${stageW.toFixed(
    1
  )}" height="${stageH.toFixed(1)}" fill="#FEF9C3" stroke="#18181B" stroke-width="1.4" />
  <text x="${(stageX + stageW / 2).toFixed(1)}" y="${(stageY + stageH / 2).toFixed(
    1
  )}" text-anchor="middle" dominant-baseline="middle" font-size="13" font-weight="700" fill="#18181B">12m × 4m ROYAL MANDAP &amp; STAGE</text>

  <!-- Central Dance Floor -->
  <rect x="${dfX.toFixed(1)}" y="${dfY.toFixed(1)}" width="${dfW.toFixed(1)}" height="${dfH.toFixed(
    1
  )}" fill="#F8FAFC" stroke="#18181B" stroke-width="1.4" />
  ${dfGridLines.join("\n")}
  <rect x="${(dfX + dfW / 2 - 75).toFixed(1)}" y="${(dfY + dfH / 2 - 14).toFixed(
    1
  )}" width="150" height="28" rx="4" fill="#FFFFFF" stroke="#E4E4E7" stroke-width="1" />
  <text x="${(dfX + dfW / 2).toFixed(1)}" y="${(dfY + dfH / 2).toFixed(
    1
  )}" text-anchor="middle" dominant-baseline="middle" font-size="12" font-weight="700" fill="#18181B">7m × 6m Dance Floor</text>

  <!-- 50 Banquet Tables + Chairs -->
  ${tableSvgs}
</svg>`;
}

export function downloadFloorPlanSvg(input: FloorPlanInput): void {
  const svg = buildArchitecturalFloorPlanSvg(input);
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `milaap-floor-plan-v${input.planVersion || 0}.svg`;
  a.click();
  URL.revokeObjectURL(url);
}

export function openPrintableFloorPlan(input: FloorPlanInput): void {
  const svg = buildArchitecturalFloorPlanSvg(input);
  const guestMap = new Map(input.guests.map((g) => [g.guest_id, g]));
  const byTable = new Map<string, Array<{ seat: number; guest: Guest }>>();

  for (const a of input.assignments) {
    const g = guestMap.get(a.guest_id);
    if (!g) continue;
    const list = byTable.get(a.table_id) ?? [];
    list.push({ seat: a.seat_number, guest: g });
    byTable.set(a.table_id, list);
  }

  const tableCards = input.tables
    .filter((t) => t.active)
    .map((t) => {
      const members = (byTable.get(t.table_id) ?? []).sort((a, b) => a.seat - b.seat);
      const rows = members
        .map(
          (m) =>
            `<li><strong>#${m.seat}</strong> ${escapeXml(m.guest.name)} <span style="color:#71717a">(${escapeXml(
              m.guest.group_id
            )})</span>${m.guest.locked_table_id ? " 🔒" : ""}${
              m.guest.accessibility.requires_accessible_table ? " ♿" : ""
            }</li>`
        )
        .join("");
      return `
        <div style="border:1px solid #d4d4d8;border-radius:6px;padding:10px;break-inside:avoid;">
          <div style="font-weight:700;font-size:13px;margin-bottom:4px;">${escapeXml(
            t.label
          )} · ${members.length}/${t.capacity} (${escapeXml(t.zone)})</div>
          <ul style="margin:0;padding-left:16px;font-size:11px;line-height:1.5;">${
            rows || "<li style='color:#a1a1aa'>No guests assigned</li>"
          }</ul>
        </div>
      `;
    })
    .join("");

  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>MILAAP Floor Plan v${input.planVersion || 0}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; margin: 20px; color: #18181b; }
    .svg-wrap { width: 100%; max-width: 1200px; margin: 0 auto 24px auto; }
    .svg-wrap svg { width: 100%; height: auto; }
    .roster { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; page-break-before: always; }
    @media print { body { margin: 8mm; } }
  </style>
</head>
<body>
  <div class="svg-wrap">${svg}</div>
  <h2 style="font-size:16px;margin-bottom:10px;">Seating Roster by Table (Plan v${
    input.planVersion || 0
  })</h2>
  <div class="roster">${tableCards}</div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`);
  win.document.close();
}
