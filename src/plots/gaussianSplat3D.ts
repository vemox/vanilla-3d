import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";

export interface GaussianSplat3DRow {
  x: number;
  y: number;
  z: number;
  radius?: number;
  color?: [number, number, number];
  opacity?: number;
  id?: string | number;
}
export type GaussianSplat3DOptions = FigureOptions<readonly GaussianSplat3DRow[]>;
export type GaussianSplat3DHandle = FigureHandle<GaussianSplat3DRow, readonly GaussianSplat3DRow[], GaussianSplat3DOptions>;

export function gaussianSplat3D(container: HTMLElement, options: GaussianSplat3DOptions = {}): GaussianSplat3DHandle {
  return figure(container, options, {
    name: "3D Gaussian splats",
    numbers: ["x", "y", "z"],
    equal: true,
    build(rows, draw) {
      for (const row of rows) {
        const base = row.color ? [...row.color, 1] as [number, number, number, number] : draw.series(0);
        draw.point([row.x, row.y, row.z], { color: [base[0], base[1], base[2], row.opacity ?? 0.6], size: row.radius ?? 24, shape: "soft" }, draw.item(row.key, row));
      }
    },
  });
}
