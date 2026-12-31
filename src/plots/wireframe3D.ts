import type { CameraState } from "../core/camera.ts";
import {
  gridPlot, type GridData, type GridDiagnostics, type GridEvents, type GridHandle, type GridOptions, type GridRegion, type GridRow, type PickedCell,
} from "../features/gridPlot.ts";
import { wireSegments } from "../geometry/grid.ts";

export type { CameraState, GridData, GridRegion, GridRow, PickedCell };

export interface Wireframe3DOptions extends GridOptions {
  /** Draw every n-th grid line. Default 1. */
  stride?: number;
}
export type Wireframe3DEvents = GridEvents;
export type Wireframe3DDiagnostics = GridDiagnostics;
export type Wireframe3DHandle = GridHandle<Wireframe3DOptions>;

export function wireframe3D(container: HTMLElement, options: Wireframe3DOptions = {}): Wireframe3DHandle {
  const opts: Wireframe3DOptions = { ...options };
  let data: Float32Array = new Float32Array(0);
  let built = 0;
  return gridPlot(container, opts, {
    name: "3D wireframe",
    draw(scene, mesh, grid, style, dpr, rebuilt) {
      const stride = Math.max(1, Math.floor(opts.stride ?? 1));
      if (rebuilt || stride !== built) {
        built = stride;
        data = wireSegments(mesh, grid, stride);
      }
      scene.lines.push({ data, color: style["wireframe-color"], width: style["line-width"] * dpr * 0.5, solid: true });
    },
  }, () => ({ show() {}, hide() {}, destroy() {} }));
}
