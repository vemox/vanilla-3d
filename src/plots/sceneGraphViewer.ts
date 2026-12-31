import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { box } from "../geometry/shapes.ts";
import { add } from "../geometry/vec.ts";
import { toTree } from "../geometry/tree.ts";

export interface SceneGraphViewerRow {
  id: string | number;
  parent?: string | number;
  name?: string;
  kind?: string;
  position?: [number, number, number];
  size?: number;
}
export type SceneGraphViewerOptions = FigureOptions<readonly SceneGraphViewerRow[]>;
export type SceneGraphViewerHandle = FigureHandle<SceneGraphViewerRow, readonly SceneGraphViewerRow[], SceneGraphViewerOptions>;

export function sceneGraphViewer(container: HTMLElement, options: SceneGraphViewerOptions = {}): SceneGraphViewerHandle {
  return figure(container, options, {
    name: "Scene graph viewer",
    accepts: (row) => row.position === undefined || row.position.every(Number.isFinite),
    equal: true,
    build(rows, draw) {
      const { roots } = toTree(rows);
      const kinds = [...new Set(rows.map((r) => r.kind ?? ""))];
      const byId = new Map(rows.map((r) => [String(r.id), r]));
      const visit = (node: (typeof roots)[number], origin: [number, number, number]): void => {
        const row = byId.get(node.id)!;
        const at = add(origin, row.position ?? [0, 0, 0]), half = (row.size ?? 0.6) / 2;
        const item = draw.item(row.key, { id: row.id, name: row.name ?? "", kind: row.kind ?? "", position: at.join(", ") });
        box(draw, [at[0] - half, at[1] - half, at[2] - half], [at[0] + half, at[1] + half, at[2] + half], draw.series(kinds.indexOf(row.kind ?? "")), item);
        draw.label([at[0], at[1] + half + 0.15, at[2]], row.name ?? node.id, -node.depth, item);
        for (const child of node.children) {
          const to = add(at, byId.get(child.id)!.position ?? [0, 0, 0]);
          draw.line(at, to, { color: draw.style["axis-color"], width: 1 });
          visit(child, at);
        }
      };
      for (const root of roots) visit(root, [0, 0, 0]);
    },
  });
}
