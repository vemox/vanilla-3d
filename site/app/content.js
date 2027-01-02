import meta from "./meta.js";
import { CATALOG } from "./catalog.js";
import { entryPage } from "./entry.js";
import { mountPlot, PLOTS, points } from "./plots.js";
import { EVENTS, METHODS, OPTIONS } from "./reference.js";
import { guides, rich } from "./guides.js";
import { VARS } from "../lib/core/theme.js";
import { plugin } from "./studio.js";
import { h } from "../docs-kit/dom.js";
import { prng } from "../lib/core/prng.js";

const PACKAGE = "@vemox/vanilla-3d";
const ABOUT = {
  scatter3D: ["3D scatter", "Points", "Points in three dimensions, coloured by series."],
  bubble3D: ["3D bubble", "Points", "Points whose area follows a fourth value."],
  line3D: ["3D line", "Lines", "One line per series, through its rows in arrival order."],
  parametricCurve3D: ["Parametric curve", "Lines", "Curves from a function of t."],
  bar3D: ["3D bar", "Bars", "Bars on a grid of two categories, grouped, stacked or as percent."],
  adjacencyCube3D: ["Adjacency cube", "Graphs", "A cell for every connected pair of nodes, stacked by time."],
  arcDiagram3D: ["Arc diagram", "Graphs", "Nodes on a line, edges as arcs above it."],
  area3D: ["3D area", "Lines", "One filled area per series."],
  arrows3D: ["3D arrows", "Annotation and images", "Arrows from one point to another."],
  attention3D: ["Attention maps", "Machine learning", "One plane per attention head, with the strong weights as links."],
  attractor3D: ["Attractor", "Science", "The path of a Lorenz attractor from its start points."],
  barbs3D: ["3D wind barbs", "Fields", "Direction and strength of a vector field as barbs."],
  beeswarm3D: ["3D beeswarm", "Points", "Every value of a group, spread so that points do not cover each other."],
  bipartiteGraph3D: ["Bipartite graph", "Graphs", "Two sets of nodes and the edges between them."],
  bivariateNormal3D: ["Bivariate normal", "Statistical", "The density surface of two correlated variables."],
  blochSphere: ["Bloch sphere", "Coordinates and multivariate", "Qubit states on the unit sphere."],
  box3DStats: ["3D box plot", "Statistical", "Median, quartiles, whiskers and outliers per group."],
  boxSurface3D: ["Box surface", "Surfaces", "The six outer faces of a volume, coloured by value."],
  buildingExtrusion3D: ["Extruded buildings", "Geo", "Footprints raised to their height."],
  candlestick3D: ["3D candlestick", "Time and finance", "Open, high, low and close per time step and symbol."],
  cfd3D: ["CFD view", "Science", "A pressure slice and streamlines of a flow field."],
  chord3D: ["3D chord diagram", "Graphs", "Flows between nodes arranged on a circle."],
  circlePacking3D: ["Circle packing", "Hierarchy", "A tree as circles nested in circles."],
  codeCity3D: ["Code city", "Software", "Modules as buildings in districts; area, height and heat are data."],
  codeKnowledgeGraph3D: ["Code knowledge graph", "Graphs", "Code entities and their relations, with filtering and focus."],
  comet3D: ["3D comet", "Points", "A moving head with a fading tail along each track."],
  complexSurface3D: ["Complex function", "Surfaces", "A complex function: height is magnitude, colour is phase."],
  cone3D: ["3D cones", "Fields", "A vector field as cones."],
  coneBar3D: ["Cone bars", "Bars", "Bars drawn as cones on a grid of two categories."],
  coneTree3D: ["Cone tree", "Hierarchy", "A tree whose children sit on circles below their parent."],
  confidenceBand3D: ["Confidence band", "Surfaces", "Lower and upper bounds as a band around a line."],
  confidenceEllipsoid3D: ["Confidence ellipsoid", "Statistical", "The covariance ellipsoid of a point group."],
  connectedScatter3D: ["Connected scatter", "Points", "Points joined in the order of the rows."],
  contour3D: ["3D contour", "Contours", "Contour lines of a height grid at chosen levels."],
  contourf3D: ["Filled contours", "Contours", "Bands between contour levels of a height grid."],
  contributionSkyline3D: ["Contribution skyline", "Software", "A calendar of counts as a skyline."],
  convexHull3D: ["Convex hull", "Annotation and images", "The smallest convex body around the points."],
  copula3D: ["Copula", "Statistical", "The joint density of two variables after ranking."],
  cylinderBar3D: ["Cylinder bars", "Bars", "Bars drawn as cylinders."],
  cylindrical3D: ["Cylindrical coordinates", "Coordinates and multivariate", "Points given by angle, radius and height."],
  dagGraph3D: ["Directed acyclic graph", "Graphs", "A graph ranked by the direction of its edges."],
  dashboard3D: ["Dashboard", "Composition", "Several plots in a grid of titled panels."],
  decisionBoundary3D: ["Decision boundary", "Machine learning", "The surface that separates two classes of samples."],
  dendrogram3D: ["Dendrogram", "Hierarchy", "Hierarchical clustering of points as joined branches."],
  densitySurface3D: ["Density surface", "Surfaces", "A kernel density estimate over the ground plane."],
  dependencyMap3D: ["Dependency map", "Software", "Modules by group and depth, with cycles marked."],
  dicomVolume3D: ["DICOM volume", "Science", "A medical volume with a value window."],
  donut3D: ["3D donut", "Parts of whole", "Parts of a whole on a ring."],
  dropLines3D: ["Drop lines", "Points", "Points with a line down to the floor."],
  edgeBundling3D: ["Edge bundling", "Graphs", "Nodes on a sphere with edges drawn together."],
  embedding3D: ["Embedding projection", "Coordinates and multivariate", "High-dimensional vectors projected to three axes by PCA."],
  embeddingExplorer3D: ["Embedding explorer", "Machine learning", "Labelled vectors with search, focus and nearest neighbours."],
  errorbar3D: ["3D error bars", "Lines", "Points with an error along each axis."],
  evolutionCity3D: ["Evolution city", "Software", "A code city at a chosen point in time."],
  extrudedContour3D: ["Extruded contours", "Contours", "Contour levels raised as steps."],
  femMesh3D: ["FEM mesh", "Point clouds and meshes", "A finite element mesh with shrunk faces."],
  fiberTracts3D: ["Fiber tracts", "Science", "Bundles of paths coloured by direction."],
  fillBetween3D: ["Fill between", "Lines", "The surface between two curves."],
  flameGraph3D: ["3D flame graph", "Software", "Call stacks as stacked blocks."],
  flatShapes3D: ["Flat shapes", "Annotation and images", "Discs, squares, triangles and rings placed in space."],
  flowMap3D: ["Flow map", "Geo", "Arcs between places, sized by value."],
  forceGraph3D: ["Force-directed graph", "Graphs", "A graph that arranges itself."],
  funnel3D: ["3D funnel", "Parts of whole", "Stages that narrow with their value."],
  gantt3D: ["3D Gantt chart", "Time and finance", "Tasks over time in lanes, with progress and links."],
  gaussianSplat3D: ["Gaussian splats", "Point clouds and meshes", "Soft isotropic splats."],
  geoHeatmap3D: ["Geographic heatmap", "Geo", "Density of places as a height surface."],
  globe3D: ["Globe", "Geo", "Values on a globe at longitude and latitude."],
  glyphScatter3D: ["Glyph scatter", "Points", "Points drawn as small solids."],
  gridColumnMap3D: ["Grid column map", "Geo", "Places counted in square cells, as columns."],
  hexColumnMap3D: ["Hexagon column map", "Geo", "Places counted in hexagons, as columns."],
  hexbin3D: ["3D hexbin", "Bars", "Points counted in hexagons."],
  hillshade: ["Hillshade", "Surfaces", "A terrain lit from a chosen direction."],
  histogram3D: ["3D histogram", "Bars", "Counts of points over two dimensions."],
  hiveGraph3D: ["Hive plot", "Graphs", "Nodes on axes by group, edges as curves between them."],
  hypergraph3D: ["Hypergraph", "Graphs", "Edges that join any number of nodes."],
  icicle3D: ["3D icicle", "Hierarchy", "A tree as stacked slabs."],
  imagePlane3D: ["Image plane", "Annotation and images", "A grid of pixel values as a picture in space."],
  implicitSurface3D: ["Implicit surface", "Surfaces", "The surface where a function of x, y and z is zero."],
  intersectingPlanes3D: ["Intersecting planes", "Surfaces", "Planes given by their equation."],
  isosurface3D: ["Isosurface", "Volume", "Surfaces of equal value inside a volume."],
  kde3D: ["3D density estimate", "Statistical", "Shells of equal density around a point cloud."],
  knot3D: ["Knot", "Lines", "Torus knots as tubes."],
  layeredGraph3D: ["Layered graph", "Graphs", "Architecture layers with the edges between them."],
  legoPlot: ["Lego plot", "Bars", "Counts on a grid as solid blocks."],
  lic3D: ["Line integral convolution", "Fields", "Flow texture on a slice of a vector field."],
  lollipop3D: ["3D lollipop", "Points", "Stems with round heads."],
  lossLandscape3D: ["Loss landscape", "Machine learning", "A loss surface with the optimiser path."],
  marimekko3D: ["3D marimekko", "Bars", "Column widths and segment heights both show shares."],
  maximumIntensity3D: ["Maximum intensity", "Volume", "The brightest value along each view ray."],
  mesh3D: ["3D mesh", "Point clouds and meshes", "A triangle mesh with optional values per vertex."],
  meshDiff3D: ["Mesh difference", "Point clouds and meshes", "How far a mesh moved from a reference."],
  moduleDistricts3D: ["Module districts", "Software", "Modules as blocks grouped into districts."],
  molecule3D: ["Molecule", "Science", "Atoms and bonds as balls and sticks."],
  multiVolume3D: ["Multiple volumes", "Volume", "Up to three volumes in one scene."],
  multilayerNetwork3D: ["Multilayer network", "Graphs", "A network on stacked planes."],
  neuralNet3D: ["Neural network", "Machine learning", "Layers of units and their connections."],
  octreePointCloud3D: ["Octree point cloud", "Point clouds and meshes", "A large point cloud reduced to a point budget."],
  ohlc3D: ["3D OHLC", "Time and finance", "Open, high, low and close as bars with ticks."],
  orbits3D: ["Orbits", "Science", "Bodies moving on elliptic orbits."],
  orderBookDepth3D: ["Order book depth", "Time and finance", "Bids and asks over time."],
  packedSphere3D: ["Packed spheres", "Parts of whole", "Spheres sized by value and packed together."],
  parallelCoordinates3D: ["Parallel coordinates", "Coordinates and multivariate", "One line per record across several axes."],
  parametricSurface3D: ["Parametric surface", "Surfaces", "A surface from a function of u and v."],
  particleFlow3D: ["Particle flow", "Science", "Particles carried by a vector field."],
  phasePortrait3D: ["Phase portrait", "Lines", "Trajectories of a system of differential equations."],
  phylogeny3D: ["Phylogeny", "Hierarchy", "A tree whose branch lengths are data."],
  pie3D: ["3D pie", "Parts of whole", "Parts of a whole as thick slices."],
  planarBars3D: ["Planar bars", "Bars", "Flat bars in parallel planes."],
  poincareSphere: ["Poincare sphere", "Coordinates and multivariate", "Polarisation states from Stokes parameters."],
  pointCloud3D: ["Point cloud", "Point clouds and meshes", "Many points with optional values."],
  polar3D: ["3D polar", "Coordinates and multivariate", "Values given by angle and radius."],
  polarStackedBar3D: ["Polar stacked bars", "Bars", "Stacked bars around a circle."],
  polygons3D: ["3D polygons", "Annotation and images", "Filled polygons, concave ones included."],
  polyhedron3D: ["Polyhedron", "Annotation and images", "A solid from its vertices and faces."],
  prismMap3D: ["Prism map", "Geo", "Regions raised by their value."],
  proteinRibbon3D: ["Protein ribbon", "Science", "A backbone drawn by its secondary structure."],
  punchCard3D: ["3D punch card", "Bars", "Spheres sized by value on a grid."],
  pyramid3D: ["3D pyramid", "Parts of whole", "Levels of a pyramid sized by value."],
  pyramidBar3D: ["Pyramid bars", "Bars", "Bars drawn as pyramids."],
  quiver3D: ["3D quiver", "Fields", "A vector field as arrows."],
  radar3D: ["3D radar", "Coordinates and multivariate", "Several series over shared axes, one plane each."],
  radialSurface3D: ["Radial surface", "Surfaces", "A surface over angle and radius."],
  radialTree3D: ["Radial tree", "Hierarchy", "A tree spread on rings."],
  regressionPlane3D: ["Regression plane", "Statistical", "Points, the fitted plane and the residuals."],
  ribbon3D: ["3D ribbon", "Lines", "Lines widened into ribbons."],
  ridgeline3D: ["3D ridgeline", "Lines", "One density curve per group."],
  rocSurface3D: ["ROC surface", "Statistical", "ROC curves of several models side by side."],
  runtimeHeatCity3D: ["Runtime heat city", "Software", "A code city coloured by runtime heat."],
  sankey3D: ["3D Sankey", "Graphs", "Flows between stages, sized by weight."],
  scalarOnMesh3D: ["Scalar on mesh", "Point clouds and meshes", "Values painted over a mesh."],
  sceneGraphViewer: ["Scene graph viewer", "Point clouds and meshes", "Nodes of a scene and their parents."],
  seismic3D: ["Seismic events", "Science", "Events by place, depth and magnitude."],
  slicePlanes3D: ["Slice planes", "Volume", "Three planes cut through a volume."],
  sliceStream3D: ["Slice streamlines", "Fields", "Streamlines on planes through a vector field."],
  smithSphere: ["Smith sphere", "Coordinates and multivariate", "Impedances on the sphere form of the Smith chart."],
  spaceTimeCube3D: ["Space-time cube", "Geo", "Tracks over a map with time as height."],
  spherical3D: ["Spherical coordinates", "Coordinates and multivariate", "Points given by two angles and a radius."],
  spline3D: ["3D spline", "Lines", "A smooth curve through the points."],
  splomCube: ["Scatter matrix cubes", "Points", "Small cubes for each set of three dimensions."],
  starMap3D: ["Star map", "Science", "Stars sized by magnitude, with names."],
  stem3D: ["3D stem", "Points", "Points on stems from a base plane."],
  step3D: ["3D step line", "Lines", "Lines that move in steps."],
  storyTour3D: ["Story tour", "Composition", "Guided steps with text, camera moves and selection."],
  streamline3D: ["3D streamlines", "Fields", "Paths that follow a vector field."],
  streamribbon3D: ["Streamribbons", "Fields", "Streamlines as twisting ribbons."],
  streamtube3D: ["Streamtubes", "Fields", "Streamlines as tubes."],
  subsurface3D: ["Subsurface wells", "Geo", "Rock units along wells."],
  sunburst3D: ["3D sunburst", "Hierarchy", "A tree as raised rings."],
  sunburstNetwork3D: ["Sunburst network", "Graphs", "A ring of groups with links across the middle."],
  surface3D: ["3D surface", "Surfaces", "A height grid as a surface, with live rows."],
  temporalGraph3D: ["Temporal graph", "Graphs", "A graph up to a chosen time."],
  tensorEllipsoid3D: ["Tensor ellipsoids", "Fields", "A symmetric tensor at each point as an ellipsoid."],
  ternaryPrism3D: ["Ternary prism", "Coordinates and multivariate", "Three shares on a triangle and a value as height."],
  terrain3D: ["3D terrain", "Geo", "Height data as land, with an optional water level."],
  text3D: ["3D text", "Annotation and images", "Labels in space that do not cover each other."],
  tiledTerrain3D: ["Tiled terrain", "Geo", "Terrain delivered in tiles."],
  timeline3D: ["3D timeline", "Time and finance", "Events on lanes along a time axis."],
  traceSequence3D: ["Trace sequence", "Software", "Spans of a trace by service and time."],
  trajectory3D: ["Trajectory", "Geo", "A moving position along each track."],
  tree3D: ["3D tree", "Hierarchy", "A tree from parent links."],
  treemap3D: ["3D treemap", "Hierarchy", "Nested areas raised by depth."],
  tricontour3D: ["Triangulated contours", "Contours", "Contour lines over scattered points."],
  tricontourf3D: ["Filled triangulated contours", "Contours", "Contour bands over scattered points."],
  trips3D: ["Trips", "Geo", "Moving trails along paths."],
  trisurf3D: ["Triangulated surface", "Surfaces", "A surface over scattered points."],
  tube3D: ["3D tube", "Lines", "Lines drawn as tubes."],
  vectorField3D: ["Vector field", "Science", "Moving traces in a vector field."],
  violin3D: ["3D violin", "Statistical", "The density of each group as a solid."],
  volSurface3D: ["Volatility surface", "Time and finance", "Implied volatility over strike and expiry."],
  volume3D: ["Volume rendering", "Volume", "A volume drawn by ray marching."],
  voronoi3D: ["3D Voronoi", "Annotation and images", "Cells around sites, raised by value."],
  voxel3D: ["Voxels", "Volume", "The cells of a volume above a threshold."],
  waterfall3D: ["3D waterfall chart", "Time and finance", "Gains, losses and totals in order."],
  waterfallSpectrum3D: ["Waterfall spectrum", "Lines", "Spectra over time."],
  windGlobe3D: ["Wind globe", "Science", "Wind moving over a globe."],
  wireOverlay: ["Wire overlay", "Point clouds and meshes", "A mesh with its edges drawn."],
  wireframe3D: ["3D wireframe", "Surfaces", "A height grid as lines."],
  wordCloud3D: ["3D word cloud", "Annotation and images", "Words on a sphere, sized by weight."],
  yieldCurve3D: ["Yield curve", "Time and finance", "Yields over maturity and date."],
};
export const items = Object.entries(ABOUT).map(([id, [title, group, summary]]) => ({ id, name: id, title, group, summary, keywords: [id, "3d", group.toLowerCase()], href: `#/plots/${id}` }));

