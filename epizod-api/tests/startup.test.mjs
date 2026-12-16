import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { Script } from "node:vm";
import worker from "../dist/server/index.js";

async function get(path) {
  const res = await worker.fetch(new Request("https://ep.test" + path), {});
  assert.equal(res.status, 200, path);
  return res;
}
test("Each entry page serves a fresh document and references versioned files matching its build", async () => {
  for (const path of ["/", "/?guest=1", "/register", "/login", "/forgot"]) {
    const response = await get(path);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const html = await response.text();
    const files = Array.from(
      html.matchAll(/(?:src|href)="([^"]+\.(?:js|css)[^"]*)"/g),
      (m) => m[1],
    );
    assert.ok(files.length >= 2);
    assert.equal(files.filter((f) => f.includes(".js")).length, 1);
    for (const url of files) {
      const asset = await get(url);
      if (url.includes(".js")) assert.equal(asset.headers.get("cache-control"), "no-store");
      const content = await asset.text();
      const hash = createHash("sha256")
        .update(content)
        .digest("hex")
        .slice(0, 16);
      assert.equal(url.split("?v=")[1], hash, url);
      if (url.includes(".js")) new Script(content);
    }
  }
});
test("A cached entry page requesting app.js gets the same complete navigation bundle", async () => {
  const text = await (await get("/app.js")).text();
  assert.ok(text.includes("const navSymbols"));
  assert.ok(text.indexOf("const navSymbols") < text.indexOf("...navSymbols"));
  assert.equal(text, await (await get("/epizod.js")).text());
  assert.ok(text.includes("startPortal();"));
});
