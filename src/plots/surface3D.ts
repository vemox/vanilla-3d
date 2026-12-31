import type { CameraState } from "../core/camera.ts";
import { css } from "../core/theme.ts";
import { colorbar } from "../features/colorbar.ts";
import {
  gridPlot, type GridData, type GridDiagnostics, type GridEvents, type GridHandle, type GridOptions, type GridRegion, type GridRow, type PickedCell,
} from "../features/gridPlot.ts";
import { surfaceLayer, type SurfaceState } from "../render/surface.ts";

export type { CameraState, GridData, GridRegion, GridRow, PickedCell };

export interface Surface3DOptions extends GridOptions {
  /** `colormap` by value (default), one colour, or a checkerboard of cells. */
  fill?: "colormap" | "solid" | "checker";
  /** Draw cell borders on the surface. */
  wireframe?: boolean;
}
export type Surface3DEvents = GridEvents;
export type Surface3DDiagnostics = GridDiagnostics;
export type Surface3DHandle = GridHandle<Surface3DOptions>;

export function surface3D(container: HTMLElement, options: Surface3DOptions = {}): Surface3DHandle {
  const opts: Surface3DOptions = { ...options };
  const clear: [number, number, number, number] = [0, 0, 0, 0];
  const state: SurfaceState = {
    mesh: { vertices: new Float32Array(0), indices: new Uint32Array(0) }, version: 0, fill: "colormap", ramp: [-1, 1],
    low: clear, mid: clear, high: clear, solid: clear, wire: clear, wireWidth: 1, ambient: 0.55,
  };
  const layer = surfaceLayer(state);
  return gridPlot(container, opts, {
    name: "3D surface",
    draw(scene, mesh, _grid, style, dpr, rebuilt) {
      if (rebuilt) {
        state.mesh = mesh;
        state.version++;
        let min = Infinity, max = -Infinity;
        for (const i of mesh.indices) {
          const y = mesh.vertices[i * 8 + 1]!;
          if (y < min) min = y;
          if (y > max) max = y;
        }
        state.ramp = min <= max ? [min, max] : [-1, 1];
      }
      state.fill = opts.fill ?? "colormap";
      state.low = style["colormap-low"];
      state.mid = style["colormap-mid"];
      state.high = style["colormap-high"];
      state.solid = style["series-1"];
      state.wire = opts.wireframe ? style["wireframe-color"] : clear;
      state.wireWidth = style["grid-width"] * dpr;
      state.ambient = style.ambient;
      scene.layers = [layer];
    },
    key: (style) => ((opts.fill ?? "colormap") === "colormap" ? [css(style["colormap-low"]), css(style["colormap-mid"]), css(style["colormap-high"])] : null),
    dispose: () => layer.destroy(),
  }, colorbar);
}
