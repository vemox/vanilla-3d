# CSS variables

Generated from `src/core/theme.ts`. Order: option in code, `--v3d-*`, `--charts-*`, theme.
Colour defaults are listed as dark / light / high contrast.

| Variable | Type | Default | Range | Falls back to | Effect |
|---|---|---|---|---|---|
| `--v3d-background` | color | `#101114` / `#ffffff` / `#000000` |  | `--charts-background` | Card and canvas fill |
| `--v3d-foreground` | color | `#e9f2f2` / `#17202a` / `#ffffff` |  | `--charts-foreground` | Text |
| `--v3d-muted-color` | color | `#8d9aa3` / `#5b6773` / `#e0e0e0` |  | `--charts-muted-color` | Tick and axis labels |
| `--v3d-font-family` | font | `system-ui, sans-serif` |  | `--charts-font-family` | Font of all text |
| `--v3d-font-size` | length | `12` | 8 – 32 |  | Base text size |
| `--v3d-font-weight` | number | `400` | 100 – 900 |  | Base text weight |
| `--v3d-series-1` | color | `#38d6bd` / `#007f73` / `#00ffd5` |  | `--charts-series-1` | Colour of series 1 |
| `--v3d-series-2` | color | `#8f9bff` / `#4453c9` / `#9db0ff` |  | `--charts-series-2` | Colour of series 2 |
| `--v3d-series-3` | color | `#ffb454` / `#a85d00` / `#ffc24d` |  | `--charts-series-3` | Colour of series 3 |
| `--v3d-series-4` | color | `#ff7a7a` / `#bd2f3d` / `#ff8a8a` |  | `--charts-series-4` | Colour of series 4 |
| `--v3d-series-5` | color | `#6cc5ff` / `#096cae` / `#7fd4ff` |  | `--charts-series-5` | Colour of series 5 |
| `--v3d-series-6` | color | `#d58cf0` / `#8a35a8` / `#eaa0ff` |  | `--charts-series-6` | Colour of series 6 |
| `--v3d-series-7` | color | `#b5d860` / `#557500` / `#d4ff5c` |  | `--charts-series-7` | Colour of series 7 |
| `--v3d-series-8` | color | `#f28fc0` / `#ae2c70` / `#ff9fd0` |  | `--charts-series-8` | Colour of series 8 |
| `--v3d-series-9` | color | `#f2dc6b` / `#7c6800` / `#fff066` |  |  | Colour of series 9 |
| `--v3d-series-10` | color | `#7fd99a` / `#217a3f` / `#8dffad` |  |  | Colour of series 10 |
| `--v3d-series-11` | color | `#c2a78a` / `#7a5635` / `#e8caa6` |  |  | Colour of series 11 |
| `--v3d-series-12` | color | `#b7c3cc` / `#566572` / `#ffffff` |  |  | Colour of series 12 |
| `--v3d-axis-color` | color | `#ffffff2e` / `#00000080` / `#ffffff` |  | `--charts-axis-color` | Edges of the axes box |
| `--v3d-axis-width` | length | `1` | 0 – 8 | `--charts-axis-width` | Width of the axes box lines |
| `--v3d-grid-color` | color | `#ffffff09` / `#00000030` / `#ffffff80` |  | `--charts-grid-color` | Grid lines |
| `--v3d-grid-width` | length | `1` | 0 – 8 | `--charts-grid-width` | Width of grid lines |
| `--v3d-point-size` | length | `6` | 1 – 64 |  | Point diameter |
| `--v3d-cloud-point-size` | length | `2` | 1 – 16 |  | Point diameter when the points come from `setArrays` |
| `--v3d-cloud-color` | text | `height` |  |  | Colour of points from `setArrays` without series: `height` follows the colormap along y, `series` uses series 1 |
| `--v3d-cloud-fog` | number | `0.35` | 0 – 1 |  | How far distant points of `setArrays` fade into the background |
| `--v3d-cloud-depth-shade` | number | `0.6` | 0 – 1 |  | Shading at depth edges of points from `setArrays`; 0 is none |
| `--v3d-line-width` | length | `2` | 0 – 32 | `--charts-line-width` | Width of data lines |
| `--v3d-bubble-max-size` | length | `36` | 2 – 200 |  | Diameter of the largest bubble |
| `--v3d-bubble-outline-width` | length | `1` | 0 – 8 |  | Gap in the background colour around a bubble |
| `--v3d-bar-ratio` | number | `0.7` | 0.05 – 1 | `--charts-bar-ratio` | Share of its slot that a bar fills |
| `--v3d-ambient` | number | `0.55` | 0 – 1 |  | Light on faces turned away from the light; 1 is flat colour |
| `--v3d-gloss` | number | `0.5` | 0 – 1 |  | Strength of highlights on lit shapes; 0 is matte |
| `--v3d-floor-glow` | number | `0.6` | 0 – 1 |  | Soft shadow or coloured light that the data casts on the floor; 0 is none |
| `--v3d-light-color` | color | `#ffffff` / `#ffffff` / `#ffffff` |  |  | Colour of the light on shaded shapes |
| `--v3d-light-azimuth` | number | `0` | -180 – 180 |  | Degrees by which the light is turned sideways from its usual place |
| `--v3d-light-elevation` | number | `0` | -90 – 90 |  | Degrees by which the light is raised or lowered from its usual place |
| `--v3d-shininess` | number | `1` | 0.1 – 8 |  | Sharpness of highlights; above 1 is tighter, below 1 is broader |
| `--v3d-rim-light` | number | `1` | 0 – 4 |  | Strength of the light along the edges of shaded shapes |
| `--v3d-colorbar-width` | length | `12` | 2 – 64 |  | Width of the colour bar |
| `--v3d-colorbar-height` | length | `96` | 16 – 1000 |  | Height of the colour bar |
| `--v3d-tooltip-shadow` | text | `none` |  |  | Box shadow of the tooltip |
| `--v3d-update-duration` | time | `300` | 0 – 5000 | `--charts-update-duration` | Length of data transitions, such as `300ms` |
| `--v3d-colormap-low` | color | `#440154` / `#440154` / `#440154` |  | `--charts-heat-low` | Colour of the lowest value (the default stops are viridis-like and colour-blind safe) |
| `--v3d-colormap-mid` | color | `#21918c` / `#21918c` / `#21918c` |  | `--charts-heat-mid` | Colour of the middle value |
| `--v3d-colormap-high` | color | `#fde725` / `#fde725` / `#fde725` |  | `--charts-heat-high` | Colour of the highest value |
| `--v3d-wireframe-color` | color | `#38d6bd` / `#007f73` / `#00ffd5` |  |  | Grid lines of wireframes and of surfaces with a wireframe |
| `--v3d-hover-color` | color | `#ffffff` / `#101114` / `#ffffff` |  |  | Ring around the hovered point |
| `--v3d-selection-color` | color | `#ffe27a` / `#9a6b00` / `#ffff00` |  |  | Ring around selected points |
| `--v3d-selection-ring-width` | length | `2` | 1 – 8 |  | Width of hover and selection rings |
| `--v3d-dim-opacity` | number | `0.25` | 0 – 1 | `--charts-dim-opacity` | Opacity of unselected points while some are selected |
| `--v3d-tooltip-background` | color | `#1b1e23` / `#ffffff` / `#000000` |  |  | Tooltip fill |
| `--v3d-tooltip-color` | color | `#e9f2f2` / `#17202a` / `#ffffff` |  |  | Tooltip text |
| `--v3d-tooltip-border-color` | color | `#ffffff2e` / `#00000026` / `#ffffff` |  |  | Tooltip border |
| `--v3d-tooltip-radius` | length | `6` | 0 – 32 |  | Tooltip corner radius |
| `--v3d-tooltip-padding` | length | `8` | 0 – 48 |  | Tooltip padding |
| `--v3d-tooltip-max-width` | length | `240` | 80 – 800 |  | Tooltip width limit |
| `--v3d-tooltip-z-index` | number | `10` | 0 – 2147483647 |  | Tooltip stacking order |
| `--v3d-border-color` | color | `#ffffff1f` / `#0000001f` / `#ffffff` |  | `--charts-border-color` | Card border |
| `--v3d-border-radius` | length | `8` | 0 – 48 |  | Card corner radius |
| `--v3d-plot-height` | length | `360` | 80 – 4000 |  | Height of a plot whose container has none |
| `--v3d-camera-azimuth` | number | `35` | -360 – 360 |  | Start azimuth in degrees |
| `--v3d-camera-elevation` | number | `22` | -89 – 89 |  | Start elevation in degrees |
| `--v3d-camera-fov` | number | `35` | 10 – 90 |  | Vertical field of view in degrees |
