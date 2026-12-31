import { V3DError } from "../core/errors.ts";
import type { MeshData } from "../geometry/meshData.ts";

export function parseOBJ(text: string): MeshData {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const line of text.split("\n")) {
    const [kind, ...parts] = line.trim().split(/\s+/);
    if (kind === "v") {
      const point = parts.slice(0, 3).map(Number);
      if (point.length !== 3 || !point.every(Number.isFinite)) throw new V3DError("invalid-input", `OBJ: bad vertex "${line.trim()}"`);
      positions.push(...point);
    } else if (kind === "f") {
      const face = parts.map((part) => {
        const n = Number(part.split("/")[0]);
        const index = n < 0 ? positions.length / 3 + n : n - 1;
        if (!Number.isInteger(index) || index < 0 || index >= positions.length / 3) throw new V3DError("invalid-input", `OBJ: bad face "${line.trim()}"`);
        return index;
      });
      for (let i = 1; i + 1 < face.length; i++) indices.push(face[0]!, face[i]!, face[i + 1]!);
    }
  }
  return { positions, indices };
}
