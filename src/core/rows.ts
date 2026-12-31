import { V3DError } from "./errors.ts";
import type { PointRow } from "./store.ts";

export interface PointColumns {
  x: ArrayLike<number>;
  y: ArrayLike<number>;
  z: ArrayLike<number>;
  series?: ArrayLike<number | string>;
  size?: ArrayLike<number>;
  value?: ArrayLike<number>;
  id?: ArrayLike<string | number>;
}

export type PointInput = PointRow | readonly PointRow[] | PointColumns;

const isRow = (value: unknown): value is PointRow =>
  typeof value === "object" && value !== null && Number.isFinite((value as PointRow).x) &&
  Number.isFinite((value as PointRow).y) && Number.isFinite((value as PointRow).z);

/**
 * Hand every valid row to `use` and return how many were skipped (missing or
 * non-finite x, y or z). Columns of different lengths are a typed error.
 */
export function eachRow(input: unknown, use: (row: PointRow) => void): number {
  let skipped = 0;
  const one = (row: unknown): void => {
    if (isRow(row)) use(row);
    else skipped++;
  };
  if (Array.isArray(input)) input.forEach(one);
  else if (typeof input === "object" && input !== null && typeof (input as PointColumns).x === "object") {
    const c = input as PointColumns;
    const n = c.x.length;
    for (const key of ["y", "z", "series", "size", "value", "id"] as const) {
      const column = c[key];
      if ((column === undefined && (key === "y" || key === "z")) || (column !== undefined && column.length !== n))
        throw new V3DError("length-mismatch", `column "${key}" must have ${n} values, as "x" has`);
    }
    for (let i = 0; i < n; i++) {
      const row: PointRow = { x: c.x[i]!, y: c.y[i]!, z: c.z[i]! };
      if (c.series) row.series = c.series[i]!;
      if (c.size) row.size = c.size[i]!;
      if (c.id) row.id = c.id[i]!;
      if (c.value) row.value = c.value[i]!;
      one(row);
    }
  } else one(input);
  return skipped;
}
