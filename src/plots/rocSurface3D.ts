import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { groupBy } from "../geometry/stats.ts";
import { fade } from "../geometry/draw.ts";

export interface RocSurface3DRow {
  fpr: number;
  tpr: number;
  threshold: number;
  model?: string;
  id?: string | number;
}
export type RocSurface3DOptions = FigureOptions<readonly RocSurface3DRow[]>;
export type RocSurface3DHandle = FigureHandle<RocSurface3DRow, readonly RocSurface3DRow[], RocSurface3DOptions>;

export function rocSurface3D(container: HTMLElement, options: RocSurface3DOptions = {}): RocSurface3DHandle {
  return figure(container, options, {
    name: "3D ROC surface",
    numbers: ["fpr", "tpr", "threshold"],
    id: (row) => row.id ?? `${row.model ?? ""}@${row.threshold}`,
    build(rows, draw) {
      draw.names = ["false positive rate", "true positive rate", "model"];
      const models = [...groupBy(rows, (r) => r.model ?? "")];
      draw.category(2, models.map(([name]) => name));
      draw.domains[0] = [0, 1];
      draw.domains[1] = [0, 1];
      const curves = models.map(([, list]) => [...list].sort((a, b) => a.fpr - b.fpr || a.tpr - b.tpr));
      curves.forEach((curve, m) => {
        let area = 0;
        for (let i = 1; i < curve.length; i++) area += ((curve[i]!.fpr - curve[i - 1]!.fpr) * (curve[i]!.tpr + curve[i - 1]!.tpr)) / 2;
        draw.label([1, 1, m + 0.5], `${models[m]![0]} AUC ${area.toFixed(3)}`, 1);
        curve.forEach((row, i) => {
          const item = draw.item(row.key, row), p = curve[i - 1];
          if (!p) return;
          draw.line([p.fpr, p.tpr, m + 0.5], [row.fpr, row.tpr, m + 0.5], { color: draw.series(m), width: 3 }, item);
          draw.quad([p.fpr, 0, m + 0.5], [row.fpr, 0, m + 0.5], [row.fpr, row.tpr, m + 0.5], [p.fpr, p.tpr, m + 0.5], fade(draw.series(m), 0.2), item, false);
        });
      });
    },
  });
}
