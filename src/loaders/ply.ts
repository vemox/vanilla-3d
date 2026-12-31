import { V3DError } from "../core/errors.ts";
import type { MeshData } from "../geometry/meshData.ts";

export function parsePLY(text: string): MeshData {
  const lines = text.split(/\r?\n/);
  const end = lines.indexOf("end_header");
  if (lines[0]?.trim() !== "ply" || end < 0 || !lines.slice(0, end).some((l) => l.startsWith("format ascii")))
    throw new V3DError("invalid-input", "PLY: only ASCII PLY files are read");
  const elements: { name: string; count: number; properties: string[] }[] = [];
  for (const line of lines.slice(1, end)) {
    const parts = line.trim().split(/\s+/);
    if (parts[0] === "element") elements.push({ name: parts[1]!, count: Number(parts[2]), properties: [] });
    if (parts[0] === "property") elements.at(-1)?.properties.push(parts.at(-1)!);
  }
  const positions: number[] = [];
  const indices: number[] = [];
  let at = end + 1;
  for (const element of elements)
    for (let n = 0; n < element.count; n++, at++) {
      const values = (lines[at] ?? "").trim().split(/\s+/).map(Number);
      if (!values.length || !values.every(Number.isFinite)) throw new V3DError("invalid-input", `PLY: bad ${element.name} line ${at + 1}`);
      if (element.name === "vertex") positions.push(...["x", "y", "z"].map((axis) => values[element.properties.indexOf(axis)]!));
      if (element.name === "face") for (let i = 2; i < values[0]!; i++) indices.push(values[1]!, values[i]!, values[i + 1]!);
    }
  if (!positions.every(Number.isFinite) || indices.some((i) => i < 0 || i >= positions.length / 3))
    throw new V3DError("invalid-input", "PLY: missing coordinates or a face index out of range");
  return { positions, indices };
}
