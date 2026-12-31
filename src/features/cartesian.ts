/** The axes box of a cartesian plot: domains from the data, grid and edges, tick labels. */
import { project, type Mat4, type Vec3 } from "../core/math.ts";
import { updateDomain } from "../core/scale.ts";
import type { View } from "../core/view.ts";
import type { LineSet } from "../render/scene.ts";
import { axesGeometry, type AxesGeometry, type AxisSpec } from "./axes.ts";
import { labelLayer, placeLabels, type Label, type Placed } from "./labels.ts";

export interface FixedDomains {
  x?: [number, number];
  y?: [number, number];
  z?: [number, number];
}

export interface Cartesian {
  /** The data changed; `reset` also forgets the current domains. */
  changed(reset?: boolean): void;
  /** `bounds` is `[min x, min y, min z, max x, max y, max z]`. It is only called after a change. */
  domains(bounds: () => number[] | null, fixed: FixedDomains | undefined): [number, number][];
  lines(names: readonly [string, string, string], categories?: readonly (readonly string[] | undefined)[]): LineSet[];
  drawLabels(matrix: Mat4, taken?: readonly Placed[]): void;
  destroy(): void;
}

export function cartesian(view: View): Cartesian {
  const layer = labelLayer(view.stage);
  let domains: [number, number][] | null = null;
  let stale = true;
  let axes: AxesGeometry | null = null;
  let key = "";
  const projected: Vec3 = [0, 0, 0];
  return {
    changed(reset) {
      stale = true;
      if (reset) domains = null;
    },
    domains(bounds, fixed) {
      if (stale || !domains) {
        stale = false;
        const extent = bounds();
        const current = domains;
        domains = (["x", "y", "z"] as const).map(
          (name, a) => fixed?.[name] ?? (extent ? updateDomain(current?.[a] ?? null, extent[a]!, extent[a + 3]!) : [0, 1]),
        );
        key = "";
      }
      return domains;
    },
    lines(names, categories) {
      const az = (view.camera.state.azimuth * Math.PI) / 180;
      const octant: [number, number, number] = [
        Math.sin(az) >= 0 ? 1 : -1, view.camera.state.elevation >= 0 ? 1 : -1, Math.cos(az) >= 0 ? 1 : -1,
      ];
      const next = `${octant}|${domains!.join(";")}|${names.join(";")}|${JSON.stringify(categories ?? [])}`;
      if (next !== key) {
        key = next;
        axes = axesGeometry(
          [0, 1, 2].map((a) => {
            const axis: AxisSpec = { label: names[a]!, domain: domains![a]! };
            const list = categories?.[a];
            if (list) axis.categories = list;
            return axis;
          }) as [AxisSpec, AxisSpec, AxisSpec],
          octant,
        );
      }
      const { style, dpr } = view;
      return [
        { data: axes!.grid, color: style["grid-color"], width: Math.round(style["grid-width"] * dpr) },
        { data: axes!.edges, color: style["axis-color"], width: Math.round(style["axis-width"] * dpr) },
      ];
    },
    drawLabels(matrix, taken) {
      const size = { width: view.width / view.dpr, height: view.height / view.dpr };
      const texts: Label[] = [];
      for (const l of axes!.labels)
        if (project(projected, matrix, l.x, l.y, l.z, size.width, size.height))
          texts.push({ x: projected[0], y: projected[1], text: l.text, priority: l.priority });
      const height = Math.ceil(view.style["font-size"] * 1.25);
      layer.show(placeLabels(texts, (text) => view.textWidth(text), height, size, view.dpr, taken));
    },
    destroy() {
      layer.destroy();
    },
  };
}
