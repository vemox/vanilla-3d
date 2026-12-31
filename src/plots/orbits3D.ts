import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { sphere } from "../geometry/shapes.ts";

export interface Orbits3DRow {
  name: string;
  radius: number;
  eccentricity?: number;
  inclination?: number;
  node?: number;
  periapsis?: number;
  phase?: number;
  id?: string | number;
}
export type Orbits3DOptions = FigureOptions<readonly Orbits3DRow[]> & { speed?: number };
export type Orbits3DHandle = FigureHandle<Orbits3DRow, readonly Orbits3DRow[], Orbits3DOptions>;

export function orbits3D(container: HTMLElement, options: Orbits3DOptions = {}): Orbits3DHandle {
  return figure(container, options, {
    name: "3D orbits",
    numbers: ["radius"],
    id: (row) => row.id ?? row.name,
    accepts: (row) => row.radius > 0 && (row.eccentricity ?? 0) >= 0 && (row.eccentricity ?? 0) < 1,
    equal: true,
    animated: true,
    build(rows, draw, o) {
      const max = Math.max(1e-9, ...rows.map((r) => r.radius));
      sphere(draw, [0, 0, 0], max * 0.05, draw.style["series-3"]);
      rows.forEach((row, n) => {
        const e = row.eccentricity ?? 0, rad = Math.PI / 180;
        const i = (row.inclination ?? 0) * rad, node = (row.node ?? 0) * rad, w = (row.periapsis ?? 0) * rad;
        const at = (anomaly: number): [number, number, number] => {
          const r = (row.radius * (1 - e * e)) / (1 + e * Math.cos(anomaly)), u = anomaly + w;
          const x = Math.cos(node) * Math.cos(u) - Math.sin(node) * Math.sin(u) * Math.cos(i);
          const z = Math.sin(node) * Math.cos(u) + Math.cos(node) * Math.sin(u) * Math.cos(i);
          return [x * r, Math.sin(u) * Math.sin(i) * r, -z * r];
        };
        const item = draw.item(row.key, row), color = draw.series(n);
        draw.path(Array.from({ length: 121 }, (_, k) => at((k / 120) * Math.PI * 2)), { color, width: 1 }, item);
        const mean = (row.phase ?? 0) * rad + draw.time * (o.speed ?? 1) * (max / row.radius) ** 1.5 * 0.4;
        let anomaly = mean;
        for (let k = 0; k < 6; k++) anomaly -= (anomaly - e * Math.sin(anomaly) - mean) / (1 - e * Math.cos(anomaly));
        const position = at(2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(anomaly / 2), Math.sqrt(1 - e) * Math.cos(anomaly / 2)));
        draw.point(position, { color, size: draw.style["point-size"] * 2 }, item);
        draw.label(position, row.name, row.radius, item);
      });
    },
  });
}
