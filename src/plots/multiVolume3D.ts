import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type VolumeRow, isVolume, patchVolume } from "../geometry/volume.ts";
import { volumeBox } from "../geometry/volumeBox.ts";
import { volumeLayer } from "../render/volume.ts";

export type MultiVolume3DRow = VolumeRow;
export type MultiVolume3DOptions = FigureOptions<readonly VolumeRow[]> & { opacity?: number };
export type MultiVolume3DHandle = FigureHandle<MultiVolume3DRow, readonly VolumeRow[], MultiVolume3DOptions>;

export function multiVolume3D(container: HTMLElement, options: MultiVolume3DOptions = {}): MultiVolume3DHandle {
  const layer = volumeLayer();
  return figure(container, options, {
    name: "3D multi-volume rendering",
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
