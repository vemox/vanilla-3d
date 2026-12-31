import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { spline, tube } from "../geometry/shapes.ts";
import { groupBy } from "../geometry/stats.ts";

export interface ProteinRibbon3DRow {
  x: number;
  y: number;
  z: number;
  structure?: "helix" | "sheet" | "coil";
  chain?: string;
  id?: string | number;
}
export type ProteinRibbon3DOptions = FigureOptions<readonly ProteinRibbon3DRow[]>;
export type ProteinRibbon3DHandle = FigureHandle<ProteinRibbon3DRow, readonly ProteinRibbon3DRow[], ProteinRibbon3DOptions>;

export function proteinRibbon3D(container: HTMLElement, options: ProteinRibbon3DOptions = {}): ProteinRibbon3DHandle {
  return figure(container, options, {
    name: "3D protein ribbon",
    numbers: ["x", "y", "z"],
    equal: true,
    build(rows, draw) {
      const widths = { helix: 0.55, sheet: 0.4, coil: 0.15 };
      const colors = { helix: draw.series(0), sheet: draw.series(1), coil: draw.series(2) };
      for (const list of groupBy(rows, (r) => r.chain ?? "").values()) {
        const curve = spline(list.map((r) => [r.x, r.y, r.z]), 6);
        list.forEach((row, i) => {
          const piece = curve.slice(i * 6, (i + 1) * 6 + 1);
          if (piece.length < 2) return;
          const kind = row.structure ?? "coil";
          tube(draw, piece, widths[kind], colors[kind], draw.item(row.key, row), 8);
        });
      }
    },
  });
}
