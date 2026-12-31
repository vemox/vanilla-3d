import type { Vec } from "./draw.ts";

export function fibonacciSphere(count: number, radius = 1): Vec[] {
  return Array.from({ length: count }, (_, i) => {
    const y = 1 - ((i + 0.5) / count) * 2;
    const r = Math.sqrt(1 - y * y), a = i * Math.PI * (3 - Math.sqrt(5));
    return [Math.cos(a) * r * radius, y * radius, Math.sin(a) * r * radius];
  });
}
