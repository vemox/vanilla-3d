import { extent } from "./stats.ts";

export interface VolumeData {
  dims: [number, number, number];
  values: ArrayLike<number>;
  spacing?: [number, number, number];
}

export interface VolumeRow {
  id: string | number;
  dims: [number, number, number];
  values: number[];
  spacing?: [number, number, number];
}

export interface VolumeBlock {
  offset: [number, number, number];
  size: [number, number, number];
}

export function volumeRows(data: VolumeData): VolumeRow[] {
  return [{ id: "volume", dims: [...data.dims], values: Array.from(data.values), ...(data.spacing ? { spacing: data.spacing } : {}) }];
}

export const isVolume = (row: VolumeRow): boolean =>
  Array.isArray(row.dims) && row.dims.every((d) => Number.isInteger(d) && d > 1) && row.values?.length === row.dims[0] * row.dims[1] * row.dims[2];

export function patchVolume(row: VolumeRow, change: Partial<VolumeRow> & Partial<VolumeBlock>): VolumeRow {
  const { offset, size, values, ...rest } = change;
  if (!offset || !size || !values) return { ...row, ...rest, ...(values ? { values } : {}) };
  const next = [...row.values];
  for (let k = 0; k < size[2]; k++)
    for (let j = 0; j < size[1]; j++)
      for (let i = 0; i < size[0]; i++) {
        const x = offset[0] + i, y = offset[1] + j, z = offset[2] + k;
        if (x < row.dims[0] && y < row.dims[1] && z < row.dims[2]) next[x + row.dims[0] * (y + row.dims[1] * z)] = values[i + size[0] * (j + size[1] * k)]!;
      }
  return { ...row, ...rest, values: next };
}

export function reader(row: VolumeRow): { at: (i: number, j: number, k: number) => number; min: number; max: number } {
  const [nx, ny] = row.dims;
  const [min, max] = extent(row.values);
  return { at: (i, j, k) => row.values[i + nx * (j + ny * k)]!, min, max };
}
