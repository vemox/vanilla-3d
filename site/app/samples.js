import { prng } from "../lib/core/prng.js";

const R = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const rnd = prng(3);
const g = () => (rnd() + rnd() + rnd() - 1.5) * 2;
const xyz = R(60, (i) => ({ x: g() * 3, y: rnd() * 5, z: g() * 3, series: i % 3, value: 1 + rnd() }));
const groups = R(90, (i) => ({ group: "g" + (i % 3), value: 5 + g() * 2 + (i % 3), series: "s" + (i % 2) }));
const heights = { values: R(20, (j) => R(20, (i) => Math.sin(i / 3) * Math.cos(j / 4) * 3 + 4)) };
const volume = { dims: [16, 16, 16], values: R(4096, (n) => { const i = n % 16, j = (n >> 4) % 16, k = n >> 8; return 12 - Math.hypot(i - 7.5, j - 7.5, k - 7.5); }) };
const nodes = R(14, (i) => ({ id: "n" + i, group: "g" + (i % 3), layer: i % 3, time: i % 5 }));
const edges = [...R(13, (i) => ({ source: "n" + (i >> 1), target: "n" + (i + 1), weight: 1 + (i % 3), time: i % 3 })), ...R(5, (i) => ({ source: "n" + (i + 1), target: "n" + (i + 8), weight: 1, time: i % 3 }))];
const graph = { nodes, edges };
const tree = [{ id: "root" }, ...R(4, (i) => ({ id: "a" + i, parent: "root" })), ...R(12, (i) => ({ id: "b" + i, parent: "a" + (i % 4), value: 1 + (i % 5), length: 1 }))];
const city = R(24, (i) => ({ id: "m" + i, district: "d" + (i % 4), area: 5 + rnd() * 20, height: 2 + rnd() * 30, heat: rnd(), time: i % 3 }));
const field = []; for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) for (let z = -2; z <= 2; z++) field.push({ x, y, z, u: -z * 8 + 1, v: 2, w: x * 8, pressure: x + y });
const mesh = { positions: [0, 0, 0, 2, 0, 0, 1, 2, 0, 1, 1, 2], indices: [0, 2, 1, 0, 1, 3, 1, 2, 3, 2, 0, 3], values: [0, 1, 2, 3] };
const bars = R(12, (i) => ({ x: "x" + (i % 4), z: "z" + (i % 3), value: 1 + rnd() * 5 }));
const geo = R(60, (i) => ({ lon: g() * 20 + 10, lat: g() * 10 + 50, value: rnd() * 5 }));
const tracks = R(40, (i) => ({ x: i / 4, y: Math.sin(i / 5) * 3, z: Math.cos(i / 5) * 3, lon: i / 4, lat: Math.sin(i / 6), time: i % 20, track: "t" + (i < 20 ? 0 : 1) }));
let price = 100;
const ohlc = R(24, (i) => {
  const open = price;
  price += g() * 2;
  return { time: i, open, close: price, high: Math.max(open, price) + rnd() * 2, low: Math.min(open, price) - rnd() * 2, symbol: "A" };
});
const grid = () => ({ x: R(24, (i) => i), z: R(24, (j) => j), values: R(24, (j) => R(24, (i) => Math.sin(i / 3) * Math.cos(j / 4) * 3 + 4)) });
export const SAMPLES = {
  surface3D: grid(), wireframe3D: grid(), contour3D: grid(),
  text3D: R(24, (i) => ({ id: "t" + i, x: g(), y: g(), z: g(), text: "label " + i, series: i % 3 })),
  adjacencyCube3D: graph, arcDiagram3D: graph, area3D: R(30, (i) => ({ x: i % 10, y: 1 + rnd() * 4, z: Math.floor(i / 10) })),
  arrows3D: R(6, (i) => ({ from: [0, 0, 0], to: [g(), g(), g()], series: i, label: "v" + i })),
  attention3D: R(2, (h) => ({ head: h, tokens: ["a", "b", "c", "d"], weights: R(4, () => R(4, rnd)) })),
  attractor3D: [{ x: 1, y: 1, z: 1 }], barbs3D: field, beeswarm3D: groups, bipartiteGraph3D: graph,
  bivariateNormal3D: [{ mx: 0, mz: 0, sx: 1, sz: 2, rho: 0.5 }],
  blochSphere: [{ theta: 45, phi: 30, label: "psi" }], box3DStats: groups, boxSurface3D: volume,
  buildingExtrusion3D: R(6, (i) => ({ footprint: [[i * 3, 0], [i * 3 + 2, 0], [i * 3 + 2, 2], [i * 3, 2]], height: 1 + i })),
  candlestick3D: ohlc, cfd3D: field,
  chord3D: [{ source: "a", target: "b", value: 4 }, { source: "b", target: "c", value: 2 }, { source: "c", target: "a", value: 3 }],
  circlePacking3D: tree, codeCity3D: city, codeKnowledgeGraph3D: graph, comet3D: tracks, complexSurface3D: [{ id: 1 }], cone3D: field, coneBar3D: bars,
  coneTree3D: tree, confidenceBand3D: R(30, (i) => ({ x: i % 10, y: 2, z: Math.floor(i / 10), low: 1, high: 3 })), confidenceEllipsoid3D: xyz, connectedScatter3D: xyz,
  contourf3D: heights, contributionSkyline3D: R(70, (i) => ({ week: Math.floor(i / 7), day: i % 7, count: i % 9 })), convexHull3D: xyz,
  copula3D: R(200, () => { const a = g(); return { u: a, v: a + g() }; }), cylinderBar3D: bars,
  cylindrical3D: R(30, (i) => ({ angle: i * 12, radius: 2, height: i / 5 })), dagGraph3D: graph, decisionBoundary3D: R(40, () => { const p = { x: g(), y: g(), z: g() }; return { ...p, label: p.x + p.y > 0 ? 1 : 0 }; }),
  dendrogram3D: R(8, (i) => ({ id: i, x: rnd() * 8, y: rnd() * 8 })), densitySurface3D: xyz, dependencyMap3D: graph, dicomVolume3D: volume,
  donut3D: R(4, (i) => ({ label: "p" + i, value: i + 1 })), dropLines3D: xyz, edgeBundling3D: graph,
  embedding3D: R(40, (i) => ({ vector: R(6, g), group: i % 3 })), embeddingExplorer3D: R(30, (i) => ({ x: g(), y: g(), z: g(), label: "w" + i, group: i % 3 })),
  errorbar3D: xyz.slice(0, 10).map((r) => ({ ...r, ex: 0.3, ey: 0.5, ez: 0.2 })), evolutionCity3D: city, extrudedContour3D: heights, femMesh3D: mesh,
  fiberTracts3D: R(20, (i) => ({ points: R(20, (k) => [k / 4, Math.sin(k / 4 + i), i / 5]) })),
  fillBetween3D: R(10, (i) => ({ from: [i, 1, 0], to: [i, 3, 2] })), flameGraph3D: tree,
  flatShapes3D: ["disc", "square", "triangle", "ring"].map((kind, i) => ({ kind, position: [i * 3, 0, 0], size: 1 })),
  flowMap3D: R(5, (i) => ({ from: [0, 50], to: [10 + i * 5, 40 + i * 4], value: i + 1 })), forceGraph3D: graph,
  funnel3D: R(4, (i) => ({ stage: "s" + i, value: 100 - i * 25 })),
  gantt3D: R(5, (i) => ({ task: "t" + i, start: i, end: i + 2, lane: "l" + (i % 2), progress: 0.5, after: i ? "t" + (i - 1) : undefined })),
  gaussianSplat3D: xyz, geoHeatmap3D: geo, globe3D: geo, glyphScatter3D: xyz, gridColumnMap3D: geo, hexColumnMap3D: geo, hexbin3D: R(200, () => ({ x: g(), z: g() })),
  hillshade: heights, histogram3D: R(200, () => ({ x: g(), z: g() })), hiveGraph3D: graph,
  hypergraph3D: [{ id: 1, members: ["a", "b", "c", "d"] }, { id: 2, members: ["c", "e"] }],
  icicle3D: tree, imagePlane3D: [{ id: 1, width: 8, height: 8, pixels: R(64, (i) => i) }], implicitSurface3D: [{ id: 1 }],
  intersectingPlanes3D: [{ a: 1, b: 0, c: 0, d: 0 }, { a: 0, b: 1, c: 0, d: 0 }], isosurface3D: volume, kde3D: xyz, knot3D: [{ p: 2, q: 3 }],
  layeredGraph3D: graph, legoPlot: R(16, (i) => ({ x: i % 4, z: Math.floor(i / 4), value: 1 + i })), lic3D: field, lollipop3D: xyz,
  lossLandscape3D: [...R(64, (i) => ({ x: i % 8, z: Math.floor(i / 8), loss: ((i % 8) - 4) ** 2 })), ...R(5, (i) => ({ x: i, z: i, loss: 9 - i, step: i }))],
  marimekko3D: R(9, (i) => ({ x: "x" + (i % 3), series: "s" + Math.floor(i / 3), value: 1 + i })), maximumIntensity3D: volume, mesh3D: mesh, meshDiff3D: [{ id: 1, positions: mesh.positions.map((v) => v * 1.1), indices: mesh.indices, reference: mesh.positions }],
  moduleDistricts3D: city,
  molecule3D: { atoms: [{ id: 1, element: "C", x: 0, y: 0, z: 0 }, { id: 2, element: "O", x: 1.2, y: 0, z: 0 }, { id: 3, element: "H", x: -0.6, y: 0.9, z: 0 }], bonds: [{ a: 1, b: 2, order: 2 }, { a: 1, b: 3 }] },
  multiVolume3D: [{ id: "a", ...volume }, { id: "b", ...volume }], multilayerNetwork3D: graph, neuralNet3D: [{ layer: 0, units: 4 }, { layer: 1, units: 9 }, { layer: 2, units: 2 }],
  octreePointCloud3D: xyz, ohlc3D: ohlc, orbits3D: [{ name: "a", radius: 2, eccentricity: 0.2 }, { name: "b", radius: 4, inclination: 20 }],
  orderBookDepth3D: R(3, (t) => ({ time: t, bids: R(8, (i) => [99 - i, 1 + rnd()]), asks: R(8, (i) => [101 + i, 1 + rnd()]) })),
  packedSphere3D: R(30, (i) => ({ value: 1 + rnd() * 20, group: "g" + (i % 3) })), parallelCoordinates3D: R(30, (i) => ({ values: R(5, rnd), group: i % 3 })),
  parametricSurface3D: [{ id: 1 }], particleFlow3D: field, phasePortrait3D: [{ start: [1, 1, 1] }, { start: [-1, 0, 1] }], phylogeny3D: tree,
  pie3D: R(4, (i) => ({ label: "p" + i, value: i + 1 })), planarBars3D: bars, poincareSphere: [{ s1: 1, s2: 0, s3: 0 }, { s1: 0, s2: 0.7, s3: 0.7 }],
  pointCloud3D: xyz, polar3D: R(30, (i) => ({ angle: i * 12, radius: 1 + rnd() })), polarStackedBar3D: R(12, (i) => ({ category: "c" + (i % 4), series: "s" + Math.floor(i / 4), value: 1 + rnd() })),
  polygons3D: [{ points: [[0, 0, 0], [3, 0, 0], [3, 2, 0], [1, 1, 0], [0, 2, 0]], label: "p" }],
  polyhedron3D: [{ id: "t", vertices: [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]], faces: [[0, 1, 2], [0, 3, 1], [0, 2, 3], [1, 3, 2]] }],
  prismMap3D: R(4, (i) => ({ name: "r" + i, polygon: [[i * 5, 0], [i * 5 + 4, 0], [i * 5 + 4, 4], [i * 5, 4]], value: i + 1 })),
  proteinRibbon3D: R(40, (i) => ({ x: Math.cos(i / 2) * 3, y: i / 4, z: Math.sin(i / 2) * 3, structure: i < 20 ? "helix" : "sheet" })),
  punchCard3D: bars, pyramid3D: R(4, (i) => ({ level: "l" + i, value: 4 - i })), pyramidBar3D: bars, quiver3D: field,
  radar3D: R(3, (i) => ({ series: "s" + i, values: R(5, () => 1 + rnd() * 4) })), radialSurface3D: R(12, (i) => ({ angle: i * 30, values: R(6, (k) => Math.sin(k + i / 2) + 2) })), radialTree3D: tree,
  regressionPlane3D: xyz, ribbon3D: R(30, (i) => ({ x: i % 10, y: rnd() * 3, z: Math.floor(i / 10) })), ridgeline3D: groups,
  rocSurface3D: R(22, (i) => ({ model: i < 11 ? "a" : "b", fpr: (i % 11) / 10, tpr: Math.sqrt((i % 11) / 10), threshold: 1 - (i % 11) / 10 })),
  runtimeHeatCity3D: city, sankey3D: { nodes: R(5, (i) => ({ id: "n" + i })), edges: [{ source: "n0", target: "n2", weight: 3 }, { source: "n1", target: "n2", weight: 2 }, { source: "n2", target: "n3", weight: 4 }, { source: "n2", target: "n4", weight: 1 }] },
  scalarOnMesh3D: mesh, sceneGraphViewer: [{ id: 1, name: "root" }, { id: 2, parent: 1, position: [2, 0, 0] }, { id: 3, parent: 1, position: [0, 2, 1] }],
  seismic3D: R(40, (i) => ({ lon: g() * 5, lat: g() * 5, depth: rnd() * 8, magnitude: 1 + rnd() * 4, time: i })), slicePlanes3D: volume, sliceStream3D: field,
  smithSphere: [{ r: 1, x: 0.5 }, { r: 0.3, x: -1 }], spaceTimeCube3D: tracks, spherical3D: R(30, (i) => ({ theta: i * 12, phi: g() * 40, radius: 2 })), spline3D: xyz.slice(0, 12), splomCube: R(40, (i) => ({ values: R(4, rnd), series: i % 2 })),
  starMap3D: R(40, (i) => ({ x: g(), y: g(), z: g(), magnitude: rnd() * 5, name: i < 4 ? "s" + i : undefined })), stem3D: xyz, step3D: xyz.slice(0, 12),
  streamline3D: field, streamribbon3D: field, streamtube3D: field, subsurface3D: R(12, (i) => ({ well: "w" + (i % 4), x: (i % 4) * 5, z: (i % 2) * 5, top: Math.floor(i / 4) * 2, bottom: Math.floor(i / 4) * 2 + 2, unit: "u" + Math.floor(i / 4) })),
  sunburst3D: tree, sunburstNetwork3D: graph, temporalGraph3D: graph, tensorEllipsoid3D: R(8, (i) => ({ x: i * 2, y: 0, z: 0, tensor: [2, 1, 0.5, 0.3, 0, 0] })), ternaryPrism3D: R(30, () => ({ a: rnd(), b: rnd(), c: rnd(), value: rnd() * 5 })),
  terrain3D: heights, tiledTerrain3D: R(4, (n) => ({ tx: n % 2, tz: n >> 1, size: 9, values: R(81, (i) => Math.sin(i / 7 + n) * 2) })), timeline3D: R(8, (i) => ({ time: i, label: "e" + i, lane: "l" + (i % 2) })),
  traceSequence3D: R(6, (i) => ({ id: i, parent: i ? i - 1 : undefined, service: "s" + (i % 3), start: i, duration: 8 - i })), trajectory3D: tracks, tree3D: tree, treemap3D: tree,
  tricontour3D: xyz, tricontourf3D: xyz, trips3D: R(4, (n) => ({ id: n, path: R(10, (i) => [i + n, n * 2 + Math.sin(i), i]) })), trisurf3D: xyz, tube3D: xyz.slice(0, 12),
  vectorField3D: field, violin3D: groups, volSurface3D: heights, volume3D: volume, voronoi3D: R(12, (i) => ({ x: rnd() * 10, z: rnd() * 10, value: rnd(), label: "c" + i })), voxel3D: volume,
  waterfall3D: [{ label: "a", value: 5 }, { label: "b", value: -2 }, { label: "c", value: 3, total: true }], waterfallSpectrum3D: R(12, (t) => ({ time: t, values: R(30, (i) => Math.abs(Math.sin(i / 4 + t / 3))) })),
  windGlobe3D: R(80, () => ({ lon: rnd() * 360 - 180, lat: rnd() * 140 - 70, u: g() * 5, v: g() * 5 })), wireOverlay: mesh, wordCloud3D: R(20, (i) => ({ word: "word" + i, weight: rnd() * 10 })), yieldCurve3D: R(24, (i) => ({ date: Math.floor(i / 6), maturity: i % 6, yield: 2 + (i % 6) / 4 })),
};
