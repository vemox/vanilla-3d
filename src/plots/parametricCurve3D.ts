import {
  pointPlot, type Diagnostics, type PickedPoint, type PointPlotEvents, type PointPlotHandle, type PointPlotOptions,
} from "../features/pointPlot.ts";
import type { CameraState } from "../core/camera.ts";
import { V3DError } from "../core/errors.ts";
import type { PointRow } from "../core/store.ts";
import type { LineSet } from "../render/scene.ts";

export type { CameraState, Diagnostics, PickedPoint };

export interface Curve {
  id: string;
  /** Position at parameter `t`. Non-finite results leave a gap. */
  fn: (t: number) => readonly [number, number, number];
  from: number;
  to: number;
  /** Points from `from` to `to`, at least 2. Default 200. */
  samples?: number;
  series?: number | string;
}

export interface ParametricCurve3DOptions extends Omit<PointPlotOptions, "data"> {
  data?: Curve | readonly Curve[];
}

export type ParametricCurve3DEvents = PointPlotEvents;

export interface ParametricCurve3DHandle
  extends Pick<
    PointPlotHandle,
    | "pause" | "resume" | "flush" | "setOverflow" | "reportStream" | "on" | "setCamera" | "flyTo" | "resetCamera"
    | "restyle" | "resize" | "getDiagnostics" | "exportPNG" | "exportJSON" | "destroy"
  > {
  setData(curves: Curve | readonly Curve[]): void;
  /** Add curves, or replace those with the same ID. */
  upsertData(curves: Curve | readonly Curve[]): void;
  /** Continue a curve up to a larger `t`, with the same step. Returns silently for a smaller one. */
  appendData(more: { id: string; to: number }): void;
  removeData(ids: readonly string[]): void;
  clear(): void;
  update(patch: Partial<Omit<ParametricCurve3DOptions, "data" | "context" | "renderer" | "live">>): void;
  /** Selects every sample of a curve. */
  select(id: string | null): void;
}

interface State {
  curve: Curve;
  step: number;
  /** Samples made so far. Sample `i` is at `from + i * step`. */
  count: number;
}

const MAX_SAMPLES = 1_000_000;

export function parametricCurve3D(container: HTMLElement, options: ParametricCurve3DOptions = {}): ParametricCurve3DHandle {
  const curves = new Map<string, State>();
  const { data, ...rest } = options;

  /** Sample IDs are `curve#index`, which is also how the line finds its neighbours. */
  const parts = (id: string): [string, number] => {
    const at = id.lastIndexOf("#");
    return [id.slice(0, at), Number(id.slice(at + 1))];
  };

  const sample = (state: State, from: number, to: number): PointRow[] => {
    const { curve, step } = state;
    const rows: PointRow[] = [];
    for (let i = from; i < to; i++) {
      const t = curve.from + i * step;
      const [x, y, z] = curve.fn(t);
      // Size 0 hides the sample; it can still be hovered and selected.
      const row: PointRow = { id: `${curve.id}#${i}`, x, y, z, size: 0, value: t };
      if (curve.series !== undefined) row.series = curve.series;
      rows.push(row);
    }
    return rows;
  };

  const create = (curve: Curve): State => {
    const samples = curve.samples ?? 200;
    if (!Number.isInteger(samples) || samples < 2 || samples > MAX_SAMPLES || !(curve.to > curve.from) || !curve.id)
      throw new V3DError("invalid-input", `curve "${curve.id}" needs an id, from < to and 2 to ${MAX_SAMPLES} samples`);
    return { curve, step: (curve.to - curve.from) / (samples - 1), count: samples };
  };

  const inner = pointPlot(container, rest, {
    ariaLabel: "3D parametric curve",
    value: "t",
    lines(store, place, style, dpr) {
      const last = new Map<string, [index: number, slot: number]>();
      const segments: number[][] = [];
      for (const slot of store.inOrder()) {
        const [curve, index] = parts(String(store.ids[slot]));
        const before = last.get(curve);
        // Only neighbours are joined, so a skipped sample leaves a gap.
        if (before && before[0] === index - 1) {
          const data = (segments[store.meta[slot * 2]!] ??= []);
          place(before[1], data);
          place(slot, data);
        }
        last.set(curve, [index, slot]);
      }
      const out: LineSet[] = [];
      segments.forEach((data, series) => {
        out.push({ data: new Float32Array(data), color: style[`series-${series + 1}` as "series-1"], width: style["line-width"] * dpr, solid: true });
      });
      return out;
    },
  });

  const list = (input: Curve | readonly Curve[]): readonly Curve[] => (Array.isArray(input) ? input : [input as Curve]);
  const ids = (state: State): string[] => Array.from({ length: state.count }, (_, i) => `${state.curve.id}#${i}`);

  /** Validate all curves before any is applied. */
  const checked = (input: Curve | readonly Curve[]): State[] => {
    const states = list(input).map(create);
    if (new Set(states.map((s) => s.curve.id)).size !== states.length) throw new V3DError("invalid-input", "duplicate curve id");
    return states;
  };

  const handle: ParametricCurve3DHandle = {
    setData(input) {
      const states = checked(input);
      const rows = states.flatMap((s) => sample(s, 0, s.count));
      curves.clear();
      for (const s of states) curves.set(s.curve.id, s);
      inner.setData(rows);
    },
    upsertData(input) {
      for (const state of checked(input)) {
        const old = curves.get(state.curve.id);
        if (old) inner.removeData(ids(old));
        curves.set(state.curve.id, state);
        inner.appendData(sample(state, 0, state.count));
      }
    },
    appendData(more) {
      const state = curves.get(more.id);
      if (!state) throw new V3DError("invalid-input", `no curve "${more.id}"`);
      const count = Math.floor((more.to - state.curve.from) / state.step + 1e-9) + 1;
      if (!(count > state.count)) return;
      if (count - state.count > MAX_SAMPLES) throw new V3DError("invalid-input", "too many samples in one call");
      const rows = sample(state, state.count, count);
      state.count = count;
      inner.appendData(rows);
    },
    removeData(remove) {
      for (const id of remove) {
        const state = curves.get(id);
        if (!state) continue;
        curves.delete(id);
        inner.removeData(ids(state));
      }
    },
    clear() {
      curves.clear();
      inner.clear();
    },
    select(id) {
      const state = id === null ? undefined : curves.get(id);
      inner.select(state ? ids(state) : null);
    },
    update: (patch) => inner.update(patch),
    pause: inner.pause,
    resume: inner.resume,
    flush: inner.flush,
    setOverflow: inner.setOverflow,
    reportStream: inner.reportStream,
    on: inner.on,
    setCamera: inner.setCamera,
    flyTo: inner.flyTo,
    resetCamera: inner.resetCamera,
    restyle: inner.restyle,
    resize: inner.resize,
    getDiagnostics: inner.getDiagnostics,
    exportPNG: inner.exportPNG,
    exportJSON: inner.exportJSON,
    destroy() {
      curves.clear();
      inner.destroy();
    },
  };
  if (data !== undefined) {
    handle.setData(data);
    handle.flush();
  }
  return handle;
}
