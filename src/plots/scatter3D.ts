import {
  pointPlot, type ArrayPlotHandle, type BatchOp, type Diagnostics, type Patch, type PickedPoint, type PointArrays, type PointPlotEvents,
  type PointPlotOptions,
} from "../features/pointPlot.ts";
import type { PointInput } from "../core/rows.ts";
import type { PointRow, RowId } from "../core/store.ts";

export type { BatchOp, Diagnostics, Patch, PickedPoint, PointArrays, PointInput, PointRow, RowId };
export type { CameraState } from "../core/camera.ts";
export type Scatter3DOptions = PointPlotOptions;
export type Scatter3DEvents = PointPlotEvents;
export type Scatter3DHandle = ArrayPlotHandle;

export function scatter3D(container: HTMLElement, options: Scatter3DOptions = {}): Scatter3DHandle {
  return pointPlot(container, options, { ariaLabel: "3D scatter plot", arrays: true });
}
