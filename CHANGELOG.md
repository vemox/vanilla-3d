# Changelog

All notable changes to `@vemox/vanilla-3d`. Generated from `changelog/components` with `node changelog/sync.mjs`.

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
