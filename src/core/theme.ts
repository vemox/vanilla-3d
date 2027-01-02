/**
 * The one table of CSS variables. The parser and docs/css-variables.md come from it.
 * This is the only module that may hold colour literals.
 */
export type ThemeName = "light" | "dark" | "high-contrast";
export type VarType = "color" | "number" | "length" | "time" | "font" | "text";

export interface VarSpec {
  type: VarType;
  /** Per theme where it differs: [dark, light, high-contrast]. */
  value: string | number | readonly [string, string, string];
  min?: number;
  max?: number;
  /** Matching vanilla-charts variable, without the `--charts-` prefix. */
  charts?: string;
  help: string;
}

const color = (dark: string, light: string, high: string, help: string, charts?: string): VarSpec => ({
  type: "color", value: [dark, light, high], help, ...(charts ? { charts } : {}),
});
const num = (type: "number" | "length" | "time", value: number, min: number, max: number, help: string, charts?: string): VarSpec => ({
  type, value, min, max, help, ...(charts ? { charts } : {}),
});
const series = (n: number, dark: string, light: string, high: string): VarSpec =>
  color(dark, light, high, `Colour of series ${n}`, n <= 8 ? `series-${n}` : undefined);

type Series = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
export type ColorName =
  | "background" | "foreground" | "muted-color" | `series-${Series}` | "axis-color" | "grid-color"
  | "hover-color" | "selection-color" | "tooltip-background" | "tooltip-color" | "tooltip-border-color" | "border-color" | "colormap-low" | "colormap-mid" | "colormap-high" | "wireframe-color" | "light-color";
export type NumberName =
  | "font-size" | "font-weight" | "axis-width" | "grid-width" | "point-size" | "cloud-point-size" | "cloud-fog" | "cloud-depth-shade" | "bar-ratio" | "ambient" | "gloss" | "floor-glow" | "light-azimuth" | "light-elevation" | "shininess" | "rim-light" | "colorbar-width" | "colorbar-height" | "update-duration" | "line-width" | "bubble-max-size" | "bubble-outline-width" | "selection-ring-width" | "dim-opacity"
  | "tooltip-radius" | "tooltip-padding" | "tooltip-max-width" | "tooltip-z-index" | "border-radius" | "plot-height"
  | "camera-azimuth" | "camera-elevation" | "camera-fov";
export type TextName = "font-family" | "cloud-color" | "tooltip-shadow";
export type VarName = ColorName | NumberName | TextName;

