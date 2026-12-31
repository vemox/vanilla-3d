/** Serves site/dist on http://127.0.0.1:4173 after `npm run site:build`. */
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("dist", import.meta.url));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
createServer((request, response) => {
  const asked = decodeURIComponent(request.url.split("?")[0]);
  // Compare before normalizing: on Windows "/" becomes "\\".
  const path = normalize(asked === "/" ? "/index.html" : asked);
  try {
    const body = readFileSync(join(root, path));
    response.writeHead(200, { "content-type": TYPES[extname(path)] ?? "text/html" }).end(body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(4173, "127.0.0.1", () => console.log("http://127.0.0.1:4173"));
