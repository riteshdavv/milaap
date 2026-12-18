import type { VenueTable } from "@/types/milaap";

// 100% bilaterally symmetric, collision-free 50-table layout:
// - Left Wing:  3 cols x 6 rows = 18 tables (clear of buffet at x = -31.8 and aisle at x = -11.2)
// - Center:     2 VIP tables flanking upper dance floor + 12 tables flanking central entrance runner = 14 tables
// - Right Wing: 3 cols x 6 rows = 18 tables (exact mirror of Left Wing)
const LAYOUT_50: Array<[number, number]> = (() => {
  const coords: Array<[number, number]> = [];

  const wingRows = [-12.5, -7.2, -1.9, 3.4, 8.7, 14.0];
  const leftCols = [-26.2, -20.6, -15.0];
  const rightCols = [15.0, 20.6, 26.2];

  // 1. Left Wing (18 tables)
  for (const wz of wingRows) {
    for (const wx of leftCols) {
      coords.push([wx, wz]);
    }
  }

  // 2. Center (14 tables: 2 flanking lower dance floor + 12 flanking entrance runner, exact 5.0m row spacing)
  coords.push([-7.8, -0.2], [7.8, -0.2]);
  const centerCols = [-7.8, -4.0, 4.0, 7.8];
  const centerRows = [4.5, 9.1, 13.7];
  for (const cz of centerRows) {
    for (const cx of centerCols) {
      coords.push([cx, cz]);
    }
  }

  // 3. Right Wing (18 tables)
  for (const wz of wingRows) {
    for (const wx of rightCols) {
      coords.push([wx, wz]);
    }
  }

  return coords;
})();

export function tableToWorldPosition(table: VenueTable): [number, number, number] {
  const match = /\d+/.exec(table.table_id);
  const idx = match ? parseInt(match[0], 10) - 1 : -1;
  if (idx >= 0 && idx < LAYOUT_50.length) {
    const [wx, wz] = LAYOUT_50[idx];
    return [wx, 0, wz];
  }
  const x = (table.position.x - 525) * 0.058;
  const z = (table.position.y - 210) * 0.072 + 4.5;
  return [x, 0, z];
}

export const ZONE_META: Record<
  VenueTable["zone"],
  { label: string; color: string; badgeClass: string }
> = {
  heated_centre: {
    label: "Heated Centre",
    color: "#D9B982",
    badgeClass: "bg-champagne/20 text-champagne border-champagne/40",
  },
  warm_inner: {
    label: "Warm Inner",
    color: "#6E927D",
    badgeClass: "bg-sage/20 text-sage border-sage/40",
  },
  near_window: {
    label: "Near Window (Draught)",
    color: "#7795B5",
    badgeClass: "bg-winter/20 text-winter border-winter/40",
  },
  near_entrance: {
    label: "Near Entrance (Cold)",
    color: "#A85D53",
    badgeClass: "bg-terracotta/20 text-terracotta border-terracotta/40",
  },
};