export const VARS: Record<VarName, VarSpec> = {
  background: color("#101114", "#ffffff", "#000000", "Card and canvas fill", "background"),
  foreground: color("#e9f2f2", "#17202a", "#ffffff", "Text", "foreground"),
  "muted-color": color("#8d9aa3", "#5b6773", "#e0e0e0", "Tick and axis labels", "muted-color"),
  "font-family": { type: "font", value: "system-ui, sans-serif", charts: "font-family", help: "Font of all text" },
  "font-size": num("length", 12, 8, 32, "Base text size"),
  "font-weight": num("number", 400, 100, 900, "Base text weight"),
  "series-1": series(1, "#38d6bd", "#007f73", "#00ffd5"),
  "series-2": series(2, "#8f9bff", "#4453c9", "#9db0ff"),
  "series-3": series(3, "#ffb454", "#a85d00", "#ffc24d"),
  "series-4": series(4, "#ff7a7a", "#bd2f3d", "#ff8a8a"),
  "series-5": series(5, "#6cc5ff", "#096cae", "#7fd4ff"),
  "series-6": series(6, "#d58cf0", "#8a35a8", "#eaa0ff"),
  "series-7": series(7, "#b5d860", "#557500", "#d4ff5c"),
  "series-8": series(8, "#f28fc0", "#ae2c70", "#ff9fd0"),
  "series-9": series(9, "#f2dc6b", "#7c6800", "#fff066"),
  "series-10": series(10, "#7fd99a", "#217a3f", "#8dffad"),
  "series-11": series(11, "#c2a78a", "#7a5635", "#e8caa6"),
  "series-12": series(12, "#b7c3cc", "#566572", "#ffffff"),
  "axis-color": color("#ffffff2e", "#00000080", "#ffffff", "Edges of the axes box", "axis-color"),
  "axis-width": num("length", 1, 0, 8, "Width of the axes box lines", "axis-width"),
  "grid-color": color("#ffffff09", "#00000030", "#ffffff80", "Grid lines", "grid-color"),
  "grid-width": num("length", 1, 0, 8, "Width of grid lines", "grid-width"),
  "point-size": num("length", 6, 1, 64, "Point diameter"),
  "cloud-point-size": num("length", 2, 1, 16, "Point diameter when the points come from `setArrays`"),
  "cloud-color": { type: "text", value: "height", help: "Colour of points from `setArrays` without series: `height` follows the colormap along y, `series` uses series 1" },
  "cloud-fog": num("number", 0.35, 0, 1, "How far distant points of `setArrays` fade into the background"),
  "cloud-depth-shade": num("number", 0.6, 0, 1, "Shading at depth edges of points from `setArrays`; 0 is none"),
  "line-width": num("length", 2, 0, 32, "Width of data lines", "line-width"),
  "bubble-max-size": num("length", 36, 2, 200, "Diameter of the largest bubble"),
  "bubble-outline-width": num("length", 1, 0, 8, "Gap in the background colour around a bubble"),
  "bar-ratio": num("number", 0.7, 0.05, 1, "Share of its slot that a bar fills", "bar-ratio"),
  ambient: num("number", 0.55, 0, 1, "Light on faces turned away from the light; 1 is flat colour"),
  gloss: num("number", 0.5, 0, 1, "Strength of highlights on lit shapes; 0 is matte"),
  "floor-glow": num("number", 0.6, 0, 1, "Soft shadow or coloured light that the data casts on the floor; 0 is none"),
  "light-color": color("#ffffff", "#ffffff", "#ffffff", "Colour of the light on shaded shapes"),
  "light-azimuth": num("number", 0, -180, 180, "Degrees by which the light is turned sideways from its usual place"),
  "light-elevation": num("number", 0, -90, 90, "Degrees by which the light is raised or lowered from its usual place"),
  shininess: num("number", 1, 0.1, 8, "Sharpness of highlights; above 1 is tighter, below 1 is broader"),
  "rim-light": num("number", 1, 0, 4, "Strength of the light along the edges of shaded shapes"),
  "colorbar-width": num("length", 12, 2, 64, "Width of the colour bar"),
  "colorbar-height": num("length", 96, 16, 1000, "Height of the colour bar"),
  "tooltip-shadow": { type: "text", value: "none", help: "Box shadow of the tooltip" },
  "update-duration": num("time", 300, 0, 5000, "Length of data transitions, such as `300ms`", "update-duration"),
  "colormap-low": color("#440154", "#440154", "#440154", "Colour of the lowest value (the default stops are viridis-like and colour-blind safe)", "heat-low"),
  "colormap-mid": color("#21918c", "#21918c", "#21918c", "Colour of the middle value", "heat-mid"),
  "colormap-high": color("#fde725", "#fde725", "#fde725", "Colour of the highest value", "heat-high"),
  "wireframe-color": color("#38d6bd", "#007f73", "#00ffd5", "Grid lines of wireframes and of surfaces with a wireframe"),
  "hover-color": color("#ffffff", "#101114", "#ffffff", "Ring around the hovered point"),
  "selection-color": color("#ffe27a", "#9a6b00", "#ffff00", "Ring around selected points"),
  "selection-ring-width": num("length", 2, 1, 8, "Width of hover and selection rings"),
  "dim-opacity": num("number", 0.25, 0, 1, "Opacity of unselected points while some are selected", "dim-opacity"),
  "tooltip-background": color("#1b1e23", "#ffffff", "#000000", "Tooltip fill"),
  "tooltip-color": color("#e9f2f2", "#17202a", "#ffffff", "Tooltip text"),
  "tooltip-border-color": color("#ffffff2e", "#00000026", "#ffffff", "Tooltip border"),
  "tooltip-radius": num("length", 6, 0, 32, "Tooltip corner radius"),
  "tooltip-padding": num("length", 8, 0, 48, "Tooltip padding"),
  "tooltip-max-width": num("length", 240, 80, 800, "Tooltip width limit"),
  "tooltip-z-index": num("number", 10, 0, 2147483647, "Tooltip stacking order"),
  "border-color": color("#ffffff1f", "#0000001f", "#ffffff", "Card border", "border-color"),
  "border-radius": num("length", 8, 0, 48, "Card corner radius"),
  "plot-height": num("length", 360, 80, 4000, "Height of a plot whose container has none"),
  "camera-azimuth": num("number", 35, -360, 360, "Start azimuth in degrees"),
  "camera-elevation": num("number", 22, -89, 89, "Start elevation in degrees"),
  "camera-fov": num("number", 35, 10, 90, "Vertical field of view in degrees"),
};

export type Rgba = [number, number, number, number];
export type Style = Record<ColorName, Rgba> & Record<NumberName, number> & Record<TextName, string>;

const THEME_INDEX: Record<ThemeName, number> = { dark: 0, light: 1, "high-contrast": 2 };

/** Turns a CSS colour into sRGB 0..1, or null when the browser rejects it. */
export type ColorParser = (value: string) => Rgba | null;

/**
 * Order: option in code, `--v3d-*`, `--charts-*`, theme. An invalid value is
 * skipped and the next source counts.
 */
export function resolveStyle(
  read: (property: string) => string,
  theme: ThemeName,
  parseColor: ColorParser,
  options: Partial<Record<VarName, string | number>> = {},
): Style {
  const out: Record<string, unknown> = {};
  for (const [name, spec] of Object.entries(VARS) as [VarName, VarSpec][]) {
    const fallback = Array.isArray(spec.value) ? (spec.value as string[])[THEME_INDEX[theme]]! : (spec.value as string | number);
    const sources = [options[name], read(`--v3d-${name}`), spec.charts ? read(`--charts-${spec.charts}`) : "", fallback];
    for (const source of sources) {
      const text = String(source ?? "").trim();
      if (!text) continue;
      const value = parseValue(spec, text, parseColor);
      if (value !== null) {
        out[name] = value;
        break;
      }
    }
  }
  return out as Style;
}

export function parseValue(spec: VarSpec, text: string, parseColor: ColorParser): Rgba | number | string | null {
  if (spec.type === "color") return parseColor(text);
  if (spec.type === "font") return /[;{}<]/.test(text) ? null : text;
  if (spec.type === "text") return text;
  if (spec.type === "time") {
    const time = /^(\d*\.?\d+)(ms|s)?$/.exec(text);
    return time ? Math.min(spec.max!, Number(time[1]) * (time[2] === "s" ? 1000 : 1)) : null;
  }
  const match = (spec.type === "length" ? /^(-?\d*\.?\d+)(px)?$/ : /^(-?\d*\.?\d+)$/).exec(text);
  return match ? Math.min(spec.max!, Math.max(spec.min!, Number(match[1]))) : null;
}

export const css = (c: Rgba): string =>
  `rgb(${Math.round(c[0] * 255)} ${Math.round(c[1] * 255)} ${Math.round(c[2] * 255)} / ${c[3]})`;

export const linear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
