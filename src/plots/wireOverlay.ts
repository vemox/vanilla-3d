import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type MeshData, type MeshRow, meshRows, isMesh, drawMesh, byValue } from "../geometry/meshData.ts";

export type WireOverlayRow = MeshRow;
export type WireOverlayOptions = FigureOptions<MeshData>;
export type WireOverlayHandle = FigureHandle<WireOverlayRow, MeshData, WireOverlayOptions>;

export function wireOverlay(container: HTMLElement, options: WireOverlayOptions = {}): WireOverlayHandle {
  return figure(container, options, {
    name: "Wireframe overlay",
    rows: meshRows,
    accepts: isMesh,
    equal: true,
    build(rows, draw) {
      for (const row of rows) {
        const item = draw.item(row.key, { vertices: row.positions.length / 3, faces: row.indices.length / 3 });
        drawMesh(draw, row, byValue(draw, row), item);
        drawMesh(draw, row, () => draw.style.foreground, item, true);
      }
    },
  });
}
