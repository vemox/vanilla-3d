import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import type { XYZ } from "../geometry/xyz.ts";
import { groupBy } from "../geometry/stats.ts";

export type ConnectedScatter3DRow = XYZ;
export type ConnectedScatter3DOptions = FigureOptions<readonly ConnectedScatter3DRow[]>;
export type ConnectedScatter3DHandle = FigureHandle<ConnectedScatter3DRow, readonly ConnectedScatter3DRow[], ConnectedScatter3DOptions>;

export function connectedScatter3D(container: HTMLElement, options: ConnectedScatter3DOptions = {}): ConnectedScatter3DHandle {
  return figure(container, options, {
    name: "3D connected scatter plot",
    numbers: ["x", "y", "z"],
    build(rows, draw) {
      for (const list of groupBy(rows, (r) => String(r.series ?? 0)).values())
        list.forEach((row, i) => {
          const item = draw.item(row.key, row), color = draw.series(row.series), previous = list[i - 1];
          if (previous) draw.line([previous.x, previous.y, previous.z], [row.x, row.y, row.z], { color }, item);
          draw.point([row.x, row.y, row.z], { color, size: draw.style["point-size"] * 1.4 }, item);
        });
    },
  });
}
