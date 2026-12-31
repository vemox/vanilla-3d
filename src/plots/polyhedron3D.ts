import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { add } from "../geometry/vec.ts";

export interface Polyhedron3DRow {
  id: string | number;
  vertices: [number, number, number][];
  faces: number[][];
  position?: [number, number, number];
}
export type Polyhedron3DOptions = FigureOptions<readonly Polyhedron3DRow[]>;
export type Polyhedron3DHandle = FigureHandle<Polyhedron3DRow, readonly Polyhedron3DRow[], Polyhedron3DOptions>;

export function polyhedron3D(container: HTMLElement, options: Polyhedron3DOptions = {}): Polyhedron3DHandle {
  return figure(container, options, {
    name: "3D polyhedron",
    accepts: (row) => Array.isArray(row.vertices) && row.vertices.every((v) => v.every(Number.isFinite)) && Array.isArray(row.faces) && row.faces.every((f) => f.every((i) => row.vertices[i] !== undefined)),
    equal: true,
    build(rows, draw) {
      rows.forEach((row, n) => {
        const at = (i: number) => add(row.vertices[i]!, row.position ?? [0, 0, 0]);
        row.faces.forEach((face, f) => {
          const item = draw.item(`${row.key}:${f}`, { shape: row.id, face: f, sides: face.length });
          for (let i = 1; i + 1 < face.length; i++) draw.triangle(at(face[0]!), at(face[i]!), at(face[i + 1]!), draw.series(n), item);
          face.forEach((v, i) => draw.line(at(v), at(face[(i + 1) % face.length]!), { color: draw.style.foreground, width: 1 }, item));
        });
      });
    },
  });
}
