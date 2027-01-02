# Changelog

All notable changes to `@vemox/vanilla-3d`. Generated from `changelog/components` with `node changelog/sync.mjs`.

## 1.0.1 — 2027-01-02

Licensing contact and plans. The library itself is the same as in 1.0.0.

### Changed

- License requests go to vanilla-3d@vemox.de.
- `COMMERCIAL.md` says that Individual and Team can be paid online where the pricing page offers it.

### Removed

- The Vanilla Complete Bundle. Vanilla 3D is licensed and priced on its own.

## 1.0.0 — 2027-01-02

**Licensing change.** Vanilla 3D is now source-available: free for noncommercial use, licensed for commercial use. Plots look sharper, smoother and lit, `scatter3D` draws very large typed arrays, and the light can be styled.

### Added

- `--v3d-gloss`: strength of the highlights on lit shapes. `0` is matte.
- `--v3d-floor-glow`: a soft shadow (light backgrounds) or coloured glow (dark backgrounds) that the data casts on the floor. `0` turns it off.
- `scatter3D`: `setArrays({ x, y, z, series?, bounds? })` draws up to hundreds of millions of points. A sample is drawn while the camera
  moves, and the rest follows when it rests.
- `--v3d-cloud-point-size`, `--v3d-cloud-color`, `--v3d-cloud-fog` and `--v3d-cloud-depth-shade` style those points.
- `--v3d-light-color`, `--v3d-light-azimuth`, `--v3d-light-elevation`, `--v3d-shininess` and `--v3d-rim-light` style the light on shaded
  shapes in WebGL2.
- `--v3d-colorbar-width`, `--v3d-colorbar-height` and `--v3d-tooltip-shadow`.
- Demos for `surface3D`, `wireframe3D` and typed arrays.
- `COMMERCIAL.md` and `LICENSING.md` in the package.

### Changed

- **License.** Vanilla 3D is no longer under Apache 2.0. From 1.0.0 it is free for noncommercial use under PolyForm Noncommercial
  1.0.0, and commercial use needs a license from Vemox. Versions up to 0.1.1 stay available under Apache 2.0. See `LICENSING.md`.
- WebGL2 plots are drawn at a higher resolution and scaled down, so edges and thin lines are smoother. Very large point clouds and volume
  plots are drawn as before, to stay fast.
- Points, bubbles and nodes are shaded as spheres, bars have bevelled edges, and tubes, cones and curved shapes have smooth shading.
- `surface3D` draws a curve through its samples without going above or below them. Surfaces with holes are drawn as before.

### Fixed

- A plot created in a detached container ignored CSS variables until `restyle()` was called. It now reads them, and takes its size, when it
  is put on the page.
- The build failed when the `docs` folder was missing.

## 0.1.1 — 2026-12-31

More plots. All are partial.

### Added

- 174 plots and components next to the first five, from `adjacencyCube3D` to `yieldCurve3D`, each importable on its own.
- `./loaders` with `parseOBJ`, `parsePLY` and `parseSTL`.

## 0.1.0 — 2026-12-31

Same plots as 0.0.1. This is the version npm and JSR publish. 0.0.1 is already on npm and cannot be published again.

### Changed

- The package records its GitHub repository, which npm checks before it accepts the release.

## 0.0.1 — 2026-12-31

The first release. The five plots are all partial.

### Added

- `scatter3D`, `bubble3D`, `line3D`, `parametricCurve3D` and `bar3D`.
- Live data with a queue and overflow rules, and stream adapters in `./live`.
- Light, dark and high-contrast themes through `--v3d-*` variables.
