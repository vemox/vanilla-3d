import { V3DError } from "../core/errors.ts";
import type { MeshData } from "../geometry/meshData.ts";

export function parseSTL(input: ArrayBuffer | string): MeshData {
  const positions: number[] = [];
  const indices: number[] = [];
  const known = new Map<string, number>();
  const add = (x: number, y: number, z: number): void => {
    if (![x, y, z].every(Number.isFinite)) throw new V3DError("invalid-input", "STL: bad vertex");
    const key = `${x},${y},${z}`;
    let index = known.get(key);
    if (index === undefined) {
      known.set(key, (index = positions.length / 3));
      positions.push(x, y, z);
    }
    indices.push(index);
  };
  const view = typeof input === "string" || input.byteLength < 84 ? null : new DataView(input);
  if (view && view.byteLength === 84 + view.getUint32(80, true) * 50) {
    for (let face = 0; face < view.getUint32(80, true); face++)
      for (let corner = 0; corner < 3; corner++) {
        const at = 84 + face * 50 + 12 + corner * 12;
        add(view.getFloat32(at, true), view.getFloat32(at + 4, true), view.getFloat32(at + 8, true));
      }
  } else {
    const text = typeof input === "string" ? input : new TextDecoder().decode(input);
    for (const match of text.matchAll(/^\s*vertex\s+(\S+)\s+(\S+)\s+(\S+)/gm)) add(Number(match[1]), Number(match[2]), Number(match[3]));
    if (indices.length % 3) throw new V3DError("invalid-input", "STL: a facet does not have three vertices");
  }
  if (!indices.length) throw new V3DError("invalid-input", "STL: no triangles");
  return { positions, indices };
}
