import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type VolumeData, type VolumeRow, volumeRows, isVolume, patchVolume } from "../geometry/volume.ts";
import { volumeBox } from "../geometry/volumeBox.ts";
import { volumeLayer } from "../render/volume.ts";

export type DicomVolume3DRow = VolumeRow;
export type DicomVolume3DOptions = FigureOptions<VolumeData> & { opacity?: number; window?: [number, number] };
export type DicomVolume3DHandle = FigureHandle<DicomVolume3DRow, VolumeData, DicomVolume3DOptions>;

export function dicomVolume3D(container: HTMLElement, options: DicomVolume3DOptions = {}): DicomVolume3DHandle {
  const layer = volumeLayer();
  return figure(container, options, {
    name: "3D medical volume",
    rows: volumeRows,
    patch: patchVolume,
    accepts: isVolume,
    equal: true,
    layer: () => layer,
    build(rows, draw, o) {
      layer.set(rows, draw.style, { mode: "window", opacity: o.opacity ?? 0.6, window: o.window ?? [0.2, 0.8] });
      volumeBox(draw, rows);
    },
  });
}
