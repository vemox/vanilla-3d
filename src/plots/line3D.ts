import {
  pointPlot, type BatchOp, type Diagnostics, type Patch, type PickedPoint, type PointPlotEvents, type PointPlotHandle, type PointPlotOptions,
} from "../features/pointPlot.ts";
import type { LineSet } from "../render/scene.ts";
import type { PointInput } from "../core/rows.ts";
import type { PointRow, RowId } from "../core/store.ts";

export type { BatchOp, Diagnostics, Patch, PickedPoint, PointInput, PointRow, RowId };
export type { CameraState } from "../core/camera.ts";
export type Line3DOptions = PointPlotOptions;
export type Line3DEvents = PointPlotEvents;
export type Line3DHandle = PointPlotHandle;

/**
 * One line per series, through its rows in arrival order. The vertices can be
 * hovered and selected.
 */
export function line3D(container: HTMLElement, options: Line3DOptions = {}): Line3DHandle {
  return pointPlot(container, options, {
    ariaLabel: "3D line plot",
    lines(store, place, style, dpr) {
      const segments: number[][] = [];
      const last: number[] = [];
      for (const slot of store.inOrder()) {
        const series = store.meta[slot * 2]!;
        const from = last[series];
        if (from !== undefined) {
          const data = (segments[series] ??= []);
          place(from, data);
          place(slot, data);
        }
        last[series] = slot;
      }
      const out: LineSet[] = [];
      segments.forEach((data, series) => {
        out.push({
          data: new Float32Array(data),
          color: style[`series-${series + 1}` as "series-1"],
          width: style["line-width"] * dpr,
          solid: true,
        });
      });
      return out;
    },
  });
}
