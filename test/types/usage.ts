// Compiled only: a plot handle must be usable as a live sink, with typed rows.
import { fromWebSocket } from "../../src/live/index.ts";
import { scatter3D } from "../../src/plots/scatter3D.ts";

const plot = scatter3D(document.body);
fromWebSocket(plot, "wss://example.invalid", { parse: (m) => JSON.parse(String(m)), overflow: "drop-oldest" });
plot.on("streamstatus", (status) => status.toUpperCase());
// @ts-expect-error rows must be points
fromWebSocket(plot, "wss://example.invalid", { parse: () => 5 });
