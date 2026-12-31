import { squarify, type Rect } from "./tree.ts";
import { groupBy } from "./stats.ts";

export interface CityRow {
  id: string | number;
  district?: string;
  area: number;
  height: number;
  heat?: number;
  time?: number;
  label?: string;
}

export interface Plot {
  district: string;
  rect: Rect;
  buildings: { row: CityRow; rect: Rect }[];
}

export const isBuilding = (row: CityRow): boolean => Number.isFinite(row.area) && Number.isFinite(row.height);

export function cityPlan(rows: readonly CityRow[], side: number = 20, gap: number = 0.25): Plot[] {
  const districts = [...groupBy(rows, (r) => r.district ?? "")].sort(([a], [b]) => a.localeCompare(b));
  const rects = squarify(districts.map(([, list]) => list.reduce((s, r) => s + Math.max(0, r.area), 0)), { x: -side / 2, z: -side / 2, width: side, depth: side });
  return districts.map(([district, list], d) => {
    const rect = rects[d]!;
    const inner = { x: rect.x + gap, z: rect.z + gap, width: Math.max(0, rect.width - gap * 2), depth: Math.max(0, rect.depth - gap * 2) };
    const sorted = [...list].sort((a, b) => String(a.id).localeCompare(String(b.id)));
    const parts = squarify(sorted.map((r) => r.area), inner);
    return { district, rect, buildings: sorted.map((row, i) => ({ row, rect: parts[i]! })) };
  });
}
