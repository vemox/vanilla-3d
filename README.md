# @vemox/vanilla-3d

Zero-dependency 3D plots on canvas. **Early development, not published.** Nine plots exist, all partial: `scatter3D`, `bubble3D`, `line3D`, `parametricCurve3D`, `bar3D`, `surface3D`, `wireframe3D`, `contour3D`, `text3D`. See `docs/STATUS.md`.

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

## Develop

```sh
npm install
npm test            # build, audit, size budget, node tests
npm run check       # interaction, fallback, context loss, leaks (needs Chrome)
npm run visual      # golden screenshots; add -- --update to rewrite them
npm run bench       # shared against own contexts, takes several minutes without a GPU
```

For the demo, run `python3 -m http.server` here after a build and open `/demos/scatter3D.html`, or the page named after another plot.

Goldens are only valid on the machine and browser that wrote them. On a new machine run `npm run visual -- --update` once and look at the images.
