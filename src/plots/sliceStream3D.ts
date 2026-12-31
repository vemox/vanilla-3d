import { figure, type FigureHandle, type FigureOptions } from "../features/figure.ts";
import { type Sample, sampledField, streamline } from "../geometry/field.ts";
import { size } from "../geometry/vec.ts";
import { fade } from "../geometry/draw.ts";

export type SliceStream3DRow = Sample;
export type SliceStream3DOptions = FigureOptions<readonly SliceStream3DRow[]> & { slices?: number[] };
export type SliceStream3DHandle = FigureHandle<SliceStream3DRow, readonly SliceStream3DRow[], SliceStream3DOptions>;

export function sliceStream3D(container: HTMLElement, options: SliceStream3DOptions = {}): SliceStream3DHandle {
  return figure(container, options, {
    name: "3D slice streamlines",
    numbers: ["x", "y", "z", "u", "v", "w"],
    equal: true,
    build(rows, draw, o) {
      if (!rows.length) return;
      const field = sampledField(rows);
      const { min, max } = field;
      const speed = Math.max(1e-9, ...rows.map((r) => size([r.u, r.v, r.w])));
      (o.slices ?? [0.2, 0.5, 0.8]).forEach((slice, s) => {
        const y = min[1] + (max[1] - min[1]) * slice;
        const inPlane = (p: [number, number, number]): [number, number, number] => {
          const v = field.at(p);
          return [v[0], 0, v[2]];
        };
        draw.quad([min[0], y, min[2]], [max[0], y, min[2]], [max[0], y, max[2]], [min[0], y, max[2]], fade(draw.series(s), 0.08), -1, false);
        const item = draw.item(`slice ${s}`, { height: y });
        for (let i = 0; i < 6; i++)
          for (let j = 0; j < 6; j++) {
            const start: [number, number, number] = [min[0] + ((i + 0.5) / 6) * (max[0] - min[0]), y, min[2] + ((j + 0.5) / 6) * (max[2] - min[2])];
            const path = streamline(inPlane, start, field.spacing / 3, 12, (p) => p[0] >= min[0] && p[0] <= max[0] && p[2] >= min[2] && p[2] <= max[2]);
            for (let k = 1; k < path.length; k++) draw.line(path[k - 1]!, path[k]!, { color: draw.ramp(size(field.at(path[k]!)) / speed), width: 1.5 }, item);
          }
      });
    },
  });
}
