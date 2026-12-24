// Made by Farbod Yekta.
import http from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { analyzeProduct, compareProducts } from "../web/js/engine.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");

export function loadDatabase(dir) {
  return JSON.parse(readFileSync(path.join(dir || path.join(root, "data"), "nutrition.json"), "utf8"));
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

function sendJSON(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(body));
}

function readBody(req, maxBytes = 256 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let len = 0;
    req.on("data", (c) => {
      len += c.length;
      if (len > maxBytes) { req.destroy(); reject(new Error("Payload too large")); return; }
      chunks.push(c);
    });
    req.on("end", () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")); }
      catch { reject(new Error("Invalid JSON body")); }
    });
    req.on("error", reject);
  });
}

export function createServer(options = {}) {
  const db = options.db || loadDatabase(options.dataDir);
  const webDir = options.webDir || path.join(root, "web");

  return http.createServer(async (req, res) => {
    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET, POST, OPTIONS",
        "access-control-allow-headers": "content-type",
      });
      res.end();
      return;
    }

    const url = new URL(req.url || "/", "http://localhost");
    const pathname = url.pathname;

    try {
      if (req.method === "GET" && pathname === "/api/health") {
        return sendJSON(res, 200, {
          ok: true,
          service: "nutrition-label-xray",
          version: db.version,
          additives: db.additives.length,
          sugarAliases: db.sugarAliases.length,
          presets: db.presets.length,
        });
      }
      if (req.method === "GET" && pathname === "/api/presets") {
        return sendJSON(res, 200, { presets: db.presets });
      }
      if (req.method === "GET" && pathname === "/api/additives") {
        const cat = url.searchParams.get("category");
        const q = (url.searchParams.get("q") || "").toLowerCase();
        let list = db.additives;
        if (cat) list = list.filter((a) => a.category === cat);
        if (q) list = list.filter((a) => a.name.toLowerCase().includes(q) || a.why.toLowerCase().includes(q));
        return sendJSON(res, 200, { total: list.length, additives: list });
      }
      if (req.method === "GET" && pathname === "/api/sugar-aliases") {
        return sendJSON(res, 200, { total: db.sugarAliases.length, sugarAliases: db.sugarAliases });
      }
      if (req.method === "POST" && pathname === "/api/analyze") {
        const body = await readBody(req);
        if (!body || typeof body.ingredients !== "string") {
          return sendJSON(res, 400, { error: "Body must include an ingredients string." });
        }
        return sendJSON(res, 200, analyzeProduct(body, db));
      }
      if (req.method === "POST" && pathname === "/api/compare") {
        const body = await readBody(req);
        if (!body || !body.productA || !body.productB) {
          return sendJSON(res, 400, { error: "Body must include productA and productB." });
        }
        return sendJSON(res, 200, compareProducts(body.productA, body.productB, db));
      }
      if (pathname.startsWith("/api/")) {
        return sendJSON(res, 404, { error: "API route not found" });
      }

      let rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
      const safePath = path.resolve(webDir, rel);
      if (!safePath.startsWith(path.resolve(webDir))) {
        res.writeHead(403); res.end("Forbidden"); return;
      }
      if (existsSync(safePath) && statSync(safePath).isFile()) {
        const ext = path.extname(safePath).toLowerCase();
        res.writeHead(200, { "content-type": MIME[ext] || "application/octet-stream" });
        res.end(readFileSync(safePath));
        return;
      }
      res.writeHead(404); res.end("Not Found");
    } catch (err) {
      return sendJSON(res, 400, { error: err.message || "Bad Request" });
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3082);
  createServer().listen(port, "127.0.0.1", () => {
    console.log("NutritionLabel X-Ray running on http://127.0.0.1:" + port);
  });
}
