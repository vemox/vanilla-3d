import type { Vec } from "./draw.ts";

const RAD = Math.PI / 180;

export function onSphere(lon: number, lat: number, radius = 1): Vec {
  return [Math.cos(lat * RAD) * Math.sin(lon * RAD) * radius, Math.sin(lat * RAD) * radius, Math.cos(lat * RAD) * Math.cos(lon * RAD) * radius];
}

export function flat(lon: number, lat: number, height = 0): Vec {
  return [lon, height, -lat];
}

export function graticule(step = 30, radius = 1): Vec[][] {
  const lines: Vec[][] = [];
  for (let lon = -180; lon < 180; lon += step) lines.push(Array.from({ length: 37 }, (_, i) => onSphere(lon, -90 + i * 5, radius)));
  for (let lat = -90 + step; lat < 90; lat += step) lines.push(Array.from({ length: 73 }, (_, i) => onSphere(-180 + i * 5, lat, radius)));
  return lines;
}