const KNOBS = {
  scatter3D: ["point-size"], bubble3D: ["bubble-max-size"], line3D: ["line-width", "point-size"], parametricCurve3D: ["line-width"], bar3D: ["bar-ratio", "ambient"],
};
const TOKENS = { scatter3D: ["gloss", "floor-glow", "cloud-point-size", "cloud-color", "cloud-fog", "cloud-depth-shade"], bubble3D: ["gloss", "floor-glow"], bar3D: ["gloss", "floor-glow"] };
const LIVE = {
  scatter3D: "plot.appendData({ x: 2, y: 1, z: 4 });", bubble3D: "plot.appendData({ x: 2, y: 1, z: 4, value: 8 });",
  line3D: 'plot.appendData({ x: 11, y: 0, z: 1, series: "a" });', parametricCurve3D: 'plot.appendData({ id: "helix", to: Math.PI * 10 });',
  bar3D: 'plot.appendData({ x: "Q1", z: "North", series: "2026", value: 12 });',
};
const SAMPLE = {
  scatter3D: "[{ x: 1, y: 2, z: 3 }, { x: 2, y: 1, z: 4 }]", bubble3D: "[{ x: 1, y: 2, z: 3, value: 10 }]",
  line3D: '[{ x: 0, y: 0, z: 0, series: "a" }, { x: 1, y: 2, z: 1, series: "a" }]',
  parametricCurve3D: '{ id: "helix", from: 0, to: 25, fn: (t) => [Math.cos(t), t / 8, Math.sin(t)] }',
  bar3D: '[{ x: "Q1", z: "North", value: 8 }, { x: "Q2", z: "North", value: 11 }]',
};
const source = (id, extra = "") => `import { ${id} } from "${PACKAGE}/${id}";\nimport "${PACKAGE}/style.css";\n\nconst plot = ${id}(element, {\n  data: ${SAMPLE[id]},${extra}\n});`;

