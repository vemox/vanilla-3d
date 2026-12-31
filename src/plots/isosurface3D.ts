import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type VolumeData, type VolumeRow, volumeRows, isVolume, patchVolume, reader } from "../geometry/volume.ts";
import { isosurface } from "../geometry/isosurface.ts";

export type Isosurface3DRow = VolumeRow;
export type Isosurface3DOptions = FigureOptions<VolumeData> & { levels?: number[] };
export type Isosurface3DHandle = FigureHandle<Isosurface3DRow, VolumeData, Isosurface3DOptions>;

export function isosurface3D(container: HTMLElement, options: Isosurface3DOptions = {}): Isosurface3DHandle {
  return figure(container, options, {
    name: "3D isosurface",
    rows: volumeRows,
    patch: patchVolume,
    accepts: isVolume,
    equal: true,
    build(rows, draw, o) {
      for (const row of rows) {
        const { at, min, max } = reader(row);
        for (const level of o.levels ?? [(min + max) / 2]) {
          const item = draw.item(`level ${level}`, { level });
          const color = draw.ramp((level - min) / (max - min || 1));
          for (const [a, b, c] of isosurface(row.dims, at, level)) draw.triangle(a, b, c, color, item);
        }
      }
    },
  });
}
