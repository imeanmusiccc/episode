import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { createHash } from "node:crypto";
import worker from "../dist/server/index.js";

const { artwork, catalogIndex, db } = runInNewContext(
  ["data", "catalog-index", "artwork"]
    .map((n) => readFileSync("web/" + n + ".js", "utf8"))
    .join("\n") + ";({artwork,catalogIndex,db})",
);
function imageWidth(bytes) {
  if (bytes.toString("ascii", 0, 4) === "RIFF") {
    const codec = bytes.toString("ascii", 12, 16);
    if (codec === "VP8 ") return bytes.readUInt16LE(26) & 16383;
    if (codec === "VP8X") return 1 + bytes.readUIntLE(24, 3);
  }
  assert.equal(bytes.readUInt16BE(0), 0xffd8);
  for (let n = 2; n < bytes.length - 8; n += 2 + bytes.readUInt16BE(n + 2)) {
    if ([0xffc0, 0xffc1, 0xffc2].includes(bytes.readUInt16BE(n)))
      return bytes.readUInt16BE(n + 7);
  }
  throw Error("Unsupported poster format");
}
test("Each indexed show has a content-addressed poster and a compact image", () => {
  for (const id of [...Object.keys(db), ...catalogIndex.map((a) => a[0])])
    assert.ok(artwork[id], id);
  assert.ok(Object.keys(artwork).length >= 327);
  for (const [id, [file, , width]] of Object.entries(artwork)) {
    const source = readFileSync("dist/client/art/" + file);
    const hash = createHash("sha256").update(source).digest("hex").slice(0, 8);
    assert.equal(file.split(".")[0], id + "-" + hash);
    assert.equal(imageWidth(source), width, file);
    assert.ok(width >= 680, file);
    const thumb = readFileSync(
      "dist/client/thumbs/" + id + "-" + hash + ".webp",
    );
    assert.equal(imageWidth(thumb), 456, file);
  }
});
test("Local files take priority and only matching, known paths can request alternate poster art", async (t) => {
  const [file] = artwork.tt14452776;
  const path = "/art/" + file;
  const ask = (url, env = {}, method = "GET") =>
    worker.fetch(new Request("https://ep.test" + url, { method }), env);
  const mock = t.mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response("origin", { headers: { "Content-Type": "image/jpeg" } }),
  );
  const env = {
    ASSETS: {
      fetch: async () =>
        new Response("local", { headers: { "Content-Type": "image/webp" } }),
    },
  };
  assert.equal(await (await ask(path, env)).text(), "local");
  assert.equal(await (await ask(path, env, "HEAD")).text(), "");
  assert.equal((await ask(path, env, "POST")).status, 405);
  assert.equal((await ask("/art/tt14452776-00000000.jpg")).status, 404);
  assert.equal(mock.mock.callCount(), 0);
  const fallback = await ask(path);
  assert.equal(await fallback.text(), "origin");
  assert.match(fallback.headers.get("Cache-Control"), /immutable/);
  assert.equal(mock.mock.callCount(), 1);
});
