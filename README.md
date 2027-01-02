# @vemox/vanilla-3d

Zero-dependency 3D plots on canvas. **Early development.** 179 plots exist, all partial; `xrAdapter` is not implemented. Only the first nine have demos, goldens and browser checks. See `docs/STATUS.md`.

> **Licensing change in 1.0.0.** Vanilla 3D is source-available: free for noncommercial use, and commercial use needs a license.
> Versions up to 0.1.1 stay available under Apache 2.0. [What changes for you](LICENSING.md)

```ts
// tree-shaken
import { scatter3D } from "@vemox/vanilla-3d";
import "@vemox/vanilla-3d/style.css";
```

```ts
// one plot only; also works without a bundler, through an import map
import { scatter3D } from "@vemox/vanilla-3d/scatter3D";
import { injectStyles } from "@vemox/vanilla-3d/styles";

injectStyles();
const plot = scatter3D(document.querySelector<HTMLElement>("#points")!, { data: [{ x: 1, y: 2, z: 3 }] });
plot.appendData({ x: 2, y: 1, z: 4 });
plot.destroy();
```

## Millions of points

`scatter3D` also takes typed arrays, without one object per point:

```ts
const plot = scatter3D(element);
plot.setArrays({ x, y, z });          // Float32Array or any array of numbers
plot.setArrays({ x, y, z, series });  // series: index of each point
```

While the camera moves, as many points are drawn as the graphics card manages per frame. When it rests, the rest follows, up to every point.

- The arrays are kept, not copied. After a change in place, call `setArrays` again.
- The card holds 8 bytes per point: 800 MB for 100 million.
- Finding the data range takes about half a second for 100 million points. Pass `bounds: [minX, minY, minZ, maxX, maxY, maxZ]` to skip it.
- Hover reads a sample of at most 262,144 points. Selection and `appendData` work with rows only.
- Style with `--v3d-cloud-point-size`, `--v3d-cloud-color`, `--v3d-cloud-fog` and `--v3d-cloud-depth-shade`.

`demos/scatter3DArrays.html` draws up to 100 million points and shows the frame rate.

## Develop

```sh
npm install
npm test            # build, audit, size report, node tests
npm run check       # interaction, fallback, context loss, leaks (needs Chrome)
npm run visual      # golden screenshots; add -- --update to rewrite them
npm run bench       # shared against own contexts, takes several minutes without a GPU
```

For the demo, run `bpx serve` here after a build and open `/demos/scatter3D.html`, or the page named after another plot.

Goldens are only valid on the machine and browser that wrote them. On a new machine run `npm run visual -- --update` once and look at the images.

## Documentation site

```sh
npm run site:build   # builds the library, then site/dist
npm run site:serve   # http://127.0.0.1:4173
npm run site:check
```

`.github/workflows/pages.yml` publishes the site on every push to `main`. `release.yml` publishes to npm and JSR on a version
tag. Release notes live in [changelog/](changelog/README.md).

## License

Vanilla 3D is source-available software by [Vemox](https://vemox.de).

- **Noncommercial use is free** under the [PolyForm Noncommercial License 1.0.0](LICENSE).
- **Commercial use needs a license**: commercial websites, SaaS, paid applications, commercial products, internal business
  applications, client projects and commercial integrations. See [plans and terms](COMMERCIAL.md) and the
  [pricing page](https://vemox.github.io/vanilla-3d/pricing.html).
- Versions up to 0.1.1 were released under Apache 2.0 and [stay available under it](LICENSING.md).
