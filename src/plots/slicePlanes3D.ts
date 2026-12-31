import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type VolumeData, type VolumeRow, volumeRows, isVolume, patchVolume, reader } from "../geometry/volume.ts";

export type SlicePlanes3DRow = VolumeRow;
export type SlicePlanes3DOptions = FigureOptions<VolumeData> & { slices?: [number, number, number] };
export type SlicePlanes3DHandle = FigureHandle<SlicePlanes3DRow, VolumeData, SlicePlanes3DOptions>;

export function slicePlanes3D(container: HTMLElement, options: SlicePlanes3DOptions = {}): SlicePlanes3DHandle {
  return figure(container, options, {
    name: "3D slice planes",
    rows: volumeRows,
    patch: patchVolume,
    accepts: isVolume,
    equal: true,
    build(rows, draw, o) {
      for (const row of rows) {
        const { at, min, max } = reader(row);
        const color = (p: [number, number, number]) => draw.ramp((at(...p) - min) / (max - min || 1));
        for (let axis = 0; axis < 3; axis++) {
          const u = (axis + 1) % 3, v = (axis + 2) % 3;
          const slice = Math.round(Math.min(1, Math.max(0, o.slices?.[axis] ?? 0.5)) * (row.dims[axis]! - 1));
          const item = draw.item(`slice ${"xyz"[axis]}`, { axis: "xyz"[axis]!, index: slice });
          const point = (i: number, j: number): [number, number, number] => {
            const p: [number, number, number] = [0, 0, 0];
            p[axis] = slice;
            p[u] = i;
            p[v] = j;
            return p;
          };
          for (let j = 0; j + 1 < row.dims[v]!; j++)
            for (let i = 0; i + 1 < row.dims[u]!; i++) {
              const a = point(i, j), b = point(i + 1, j), c = point(i + 1, j + 1), d = point(i, j + 1);
              draw.triangle(a, b, c, [color(a), color(b), color(c)], item, false);
              draw.triangle(a, c, d, [color(a), color(c), color(d)], item, false);
            }
        }
      }
    },
  });
}
