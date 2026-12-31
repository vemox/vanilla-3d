import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type VolumeData, type VolumeRow, volumeRows, isVolume, patchVolume } from "../geometry/volume.ts";
import { volumeBox } from "../geometry/volumeBox.ts";
import { volumeLayer } from "../render/volume.ts";

export type Volume3DRow = VolumeRow;
export type Volume3DOptions = FigureOptions<VolumeData> & { opacity?: number };
export type Volume3DHandle = FigureHandle<Volume3DRow, VolumeData, Volume3DOptions>;

export function volume3D(container: HTMLElement, options: Volume3DOptions = {}): Volume3DHandle {
  const layer = volumeLayer();
  return figure(container, options, {
    name: "3D volume rendering",
    rows: volumeRows,
    patch: patchVolume,
    accepts: isVolume,
    equal: true,
    layer: () => layer,
    build(rows, draw, o) {
      layer.set(rows, draw.style, { mode: "composite", opacity: o.opacity ?? 0.6 });
      volumeBox(draw, rows);
    },
  });
}
