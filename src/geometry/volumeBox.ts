import type { Draw, Vec } from "./draw.ts";
import type { VolumeRow } from "./volume.ts";

export function volumeBox(draw: Draw, rows: readonly (VolumeRow & { key: string })[]): void {
  const widest = Math.max(1, ...rows.flatMap((r) => r.dims.map((d, a) => (d - 1) * (r.spacing?.[a] ?? 1))));
  for (const row of rows) {
    const half = row.dims.map((d, a) => (((d - 1) * (row.spacing?.[a] ?? 1)) / widest) * 1.25);
    const item = draw.item(row.key, { id: row.id, dims: row.dims.join(" × ") });
    const corner = (n: number): Vec => [n & 1 ? half[0]! : -half[0]!, n & 2 ? half[1]! : -half[1]!, n & 4 ? half[2]! : -half[2]!];
    for (let n = 0; n < 8; n++)
      for (const bit of [1, 2, 4]) if (!(n & bit)) draw.line(corner(n), corner(n | bit), { color: draw.style["axis-color"], width: 1 }, item);
  }
}
