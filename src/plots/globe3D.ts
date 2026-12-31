import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { onSphere, graticule } from "../geometry/geo.ts";
import { ellipsoid } from "../geometry/shapes.ts";
import { extent } from "../geometry/stats.ts";
import { fade } from "../geometry/draw.ts";

export interface Globe3DRow {
  lon: number;
  lat: number;
  value?: number;
  label?: string;
  id?: string | number;
}
export type Globe3DOptions = FigureOptions<readonly Globe3DRow[]> & { outlines?: [number, number][][] };
export type Globe3DHandle = FigureHandle<Globe3DRow, readonly Globe3DRow[], Globe3DOptions>;

export function globe3D(container: HTMLElement, options: Globe3DOptions = {}): Globe3DHandle {
  return figure(container, options, {
    name: "3D globe",
    numbers: ["lon", "lat"],
    equal: true,
    build(rows, draw, o) {
      ellipsoid(draw, [0, 0, 0], [[0.99, 0, 0], [0, 0.99, 0], [0, 0, 0.99]], fade(draw.series(0), 0.18), -1, 32);
      for (const line of graticule(30)) draw.path(line, { color: draw.style["grid-color"], width: 1 });
      for (const outline of o.outlines ?? []) draw.path(outline.map(([lon, lat]) => onSphere(lon, lat, 1.002)), { color: draw.style["axis-color"], width: 1 });
      const [, max] = extent(rows.map((r) => r.value ?? 0));
      for (const row of rows) {
        const t = (row.value ?? 0) / (max || 1), item = draw.item(row.key, row);
        const base = onSphere(row.lon, row.lat), tip = onSphere(row.lon, row.lat, 1 + t * 0.4);
        if (row.value !== undefined) draw.line(base, tip, { color: draw.ramp(t), width: 3 }, item);
        draw.point(tip, { color: row.value === undefined ? draw.series(1) : draw.ramp(t) }, item);
        if (row.label) draw.label(tip, row.label, row.value ?? 0, item);
      }
    },
  });
}