function code(id, values) {
  const style = KNOBS[id].filter((name) => values[name] !== undefined).map((name) => `"${name}": ${values[name]}`);
  const extra = [values.theme ? `\n  theme: "${values.theme}",` : "", values.mode ? `\n  mode: "${values.mode}",` : "", style.length ? `\n  style: { ${style.join(", ")} },` : ""].join("");
  return source(id, extra);
}
const draw = (id, host, options) => mountPlot(id, host, options).destroy;

const knot = (count) => {
  const random = prng(3);
  const x = new Float32Array(count), y = new Float32Array(count), z = new Float32Array(count);
  const noise = () => (random() + random() + random() - 1.5) * 0.18;
  for (let i = 0; i < count; i++) {
    const t = random() * Math.PI * 2, r = 3 + Math.cos(2 * t);
    x[i] = r * Math.cos(3 * t) + noise();
    y[i] = Math.sin(2 * t) * 1.6 + noise();
    z[i] = r * Math.sin(3 * t) + noise();
  }
  return { x, y, z };
};

const LARGE = {
  title: "Very large data from typed arrays",
  text: "`setArrays` takes one array per axis instead of one object per point. Each point takes 8 bytes of graphics memory. While the camera moves a sample is drawn. Hover reads a sample, and selection and `appendData` need rows.",
  code: `const plot = scatter3D(element, { table: false });\n\nplot.setArrays({ x, y, z }); // Float32Array or any array of numbers\nplot.setArrays({ x, y, z, series }); // series: index of each point`,
  render(host) {
    const { plot, destroy } = mountPlot("scatter3D", host, { data: [], table: false });
    plot.setArrays(knot(500_000));
    return destroy;
  },
};

