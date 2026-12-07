// Serves the Expo web export (dist/) and forwards /api/* to the Stoq web app, so the web preview
// is same origin. Usage: STOQ_API=http://localhost:3472 PORT=8090 node tools/preview-server.mjs
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const API = process.env.STOQ_API ?? "http://localhost:3472";
const PORT = Number(process.env.PORT ?? 8090);
const ROOT = join(process.cwd(), "dist");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webp": "image/webp", ".json": "application/json", ".ttf": "font/ttf", ".svg": "image/svg+xml", ".ico": "image/x-icon" };

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  if (url.pathname.startsWith("/api/")) {
    try {
      const r = await fetch(API + url.pathname + url.search, { method: req.method, headers: { accept: "application/json", "content-type": req.headers["content-type"] ?? "application/json" }, body: req.method === "GET" || req.method === "HEAD" ? undefined : req });
      res.writeHead(r.status, { "content-type": r.headers.get("content-type") ?? "application/json" });
      res.end(Buffer.from(await r.arrayBuffer()));
    } catch { res.writeHead(502, { "content-type": "application/json" }); res.end('{"ok":false}'); }
    return;
  }
  let p = normalize(join(ROOT, decodeURIComponent(url.pathname)));
  if (!p.startsWith(ROOT) || !existsSync(p) || statSync(p).isDirectory()) p = join(ROOT, "index.html");
  res.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" });
  createReadStream(p).pipe(res);
}).listen(PORT, () => console.log(`preview on http://localhost:${PORT} -> ${API}`));
