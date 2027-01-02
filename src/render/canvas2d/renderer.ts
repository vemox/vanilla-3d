import { project, type Vec3 } from "../../core/math.ts";
import { ALIVE, SELECTED } from "../../core/store.ts";
import { css } from "../../core/theme.ts";
import type { Renderer } from "../scene.ts";

/** Above this many points the fallback refuses, since it could not stay responsive. */
export const CANVAS_LIMIT = 20_000;

/** Fallback for small scenes when WebGL2 is missing. */
export function canvasRenderer(canvas: HTMLCanvasElement): Renderer | null {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return null;
  const a: Vec3 = [0, 0, 0];
  const b: Vec3 = [0, 0, 0];
  return {
    kind: "canvas2d",
    render(scene) {
      const { width: w, height: h, matrix, points, center, scale } = scene;
      ctx.globalAlpha = 1;
      ctx.fillStyle = css(scene.background);
      ctx.fillRect(0, 0, w, h);
      for (const set of scene.lines) {
        if (set.width <= 0) continue;
        ctx.strokeStyle = css(set.color);
        ctx.lineWidth = set.width;
        ctx.lineCap = set.solid ? "round" : "butt";
        ctx.beginPath();
        const d = set.data;
        for (let i = 0; i < d.length; i += 6) {
          if (!project(a, matrix, d[i]!, d[i + 1]!, d[i + 2]!, w, h) || !project(b, matrix, d[i + 3]!, d[i + 4]!, d[i + 5]!, w, h)) continue;
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(b[0], b[1]);
        }
        ctx.stroke();
      }
      for (const layer of scene.layers ?? []) layer.canvas(ctx, scene);
      if (scene.cloud) {
        const { data, size, ramp } = scene.cloud;
        const { x, y, z, series } = data.arrays;
        const low = data.bounds?.[1] ?? 0, span = (data.bounds?.[4] ?? 1) - low || 1;
        const step = Math.max(1, Math.floor(data.count / CANVAS_LIMIT));
        for (let i = 0; i < data.count; i += step) {
          if (!project(a, matrix, (x[i]! - center[0]) * scale[0], (y[i]! - center[1]) * scale[1], (z[i]! - center[2]) * scale[2], w, h)) continue;
          const t = (y[i]! - low) / span;
          ctx.fillStyle = css(ramp ? ramp[t < 0.33 ? 0 : t < 0.66 ? 1 : 2]! : scene.palette[(series?.[i] ?? 0) % 12]!);
          ctx.fillRect(a[0] - size / 2, a[1] - size / 2, size, size);
        }
      }
      if (!points) return;
      if (points.alive > CANVAS_LIMIT) {
        ctx.fillStyle = css(scene.palette[0]!);
        ctx.fillText(`WebGL2 is needed to draw more than ${CANVAS_LIMIT} points`, 12, 20);
        return;
      }
      const order: [number, number, number, number][] = [];
      for (let s = 0; s < points.used; s++) {
        if (!(points.meta[s * 2 + 1]! & ALIVE)) continue;
        const x = (points.positions[s * 3]! - center[0]) * scale[0];
        const y = (points.positions[s * 3 + 1]! - center[1]) * scale[1];
        const z = (points.positions[s * 3 + 2]! - center[2]) * scale[2];
        if (project(a, matrix, x, y, z, w, h)) order.push([a[2], a[0], a[1], s]);
      }
      order.sort((p, q) => q[0] - p[0]);
      for (const [, x, y, s] of order) {
        ctx.globalAlpha = points.meta[s * 2 + 1]! & SELECTED ? 1 : scene.dim;
        ctx.fillStyle = css(scene.palette[points.meta[s * 2]! % scene.palette.length]!);
        ctx.beginPath();
        const radius = (scene.pointSize * points.sizes[s]!) / 2;
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        if (scene.rim > 0 && radius > scene.rim * 4) {
          ctx.strokeStyle = css(scene.background);
          ctx.lineWidth = scene.rim;
          ctx.beginPath();
          ctx.arc(x, y, radius - scene.rim / 2, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      ctx.lineWidth = scene.ringWidth;
      for (const ring of scene.rings) {
        const found = order.find((p) => p[3] === ring.slot);
        if (!found) continue;
        ctx.strokeStyle = css(ring.color);
        ctx.beginPath();
        ctx.arc(found[1], found[2], (scene.pointSize * points.sizes[ring.slot]!) / 2 + scene.ringWidth * 1.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    },
    destroy() {},
  };
}
