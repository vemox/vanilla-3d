import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type VolumeData, type VolumeRow, volumeRows, isVolume, patchVolume, reader } from "../geometry/volume.ts";
import { box } from "../geometry/shapes.ts";

export type Voxel3DRow = VolumeRow;
export type Voxel3DOptions = FigureOptions<VolumeData> & { threshold?: number };
export type Voxel3DHandle = FigureHandle<Voxel3DRow, VolumeData, Voxel3DOptions>;

export function voxel3D(container: HTMLElement, options: Voxel3DOptions = {}): Voxel3DHandle {
  return figure(container, options, {
    name: "3D voxel plot",
    rows: volumeRows,
    patch: patchVolume,
    accepts: isVolume,
    equal: true,
    build(rows, draw, o) {
      for (const row of rows) {
        const { at, min, max } = reader(row);
        const threshold = o.threshold ?? (min + max) / 2;
        const [nx, ny, nz] = row.dims;
        for (let k = 0; k < nz; k++)
          for (let j = 0; j < ny; j++)
            for (let i = 0; i < nx; i++) {
              const value = at(i, j, k);
              if (value < threshold) continue;
              const hidden = i > 0 && j > 0 && k > 0 && i < nx - 1 && j < ny - 1 && k < nz - 1 &&
                [at(i - 1, j, k), at(i + 1, j, k), at(i, j - 1, k), at(i, j + 1, k), at(i, j, k - 1), at(i, j, k + 1)].every((v) => v >= threshold);
              if (!hidden)
                box(draw, [i, j, k], [i + 0.94, j + 0.94, k + 0.94], draw.ramp((value - min) / (max - min || 1)), draw.item(`voxel ${i},${j},${k}`, { i, j, k, value }));
            }
      }
    },
  });
}
