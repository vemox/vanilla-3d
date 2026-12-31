import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type MeshData, type MeshRow, meshRows, isMesh, vertex } from "../geometry/meshData.ts";
import { extent } from "../geometry/stats.ts";

export type ScalarOnMesh3DRow = MeshRow;
export type ScalarOnMesh3DOptions = FigureOptions<MeshData> & { domainValues?: [number, number] };
export type ScalarOnMesh3DHandle = FigureHandle<ScalarOnMesh3DRow, MeshData, ScalarOnMesh3DOptions>;

export function scalarOnMesh3D(container: HTMLElement, options: ScalarOnMesh3DOptions = {}): ScalarOnMesh3DHandle {
  return figure(container, options, {
    name: "3D scalar field on a mesh",
    rows: meshRows,
    accepts: (row) => isMesh(row) && Array.isArray(row.values) && row.values.length === row.positions.length / 3,
    equal: true,
    build(rows, draw, o) {
      for (const row of rows) {
        const values = row.values!, [low, high] = o.domainValues ?? extent(values);
        const color = (i: number) => draw.ramp((values[i]! - low) / (high - low || 1));
        for (let t = 0; t < row.indices.length; t += 3) {
          const [a, b, c] = [row.indices[t]!, row.indices[t + 1]!, row.indices[t + 2]!];
          const item = draw.item(`face ${t / 3}`, { face: t / 3, mean: (values[a]! + values[b]! + values[c]!) / 3 });
          draw.triangle(vertex(row, a), vertex(row, b), vertex(row, c), [color(a), color(b), color(c)], item, false);
        }
      }
    },
  });
}
