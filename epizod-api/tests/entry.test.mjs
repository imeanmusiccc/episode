import test from "node:test";
import assert from "node:assert/strict";
import { previewDatabase } from "../scripts/preview-db.mjs";
import worker from "../dist/server/index.js";

function portal() {
  const env = { EP_PASSWORD_KEY: crypto.randomUUID(), DB: previewDatabase() };
  let cookie = "";
  return async (path, body = null, headers = {}) => {
    const url = new URL(path, "https://ep.test");
    const result = await worker.fetch(
      new Request(url, {
        method: body ? "POST" : "GET",
        headers: {
          cookie,
          ...(body ? { "Content-Type": "application/json" } : {}),
          ...headers,
        },
        body: body ? JSON.stringify(body) : undefined,
      }),
      env,
    );
    assert.equal(result.status, 200, path);
    if (result.headers.has("set-cookie"))
      cookie = result.headers.get("set-cookie").split(";")[0];
    return result;
  };
}
async function registration(response, active = false) {
  assert.equal(response.headers.get("cache-control"), "no-store");
  const html = await response.text();
  assert.match(html, /<h1>Создать аккаунт<\/h1>/);
  assert.match(html, /href="\/\?guest=1#catalog"/);
  assert.match(html, /\/access.js\?v=/);
  assert.equal(html.includes("data-signed-in"), active);
  assert.doesNotMatch(html, /\/epizod.js\?v=/);
}
async function app(response) {
  const html = await response.text();
  assert.match(html, /\/epizod.js\?v=/);
  assert.doesNotMatch(html, /\/access.js\?v=/);
}
test("Visitors start on registration. Guest catalog and sign-in callbacks bypass it", async () => {
  const visit = portal();
  for (const path of [
    "/",
    "/?utm_source=github",
    "/index.html",
    "/register",
    "/register?start=1",
  ])
    await registration(await visit(path));
  await registration(
    await visit("/", null, { cookie: "__Host-ep-session=" + "b".repeat(64) }),
  );
  await app(await visit("/?guest=1#catalog"));
  await app(await visit("/?welcome=1"));
});
test("Explicit registration stays open for existing sessions without logging them out", async () => {
  const visit = portal();
  const user = {
    method: "nick",
    handle: "account_check",
    password: crypto.randomUUID(),
  };
  const data = await (await visit("/api/auth/register", user)).json();
  assert.equal(data.code.length, 32);
  await app(await visit("/?welcome=1"));
  const profile = await (await visit("/api/profile")).json();
  assert.equal(profile.library.introSeen, false);
  await app(await visit("/"));
  await registration(await visit("/register?start=1"), true);
  assert.equal(
    (await (await visit("/api/profile")).json()).owner,
    profile.owner,
  );
  await visit("/api/auth/logout", {});
  await registration(await visit("/"));
  await visit("/api/auth/login", user);
  await app(await visit("/"));
});
test("An authenticated ChatGPT visitor can use the dedicated link and can resume through the homepage", async () => {
  const visit = portal();
  const headers = { "oai-authenticated-user-id": "qa-platform-account" };
  await registration(await visit("/register", null, headers), true);
  await app(await visit("/", null, headers));
});
