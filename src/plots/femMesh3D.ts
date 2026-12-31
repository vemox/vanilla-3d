import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type MeshData, type MeshRow, meshRows, isMesh, vertex } from "../geometry/meshData.ts";
import { extent } from "../geometry/stats.ts";
import { lerp } from "../geometry/vec.ts";

export type FemMesh3DRow = MeshRow;
export type FemMesh3DOptions = FigureOptions<MeshData> & { shrink?: number };
export type FemMesh3DHandle = FigureHandle<FemMesh3DRow, MeshData, FemMesh3DOptions>;

export function femMesh3D(container: HTMLElement, options: FemMesh3DOptions = {}): FemMesh3DHandle {
  return figure(container, options, {
    name: "3D finite element mesh",
    rows: meshRows,
    accepts: isMesh,
    equal: true,
    build(rows, draw, o) {
      for (const row of rows) {
        const values = row.values ?? Array.from({ length: row.positions.length / 3 }, () => 0);
        const [low, high] = extent(values);
        for (let t = 0; t < row.indices.length; t += 3) {
          const ids = [row.indices[t]!, row.indices[t + 1]!, row.indices[t + 2]!];
          const corners = ids.map((i) => vertex(row, i));
          const center = [0, 1, 2].map((a) => (corners[0]![a]! + corners[1]![a]! + corners[2]![a]!) / 3) as [number, number, number];
          const [a, b, c] = corners.map((p) => lerp(p, center, o.shrink ?? 0.08));
          const mean = ids.reduce((s, i) => s + values[i]!, 0) / 3;
          const item = draw.item(`element ${t / 3}`, { element: t / 3, nodes: ids.join(", "), mean });
          draw.triangle(a!, b!, c!, draw.ramp((mean - low) / (high - low || 1)), item);
          draw.path([a!, b!, c!, a!], { color: draw.style.foreground, width: 1 }, item);
        }
      }
    },
  });
}
