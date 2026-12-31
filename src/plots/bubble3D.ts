import {
  pointPlot, type BatchOp, type Diagnostics, type Patch, type PickedPoint, type PointPlotEvents, type PointPlotHandle, type PointPlotOptions,
} from "../features/pointPlot.ts";
import type { PointInput } from "../core/rows.ts";
import type { PointRow, RowId } from "../core/store.ts";

export type { BatchOp, Diagnostics, Patch, PickedPoint, PointInput, PointRow, RowId };
export type { CameraState } from "../core/camera.ts";
export type Bubble3DOptions = PointPlotOptions;
export type Bubble3DEvents = PointPlotEvents;
export type Bubble3DHandle = PointPlotHandle;

/**
 * Scatter plot whose bubble area is proportional to `value`. The largest value in
 * the data gets `--v3d-bubble-max-size`. Rows without a value of 0 or more are skipped.
 */
export function bubble3D(container: HTMLElement, options: Bubble3DOptions = {}): Bubble3DHandle {
  let top = 0;
  return pointPlot(container, options, {
    ariaLabel: "3D bubble plot",
    value: "value",
    accepts: (row) => Number.isFinite(row.value) && row.value! >= 0,
    resize(store, style) {
      let max = 0;
      for (let s = 0; s < store.used; s++) if (store.isAlive(s)) max = Math.max(max, store.weights[s]!);
      // Grow at once, shrink only when the data falls well below, so bubbles do not pulse.
      if (max > top || max < top * 0.6) top = max;
      const scale = style["bubble-max-size"] / style["point-size"];
      for (let s = 0; s < store.used; s++)
        if (store.isAlive(s)) store.setSize(s, top > 0 ? Math.sqrt(store.weights[s]! / top) * scale : 0);
    },
    rim: (style) => style["bubble-outline-width"],
  });
}
