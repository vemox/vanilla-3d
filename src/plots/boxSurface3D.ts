import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type VolumeData, type VolumeRow, volumeRows, isVolume, patchVolume, reader } from "../geometry/volume.ts";

export type BoxSurface3DRow = VolumeRow;
export type BoxSurface3DOptions = FigureOptions<VolumeData>;
export type BoxSurface3DHandle = FigureHandle<BoxSurface3DRow, VolumeData, BoxSurface3DOptions>;

export function boxSurface3D(container: HTMLElement, options: BoxSurface3DOptions = {}): BoxSurface3DHandle {
  return figure(container, options, {
    name: "3D box surface",
    rows: volumeRows,
    patch: patchVolume,
    accepts: isVolume,
    equal: true,
    build(rows, draw) {
      for (const row of rows) {
        const { at, min, max } = reader(row);
        const color = (i: number, j: number, k: number) => draw.ramp((at(i, j, k) - min) / (max - min || 1));
        const item = draw.item(row.key, { dims: row.dims.join(" × "), min, max });
        for (let axis = 0; axis < 3; axis++)
          for (const side of [0, row.dims[axis]! - 1]) {
            const u = (axis + 1) % 3, v = (axis + 2) % 3;
            const point = (i: number, j: number): [number, number, number] => {
              const p: [number, number, number] = [0, 0, 0];
              p[axis] = side;
              p[u] = i;
              p[v] = j;
              return p;
            };
            for (let j = 0; j + 1 < row.dims[v]!; j++)
              for (let i = 0; i + 1 < row.dims[u]!; i++) {
                const a = point(i, j), b = point(i + 1, j), c = point(i + 1, j + 1), d = point(i, j + 1);
                draw.triangle(a, b, c, [color(...a), color(...b), color(...c)], item, false);
                draw.triangle(a, c, d, [color(...a), color(...c), color(...d)], item, false);
              }
          }
      }
    },
  });
}
