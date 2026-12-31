import { tickFormatter, ticks } from "../core/scale.ts";

export interface AxisSpec {
  label: string;
  domain: [number, number];
  /** Names instead of numbers: one equal slot each. The domain is ignored. */
  categories?: readonly string[];
}

export interface AxisText {
  x: number;
  y: number;
  z: number;
  text: string;
  /** Higher wins when labels collide. */
  priority: number;
}

export interface AxesGeometry {
  grid: Float32Array;
  edges: Float32Array;
  labels: AxisText[];
}

/**
 * Box, grid and tick labels of the [-1, 1] cube, for a camera in the given
 * octant (the signs of its position). Grid lies on the three walls behind the data.
 */
export function axesGeometry(axes: readonly [AxisSpec, AxisSpec, AxisSpec], octant: readonly [number, number, number]): AxesGeometry {
  const grid: number[] = [];
  const edges: number[] = [];
  const labels: AxisText[] = [];
  const back = octant.map((s) => -s);

  axes.forEach((axis, a) => {
    const names = axis.categories;
    // Grid lines go between categories, labels in their middle.
    const [d0, d1] = names ? [0, Math.max(1, names.length)] : axis.domain;
    const values = names ? Array.from({ length: names.length + 1 }, (_, i) => i) : ticks(d0, d1);
    const format = tickFormatter(values.length > 1 ? values[1]! - values[0]! : 1);
    const at = (v: number): number => ((v - d0) / (d1 - d0)) * 2 - 1;
    const others = [0, 1, 2].filter((o) => o !== a) as [number, number];
    for (const v of values) {
      for (const [wall, across] of [others, [others[1], others[0]]] as [number, number][]) {
        const p = [0, 0, 0], q = [0, 0, 0];
        p[a] = q[a] = at(v);
        p[wall] = q[wall] = back[wall]!;
        p[across] = -1;
        q[across] = 1;
        grid.push(...p, ...q);
      }
    }
    // Ticks run along a front edge of the floor; the vertical axis along a side edge.
    const anchor = [0, 0, 0];
    if (a === 0) [anchor[1], anchor[2]] = [back[1]!, octant[2]];
    else if (a === 2) [anchor[0], anchor[1]] = [octant[0], back[1]!];
    else [anchor[0], anchor[2]] = [octant[0], back[2]!];
    const out = others.map((o) => (o === 1 ? 0 : anchor[o]! * 0.13));
    const place = (position: number, distance: number): [number, number, number] => {
      const p = [...anchor] as [number, number, number];
      p[a] = position;
      others.forEach((o, i) => (p[o] = p[o]! + out[i]! * distance));
      return p;
    };
    for (const [i, v] of (names ?? values).entries()) {
      const [x, y, z] = place(at(typeof v === "string" ? i + 0.5 : v), 1);
      labels.push({ x, y, z, text: typeof v === "string" ? v : format(v), priority: 1 });
    }
    const [x, y, z] = place(a === 1 ? 1.2 : 0, a === 1 ? 1 : 4.2);
    labels.push({ x, y, z, text: axis.label, priority: 2 });
  });

  for (let a = 0; a < 3; a++) {
    for (const u of [-1, 1]) {
      for (const v of [-1, 1]) {
        const [b, c] = [0, 1, 2].filter((o) => o !== a) as [number, number];
        // Leave out the three edges that would cross in front of the data.
        if (u === octant[b] && v === octant[c]) continue;
        const p = [0, 0, 0], q = [0, 0, 0];
        p[a] = -1;
        q[a] = 1;
        p[b] = q[b] = u;
        p[c] = q[c] = v;
        edges.push(...p, ...q);
      }
    }
  }
  return { grid: new Float32Array(grid), edges: new Float32Array(edges), labels };
}
