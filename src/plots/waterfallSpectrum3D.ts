import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";

export interface WaterfallSpectrum3DRow {
  time: number;
  values: number[];
}
export type WaterfallSpectrum3DOptions = FigureOptions<readonly WaterfallSpectrum3DRow[]>;
export type WaterfallSpectrum3DHandle = FigureHandle<WaterfallSpectrum3DRow, readonly WaterfallSpectrum3DRow[], WaterfallSpectrum3DOptions>;

export function waterfallSpectrum3D(container: HTMLElement, options: WaterfallSpectrum3DOptions = {}): WaterfallSpectrum3DHandle {
  return figure(container, options, {
    name: "3D waterfall spectrum",
    numbers: ["time"],
    id: (row) => row.time,
    accepts: (row) => Array.isArray(row.values),
    build(rows, draw) {
      const max = Math.max(1e-9, ...rows.flatMap((r) => r.values));
      draw.names = ["bin", "level", "time"];
      for (const row of rows) {
        const item = draw.item(row.key, { time: row.time, peak: Math.max(...row.values) });
        for (let i = 1; i < row.values.length; i++)
          draw.line([i - 1, row.values[i - 1]!, row.time], [i, row.values[i]!, row.time], { color: draw.ramp((row.values[i - 1]! + row.values[i]!) / 2 / max), width: 1.5 }, item);
      }
    },
  });
}
