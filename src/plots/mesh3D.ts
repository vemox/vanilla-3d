import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type MeshData, type MeshRow, meshRows, isMesh, drawMesh, byValue } from "../geometry/meshData.ts";

export type Mesh3DRow = MeshRow;
export type Mesh3DOptions = FigureOptions<MeshData> & { color?: "value" | "series" };
export type Mesh3DHandle = FigureHandle<Mesh3DRow, MeshData, Mesh3DOptions>;

export function mesh3D(container: HTMLElement, options: Mesh3DOptions = {}): Mesh3DHandle {
  return figure(container, options, {
    name: "3D mesh",
    rows: meshRows,
    accepts: isMesh,
    equal: true,
    build(rows, draw, o) {
      rows.forEach((row, n) => {
        const item = draw.item(row.key, { id: row.id, vertices: row.positions.length / 3, faces: row.indices.length / 3 });
        drawMesh(draw, row, o.color === "value" || row.values ? byValue(draw, row) : () => draw.series(n), item);
      });
    },
  });
}
