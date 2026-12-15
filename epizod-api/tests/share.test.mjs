import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import worker from "../dist/server/index.js";

const pagesBase = "https://imeanmusiccc.github.io/episode/epizod-api/";
const primary = "https://epizod-matvey-cinema.greenabbey4.chatgpt.site";

function card(html) {
  // Read only what a link unfurler sees, before any JavaScript or redirect.
  const head = html.split(/<\/head>|<script|<meta http-equiv="refresh"/i)[0];
  const tags = Object.fromEntries(
    Array.from(
      head.matchAll(/<meta\s+(?:name|property)="([^"]+)"\s+content="([^"]+)"/g),
      (m) => [m[1], m[2]],
    ),
  );
  assert.equal(tags["og:site_name"], "Эпизод");
  assert.equal(tags["og:type"], "website");
  assert.match(tags["og:title"], /Эпизод/);
  assert.ok(tags["og:description"]);
  assert.ok(tags["og:image:alt"]);
  assert.ok(tags["og:image"].startsWith(pagesBase + "social/"));
  assert.equal(tags["og:image:type"], "image/jpeg");
  assert.equal(tags["og:image:width"], "1200");
  assert.equal(tags["og:image:height"], "630");
  assert.equal(tags["og:image:secure_url"], tags["og:image"]);
  assert.equal(tags["twitter:card"], "summary_large_image");
  for (const field of ["title", "description", "image", "image:alt"])
    assert.equal(tags["twitter:" + field], tags["og:" + field]);
  return tags["og:image"];
}

test("A signed-out crawler sees the same link preview on all entry pages", async () => {
  const covers = new Set();
  for (const path of [
    "/",
    "/?v=2",
    "/register?start=1",
    "/login",
    "/?guest=1",
    "/?welcome=1",
  ]) {
    for (const method of ["HEAD", "GET"]) {
      const r = await worker.fetch(
        new Request(primary + path, {
          method,
          headers: { "User-Agent": "TelegramBot (like TwitterBot)" },
        }),
        {},
      );
      assert.equal(r.status, 200);
      assert.match(r.headers.get("content-type"), /^text\/html/);
      assert.ok(!r.headers.has("set-cookie"));
      if (method === "HEAD") assert.equal(r.body, null);
      else covers.add(card(await r.text()));
    }
  }
  // The static entry page exists in the GitHub Pages distribution only.
  const entry = new URL("../index.html", import.meta.url);
  if (existsSync(entry)) {
    const html = readFileSync(entry, "utf8");
    covers.add(card(html));
    const signup = primary + "/register?start=1";
    assert.ok(html.includes('window.location.replace("' + signup + '")'));
    assert.ok(html.includes('href="' + signup + '"'));
    assert.doesNotMatch(html, /http-equiv="refresh"/i);
  }
  assert.equal(covers.size, 1);
  const filename = [...covers][0].slice(pagesBase.length);
  assert.match(filename, /^social\/epizod-[0-9a-f]{10}\.jpg$/);
  const jpg = readFileSync(new URL("../" + filename, import.meta.url));
  const digest = createHash("sha256").update(jpg).digest("hex").slice(0, 10);
  assert.equal(filename, "social/epizod-" + digest + ".jpg");
  assert.equal(jpg.readUInt16BE(0), 0xffd8);
  const frame = jpg.indexOf(Buffer.from([0xff, 0xc0]));
  assert.ok(frame > 0);
  assert.equal(jpg.readUInt16BE(frame + 5), 630);
  assert.equal(jpg.readUInt16BE(frame + 7), 1200);
});
