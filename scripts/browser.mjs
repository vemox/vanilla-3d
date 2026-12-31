/** Minimal headless Chrome driver over the DevTools protocol, with Node built-ins only. */
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };

export async function open({ scheme = "dark", dpr = 1, width = 900, height = 560 } = {}) {
  const server = createServer((req, res) => {
    const path = join(root, normalize(decodeURIComponent(req.url.split("?")[0])));
    try {
      const body = readFileSync(path);
      res.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream" });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const profile = mkdtempSync(join(tmpdir(), "v3d-chrome-"));
  const chrome = spawn(process.env.CHROME ?? "google-chrome", [
    "--headless=new", "--disable-background-networking", "--disable-component-update", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-sandbox",
    "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--hide-scrollbars", "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });
  const endpoint = await new Promise((resolve, reject) => {
    let text = "";
    const timer = setTimeout(() => reject(new Error(`Chrome did not start: ${text.slice(-500)}`)), 20_000);
    chrome.stderr.on("data", (d) => {
      text += d;
      const found = /DevTools listening on (ws:\S+)/.exec(text);
      if (found) { clearTimeout(timer); resolve(found[1]); }
    });
  });
  const ws = new WebSocket(endpoint);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const waiting = new Map();
  const errors = [];
  ws.onmessage = (event) => {
    const m = JSON.parse(event.data);
    if (m.id) {
      const [resolve, reject] = waiting.get(m.id);
      waiting.delete(m.id);
      m.error ? reject(new Error(m.error.message)) : resolve(m.result);
    } else if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description);
    else if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error")
      errors.push(m.params.args.map((a) => a.description ?? a.value).join(" "));
  };
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      waiting.set(++id, [resolve, reject]);
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const page = (method, params) => send(method, params, sessionId);
  await page("Runtime.enable");
  await page("Page.enable");
  await page("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: dpr, mobile: false });
  await page("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: scheme }] });

  const evaluate = async (expression) => {
    const r = await page("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  return {
    errors,
    evaluate,
    page,
    async goto(path) {
      await page("Page.navigate", { url: `http://127.0.0.1:${server.address().port}/${path}` });
      for (let i = 0; i < 200; i++) {
        if (await evaluate("window.ready === true").catch(() => false)) return;
        await new Promise((r) => setTimeout(r, 50));
      }
      throw new Error(`${path} never became ready: ${errors.join("\n")}`);
    },
    async screenshot() {
      return Buffer.from((await page("Page.captureScreenshot", { format: "png" })).data, "base64");
    },
    async close() {
      ws.close();
      chrome.kill();
      await new Promise((r) => chrome.once("exit", r));
      server.close();
      try {
        rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
      } catch {
        // Chrome's helpers may still be writing; the system clears the temp folder.
      }
    },
  };
}
