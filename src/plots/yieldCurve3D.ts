import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { groupBy, extent } from "../geometry/stats.ts";

export interface YieldCurve3DRow {
  date: number;
  maturity: number;
  yield: number;
  id?: string | number;
}
export type YieldCurve3DOptions = FigureOptions<readonly YieldCurve3DRow[]>;
export type YieldCurve3DHandle = FigureHandle<YieldCurve3DRow, readonly YieldCurve3DRow[], YieldCurve3DOptions>;

export function yieldCurve3D(container: HTMLElement, options: YieldCurve3DOptions = {}): YieldCurve3DHandle {
  return figure(container, options, {
    name: "3D yield curve surface",
    numbers: ["date", "maturity", "yield"],
    id: (row) => row.id ?? `${row.date}|${row.maturity}`,
    build(rows, draw) {
      const curves = [...groupBy(rows, (r) => String(r.date)).values()].map((list) => [...list].sort((a, b) => a.maturity - b.maturity)).sort((a, b) => a[0]!.date - b[0]!.date);
      const [low, high] = extent(rows.map((r) => r.yield));
      const color = (v: number) => draw.ramp((v - low) / (high - low || 1));
      draw.names = ["maturity", "yield", "date"];
      curves.forEach((curve, j) => {
        curve.forEach((row, i) => {
          const item = draw.item(row.key, row), before = curve[i - 1];
          if (before) draw.line([before.maturity, before.yield, before.date], [row.maturity, row.yield, row.date], { color: color(row.yield) }, item);
          const next = curves[j + 1], a = next?.[i], b = next?.[i - 1];
          if (before && a && b)
            draw.quad([before.maturity, before.yield, before.date], [row.maturity, row.yield, row.date], [a.maturity, a.yield, a.date], [b.maturity, b.yield, b.date], color(row.yield), item);
        });
      });
    },
  });
}
