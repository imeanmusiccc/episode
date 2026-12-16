import { createServer } from "node:http";
import { previewDatabase } from "./preview-db.mjs";
import { statSync, readFileSync } from "node:fs";
const photos = new Map();
const env = {
  BUCKET: {
    get: (key) => photos.get(key),
    put: (key, body, options) => photos.set(key, { ...options, body }),
    delete: (key) => photos.delete(key),
  },
  EP_PASSWORD_KEY: crypto.randomUUID(),
  DB: previewDatabase(),
  ASSETS: {
    fetch(request) {
      const path = new URL(request.url).pathname;
      if (!/^\/(art|thumbs)\/tt\d+-[a-f0-9]{8}\.(?:jpg|png|webp)$/.test(path))
        return new Response(null, { status: 404 });
      const bytes = readFileSync(
        new URL("../dist/client" + path, import.meta.url),
      );
      return new Response(bytes, {
        headers: {
          "Content-Type":
            "image/" + (path.endsWith(".jpg") ? "jpeg" : path.split(".").pop()),
        },
      });
    },
  },
};
const port =
  Number(
    process.env.PORT || process.argv[process.argv.indexOf("--port") + 1],
  ) || 3000;
const root = new URL("../web/", import.meta.url);
createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    if (
      /^\/[a-z\d_-]+\.(js|css|html|svg)$/i.test(path) &&
      !req.url.includes("?v=") &&
      path != "/brevo.html"
    ) {
      const mime = {
        js: "text/javascript",
        css: "text/css",
        html: "text/html",
        svg: "image/svg+xml",
      };
      res.writeHead(200, {
        "Content-Type": mime[path.split(".").pop()] + "; charset=utf-8",
        "Cache-Control": "no-store",
      });
      return res.end(readFileSync(new URL("." + path, root)));
    }
    const { default: worker } = await import(
      "../dist/server/index.js?" + statSync("dist/server/index.js").mtimeMs
    );
    const body = [];
    for await (const chunk of req) body.push(chunk);
    const url = new URL(req.url, "http://" + req.headers.host);
    const request = new Request(url, {
      method: req.method,
      headers: req.headers,
      body: body.length ? Buffer.concat(body) : undefined,
    });
    const out = await worker.fetch(request, env);
    res.writeHead(out.status, Object.fromEntries(out.headers));
    res.end(Buffer.from(await out.arrayBuffer()));
  } catch (err) {
    console.error(err.message);
    res.end("Preview unavailable");
  }
}).listen(port, "0.0.0.0", () => console.log("Preview port", port));
