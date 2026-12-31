import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { add } from "../geometry/vec.ts";

export interface FlatShapes3DRow {
  kind: "disc" | "square" | "triangle" | "ring";
  position: [number, number, number];
  size: number;
  series?: number;
  id?: string | number;
}
export type FlatShapes3DOptions = FigureOptions<readonly FlatShapes3DRow[]>;
export type FlatShapes3DHandle = FigureHandle<FlatShapes3DRow, readonly FlatShapes3DRow[], FlatShapes3DOptions>;

export function flatShapes3D(container: HTMLElement, options: FlatShapes3DOptions = {}): FlatShapes3DHandle {
  return figure(container, options, {
    name: "3D flat shapes",
    numbers: ["size"],
    accepts: (row) => row.position?.every(Number.isFinite) && row.size > 0,
    equal: true,
    build(rows, draw) {
      const sides = { disc: 32, square: 4, triangle: 3, ring: 32 };
      for (const row of rows) {
        const n = sides[row.kind] ?? 4, item = draw.item(row.key, { kind: row.kind, size: row.size, position: row.position.join(", ") });
        const at = (i: number, r: number): [number, number, number] => {
          const a = (i / n) * Math.PI * 2 + (row.kind === "square" ? Math.PI / 4 : Math.PI / 2);
          return add(row.position, [Math.cos(a) * r, 0, -Math.sin(a) * r]);
        };
        for (let i = 0; i < n; i++)
          if (row.kind === "ring") draw.quad(at(i, row.size * 0.6), at(i, row.size), at(i + 1, row.size), at(i + 1, row.size * 0.6), draw.series(row.series), item, false);
          else draw.triangle(row.position, at(i, row.size), at(i + 1, row.size), draw.series(row.series), item, false);
      }
    },
  });
}