const related = (item) => items.filter((other) => other.id !== item.id && other.group === item.group).map((other) => ({ title: other.title, href: other.href }));

function page(item) {
  const id = item.id;
  if (CATALOG[id]) return entryPage(item, related(item));
  return {
    knobs: [
      { name: "theme", kind: "choice", choices: ["light", "dark", "high-contrast"] },
      ...(id === "bar3D" ? [{ name: "mode", kind: "choice", choices: ["grouped", "stacked", "percent"] }] : []),
      ...KNOBS[id].map((name) => ({ name, kind: "number" })),
    ],
    code: (values) => code(id, values),
    render(host, values) {
      const style = Object.fromEntries(KNOBS[id].filter((name) => values[name] !== undefined).map((name) => [name, values[name]]));
      return draw(id, host, { style, ...(values.theme ? { theme: values.theme } : {}), ...(values.mode ? { mode: values.mode } : {}) });
    },
    install: [
      { label: "This plot only", code: `import { ${id} } from "${PACKAGE}/${id}";\nimport "${PACKAGE}/style.css";` },
      { label: "All plots", code: `import { ${id} } from "${PACKAGE}";\nimport "${PACKAGE}/style.css";` },
    ],
    usage: { title: "Add data and clean up", text: "Changes are queued and drawn once per frame.", code: `${source(id)}\n\n${LIVE[id]}\n\n// when the view goes away\nplot.destroy();` },
    variants: id === "scatter3D" ? [{ ...LARGE, text: rich(LARGE.text) }] : [],
    api: [{ title: "Options", rows: OPTIONS[id].map(rich.row) }, { title: "Methods", rows: METHODS[id].map(rich.row) }, { title: "Events", rows: EVENTS.map(rich.row) }],
    tokens: () => ["background", "foreground", "series-1", "series-2", "grid-color", "axis-color", ...KNOBS[id], ...(TOKENS[id] ?? [])].map((name) => ({ name: `--v3d-${name}`, text: VARS[name].help })),
    themingText: "Set these variables on the container or any parent, then call `restyle()`. A value of “not set” means the theme decides.",
    a11y: {
      text: "The plot takes keyboard focus, announces changes to screen readers and has a data table with exact values. The wheel zooms only with Ctrl or while the plot has focus, so the page still scrolls.",
      keys: [["Arrow keys", "Orbit"], ["+ and -", "Zoom"], ["[ and ]", "Step through the data"], ["Enter", "Select"], ["Escape", "Clear the selection"], ["0 or double click", "Reset the view"]],
    },
    related: related(item),
  };
}

