import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";

export interface TernaryPrism3DRow {
  a: number;
  b: number;
  c: number;
  value: number;
  series?: number;
  id?: string | number;
}
export type TernaryPrism3DOptions = FigureOptions<readonly TernaryPrism3DRow[]>;
export type TernaryPrism3DHandle = FigureHandle<TernaryPrism3DRow, readonly TernaryPrism3DRow[], TernaryPrism3DOptions>;

export function ternaryPrism3D(container: HTMLElement, options: TernaryPrism3DOptions = {}): TernaryPrism3DHandle {
  return figure(container, options, {
    name: "3D ternary prism",
    numbers: ["a", "b", "c", "value"],
    accepts: (row) => row.a >= 0 && row.b >= 0 && row.c >= 0 && row.a + row.b + row.c > 0,
    equal: true,
    build(rows, draw) {
      const corners = [[-3, 1.732], [3, 1.732], [0, -3.464]] as const;
      const values = rows.map((r) => r.value), low = Math.min(0, ...values), high = Math.max(...values, low + 1);
      const height = (v: number) => ((v - low) / (high - low)) * 5;
      const axis = { color: draw.style["axis-color"], width: 1 };
      corners.forEach(([x, z], i) => {
        const [nx, nz] = corners[(i + 1) % 3]!;
        for (const y of [0, 5]) draw.line([x, y, z], [nx, y, nz], axis);
        draw.line([x, 0, z], [x, 5, z], axis);
        draw.label([x * 1.18, 0, z * 1.18], "abc"[i]!, 1e6);
      });
      for (const row of rows) {
        const sum = row.a + row.b + row.c, weights = [row.a / sum, row.b / sum, row.c / sum];
        const x = weights.reduce((s, w, i) => s + w * corners[i]![0], 0), z = weights.reduce((s, w, i) => s + w * corners[i]![1], 0);
        const item = draw.item(row.key, row), color = draw.series(row.series);
        draw.line([x, 0, z], [x, height(row.value), z], { color: [color[0], color[1], color[2], 0.4], width: 1 }, item);
        draw.point([x, height(row.value), z], { color }, item);
      }
    },
  });
}
