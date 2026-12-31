import type { Vec } from "./draw.ts";

export interface HeightData {
  values: readonly (readonly number[])[];
  x?: readonly number[];
  z?: readonly number[];
}

export interface HeightRow {
  id?: string | number;
  z: number;
  values: number[];
  x?: number[];
}

export function heightRows(data: HeightData): HeightRow[] {
  return data.values.map((values, j) => ({ z: data.z?.[j] ?? j, values: [...values], ...(data.x ? { x: [...data.x] } : {}) }));
}

export const heightId = (row: HeightRow): string | number => row.id ?? row.z;

export const isHeightRow = (row: HeightRow): boolean => Number.isFinite(row.z) && Array.isArray(row.values);

export function heightGrid(rows: readonly HeightRow[]): Vec[][] {
  const width = Math.max(0, ...rows.map((r) => r.values.length));
  return [...rows].sort((a, b) => a.z - b.z).map((row) =>
    Array.from({ length: width }, (_, i): Vec => [row.x?.[i] ?? i, row.values[i] ?? NaN, row.z]));
}
