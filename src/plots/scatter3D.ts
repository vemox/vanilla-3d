import {
  pointPlot, type BatchOp, type Diagnostics, type Patch, type PickedPoint, type PointPlotEvents, type PointPlotHandle, type PointPlotOptions,
} from "../features/pointPlot.ts";
import type { PointInput } from "../core/rows.ts";
import type { PointRow, RowId } from "../core/store.ts";

export type { BatchOp, Diagnostics, Patch, PickedPoint, PointInput, PointRow, RowId };
export type { CameraState } from "../core/camera.ts";
export type Scatter3DOptions = PointPlotOptions;
export type Scatter3DEvents = PointPlotEvents;
export type Scatter3DHandle = PointPlotHandle;

export function scatter3D(container: HTMLElement, options: Scatter3DOptions = {}): Scatter3DHandle {
  return pointPlot(container, options, { ariaLabel: "3D scatter plot" });
}
