import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { onSphere, graticule } from "../geometry/geo.ts";
import { extent } from "../geometry/stats.ts";

export interface WindGlobe3DRow {
  lon: number;
  lat: number;
  u: number;
  v: number;
  id?: string | number;
}
export type WindGlobe3DOptions = FigureOptions<readonly WindGlobe3DRow[]> & { outlines?: [number, number][][] };
export type WindGlobe3DHandle = FigureHandle<WindGlobe3DRow, readonly WindGlobe3DRow[], WindGlobe3DOptions>;

export function windGlobe3D(container: HTMLElement, options: WindGlobe3DOptions = {}): WindGlobe3DHandle {
  return figure(container, options, {
    name: "3D wind globe",
    numbers: ["lon", "lat", "u", "v"],
    id: (row) => row.id ?? `${row.lon},${row.lat}`,
    equal: true,
    animated: true,
    build(rows, draw, o) {
      for (const line of graticule(30)) draw.path(line, { color: draw.style["grid-color"], width: 1 });
      for (const outline of o.outlines ?? []) draw.path(outline.map(([lon, lat]) => onSphere(lon, lat)), { color: draw.style["axis-color"], width: 1 });
      const [, max] = extent(rows.map((r) => Math.hypot(r.u, r.v)));
      rows.forEach((row, n) => {
        const speed = Math.hypot(row.u, row.v), t = speed / (max || 1);
        const phase = (draw.time * 0.5 + (n * 0.618) % 1) % 1;
        const scale = 14 / (max || 1), stretch = 1 / Math.max(0.2, Math.cos((row.lat * Math.PI) / 180));
        const at = (k: number) => onSphere(row.lon + row.u * scale * stretch * k, row.lat + row.v * scale * k, 1.01);
        const item = draw.item(row.key, { ...row, speed }), color = draw.ramp(t);
        draw.line(at(0), at(1), { color: [color[0], color[1], color[2], 0.35], width: 1 }, item);
        draw.line(at(Math.max(0, phase - 0.3)), at(phase), { color, width: 2.5 }, item);
      });
    },
  });
}
