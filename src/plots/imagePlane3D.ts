import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";

export interface ImagePlane3DRow {
  id: string | number;
  width: number;
  height: number;
  pixels: number[];
  position?: [number, number, number];
  scale?: number;
}
export type ImagePlane3DOptions = FigureOptions<readonly ImagePlane3DRow[]>;
export type ImagePlane3DHandle = FigureHandle<ImagePlane3DRow, readonly ImagePlane3DRow[], ImagePlane3DOptions>;

export function imagePlane3D(container: HTMLElement, options: ImagePlane3DOptions = {}): ImagePlane3DHandle {
  return figure(container, options, {
    name: "3D image planes",
    numbers: ["width", "height"],
    accepts: (row) => Array.isArray(row.pixels) && row.pixels.length === row.width * row.height && row.width * row.height <= 65_536,
    equal: true,
    build(rows, draw) {
      rows.forEach((row, n) => {
        const item = draw.item(row.key, { id: row.id, width: row.width, height: row.height });
        const [x, y, z] = row.position ?? [0, 0, n * 2], s = (row.scale ?? 4) / Math.max(row.width, row.height);
        const color = draw.scale(row.pixels);
        for (let j = 0; j < row.height; j++)
          for (let i = 0; i < row.width; i++) {
            const left = x + (i - row.width / 2) * s, top = y + (row.height / 2 - j) * s;
            draw.quad([left, top - s, z], [left + s, top - s, z], [left + s, top, z], [left, top, z], color(row.pixels[j * row.width + i]!), item, false);
          }
      });
    },
  });
}
