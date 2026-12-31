import { V3DError } from "../core/errors.ts";
import { toGrid, toRow, type Grid, type GridData } from "../geometry/grid.ts";
import type { Shell } from "./shell.ts";

export type { GridData };

export interface GridRow {
  /** Must be larger than the last z. */
  z: number;
  values: ArrayLike<number>;
}

export interface GridRegion {
  column: number;
  row: number;
  /** Rows of values that replace the block starting at `column`, `row`. */
  values: readonly ArrayLike<number>[];
}

export type GridEdit = { kind: "row"; row: GridRow } | { kind: "region"; region: GridRegion };

export interface GridMethods {
  setData(data: GridData): void;
  /** Add rows at the far end. */
  appendData(rows: GridRow | readonly GridRow[]): void;
  /** Replace a block of values. */
  patchData(region: GridRegion): void;
  clear(): void;
}

export function trimRows(grid: Grid, maxRows: number | undefined): void {
  const extra = maxRows === undefined ? 0 : grid.z.length - Math.max(2, maxRows);
  if (extra <= 0) return;
  grid.z.splice(0, extra);
  grid.rows.splice(0, extra);
}

export function gridApply(grid: () => Grid, maxRows: () => number | undefined, skip: (rows: number) => void): (entry: GridEdit) => void {
  return (entry) => {
    const current = grid();
    if (entry.kind === "row") {
      const { z, values } = entry.row;
      if (!Number.isFinite(z) || (current.z.length && z <= current.z.at(-1)!) || values.length !== current.x.length) return skip(1);
      current.z.push(z);
      current.rows.push(toRow(values, current.x.length));
      trimRows(current, maxRows());
    } else {
      const { column, row, values } = entry.region;
      values.forEach((line, j) => {
        const target = current.rows[row + j];
        for (let i = 0; i < line.length; i++) {
          if (!target || column + i < 0 || column + i >= target.length) skip(1);
          else target[column + i] = Number.isFinite(line[i]!) ? line[i]! : NaN;
        }
      });
    }
  };
}

export function gridMethods<P>(base: Shell<GridEdit, GridData, P>): GridMethods {
  const setData = (data: GridData): void => {
    if (base.view.destroyed) return;
    toGrid(data);
    base.replace([data]);
  };
  return {
    setData,
    appendData(input) {
      if (base.view.destroyed) return;
      const rows = (Array.isArray(input) ? input : [input]) as GridRow[];
      base.push(rows.map((row): GridEdit => ({ kind: "row", row })));
    },
    patchData(region) {
      if (base.view.destroyed) return;
      if (!Number.isInteger(region.column) || !Number.isInteger(region.row)) throw new V3DError("invalid-input", "column and row must be integers");
      base.push([{ kind: "region", region }]);
    },
    clear: () => setData({ x: [], z: [], values: [] }),
  };
}
