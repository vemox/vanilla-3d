import type { ColorParser, Rgba } from "./theme.ts";

/** Parser that accepts whatever colour syntax the browser accepts, converted to sRGB once. */
export function colorParser(): ColorParser {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const cache = new Map<string, Rgba | null>();
  return (value) => {
    let out = cache.get(value);
    if (out !== undefined) return out;
    out = null;
    if (ctx && CSS.supports("color", value)) {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = value;
      ctx.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0, a = 0] = ctx.getImageData(0, 0, 1, 1).data;
      out = [r / 255, g / 255, b / 255, a / 255];
    }
    cache.set(value, out);
    return out;
  };
}