/** The large plot on the start page, with a switch for live data. */
function bench() {
  const node = h("div", { class: "v3d-hero" });
  const host = h("div");
  const count = h("p", { role: "status" });
  const button = h("button", { type: "button", class: "dk-btn", "aria-pressed": "false" }, "Start live data");
  node.append(host, h("div", { class: "v3d-hero__bar" }, button, count));
  const { plot, destroy } = mountPlot("scatter3D", host, { height: 420, data: points(1500), labels: ["length", "height", "depth"], live: { maxPoints: 5000 } });
  plot.on("datacommit", ({ total }) => (count.textContent = `${total.toLocaleString("en")} points`));
  count.textContent = "1,500 points";
  let timer = 0;
  let seed = 10;
  const stop = () => { clearInterval(timer); timer = 0; button.textContent = "Start live data"; button.setAttribute("aria-pressed", "false"); };
  button.addEventListener("click", () => {
    if (timer) return stop();
    button.textContent = "Stop live data";
    button.setAttribute("aria-pressed", "true");
    timer = setInterval(() => plot.appendData(points(30, (seed += 1)).map(({ id, ...row }) => row)), 100);
  });
  return { node, destroy() { stop(); destroy(); } };
}

export const content = {
  path: "plots",
  plugin,
  noun: { one: "plot", many: "plots" },
  tagline: "3D plots on canvas",
  items,
  mount: (item, host, { compact = false } = {}) => draw(item.id, host, { height: compact ? 190 : 360, table: !compact }),
  page,
  // The start page shows `bench` instead of an editable call; the kit still asks for one.
  calls: [{ name: "scatter3D", args: [], mount: () => ({ destroy() {} }) }],
  guides,
  releases: () => meta.releases.map(({ version, date, parts }) => ({
    version, date, intro: [], groups: [],
    parts: parts.map((part) => ({ ...part, intro: part.intro ? rich(part.intro) : [], groups: part.groups.map((group) => ({ title: group.title, items: group.items.map(rich) })) })),
  })),
  claim: `3D plots on canvas in plain TypeScript. Version ${meta.version}, an early release.`,
  install: `npm install ${PACKAGE}`,
  benchTitle: "Drag to turn it",
  bench,
  galleryTitle: "All of them, drawn live",
  colourText: "One colour goes in and the components follow, including the first series of every plot.",
  usage: { title: "Use it", text: "Install the package, import a plot and its stylesheet, and give it an element.", code: source("scatter3D") },
  facts: [
    { label: "Plots", value: String(Object.keys(PLOTS).length), source: "all still partial" },
    { label: "Runtime dependencies", value: "0", source: "checked by the audit on every test run" },
    { label: "Largest single plot", value: `${meta.largestKb} kB`, source: "gzip, from scripts/size.mjs" },
  ],
  sister: { title: "Vanilla Charts", text: "2D charts on canvas." },
};
