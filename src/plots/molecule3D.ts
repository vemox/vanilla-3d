import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { sphere, tube } from "../geometry/shapes.ts";
import { frameOf, add, times, sub, lerp } from "../geometry/vec.ts";

export interface Molecule3DRow {
  id?: string | number;
  element?: string;
  x?: number;
  y?: number;
  z?: number;
  a?: string | number;
  b?: string | number;
  order?: number;
}
export type Molecule3DOptions = FigureOptions<{ atoms: readonly Molecule3DRow[]; bonds: readonly Molecule3DRow[] }>;
export type Molecule3DHandle = FigureHandle<Molecule3DRow, { atoms: readonly Molecule3DRow[]; bonds: readonly Molecule3DRow[] }, Molecule3DOptions>;

export function molecule3D(container: HTMLElement, options: Molecule3DOptions = {}): Molecule3DHandle {
  return figure(container, options, {
    name: "3D molecule",
    rows: (data) => [...data.atoms, ...data.bonds],
    id: (row) => row.id ?? (row.a === undefined ? undefined : `${row.a}-${row.b}`),
    equal: true,
    build(rows, draw) {
      const atoms = new Map(rows.filter((r) => r.element !== undefined).map((r) => [String(r.id), r]));
      const elements = ["C", "O", "N", "H", "S", "P"];
      const color = (element: string) => (element === "H" ? draw.style.foreground : element === "C" ? draw.style["muted-color"] : draw.series(elements.indexOf(element) + 6));
      const radius: Record<string, number> = { H: 0.25, C: 0.4, N: 0.38, O: 0.36, S: 0.5, P: 0.5 };
      const position = (r: (typeof rows)[number]): [number, number, number] => [r.x!, r.y!, r.z!];
      for (const atom of atoms.values()) sphere(draw, position(atom), radius[atom.element!] ?? 0.45, color(atom.element!), draw.item(atom.key, atom), 12);
      for (const bond of rows) {
        const a = atoms.get(String(bond.a)), b = atoms.get(String(bond.b));
        if (!a || !b) continue;
        const from = position(a), to = position(b), item = draw.item(bond.key, { bond: `${a.element}-${b.element}`, order: bond.order ?? 1 });
        const [side] = frameOf(sub(to, from)), count = bond.order ?? 1;
        for (let k = 0; k < count; k++) {
          const shift = times(side, (k - (count - 1) / 2) * 0.2);
          const mid = add(lerp(from, to, 0.5), shift);
          tube(draw, [add(from, shift), mid], 0.07, color(a.element!), item, 8);
          tube(draw, [mid, add(to, shift)], 0.07, color(b.element!), item, 8);
        }
      }
    },
  });
}
