import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type VolumeData, type VolumeRow, volumeRows, isVolume, patchVolume } from "../geometry/volume.ts";
import { volumeBox } from "../geometry/volumeBox.ts";
import { volumeLayer } from "../render/volume.ts";

export type MaximumIntensity3DRow = VolumeRow;
export type MaximumIntensity3DOptions = FigureOptions<VolumeData>;
export type MaximumIntensity3DHandle = FigureHandle<MaximumIntensity3DRow, VolumeData, MaximumIntensity3DOptions>;

export function maximumIntensity3D(container: HTMLElement, options: MaximumIntensity3DOptions = {}): MaximumIntensity3DHandle {
  const layer = volumeLayer();
  return figure(container, options, {
    name: "3D maximum intensity projection",
    rows: volumeRows,
    patch: patchVolume,
    accepts: isVolume,
    equal: true,
    layer: () => layer,
    build(rows, draw) {
      layer.set(rows, draw.style, { mode: "maximum" });
      volumeBox(draw, rows);
    },
  });
}
