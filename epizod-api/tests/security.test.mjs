import { test } from "node:test";
import assert from "node:assert/strict";
import { pbkdf2Sync, randomBytes, randomUUID, createHash } from "node:crypto";
import { previewDatabase } from "../scripts/preview-db.mjs";
import worker from "../dist/server/index.js";

const envForTest = () => ({
  DB: previewDatabase(),
  EP_PASSWORD_KEY: randomUUID(),
});
function client(env) {
  let cookie = "";
  return async (path, body, expected = 200) => {
    const response = await worker.fetch(
      new Request("https://ep.test/api/" + path, {
        method: body ? "POST" : "GET",
        headers: {
          cookie,
          "Content-Type": "application/json",
          Origin: "https://ep.test",
          "Sec-Fetch-Site": "same-origin",
        },
        body: body ? JSON.stringify(body) : undefined,
      }),
      env,
    );
    assert.equal(response.status, expected, path);
    if (response.headers.has("Set-Cookie")) {
      const value = response.headers.get("Set-Cookie");
      assert.match(value, /HttpOnly; Secure; SameSite=Lax/);
      cookie = value.split(";")[0];
    }
    return response.json();
  };
}
const user = () => ({
  method: "nick",
  handle: "sample",
  password: randomUUID(),
});
test("A legacy account signs in and upgrades only after verification, preserving the library", async () => {
  const env = envForTest(),
    call = client(env),
    old = user(),
    owner = "nick:" + randomUUID();
  old.password = randomUUID().slice(0, 12);
  const salt = randomBytes(16).toString("hex");
  const verifier = pbkdf2Sync(
    old.password,
    salt,
    100000,
    32,
    "sha256",
  ).toString("hex");
  await env.DB.prepare(
    "INSERT INTO ep_accounts(id,email,salt,verifier) VALUES (?,?,?,?)",
  )
    .bind(owner, "nick:sample", salt, verifier)
    .run();
  await env.DB.prepare("INSERT INTO profiles(owner,library) VALUES (?,?)")
    .bind(owner, JSON.stringify({ name: "Sample", seen: ["tt0098936"] }))
    .run();
  const stored = () =>
    env.DB.prepare("SELECT verifier FROM ep_accounts WHERE id=?")
      .bind(owner)
      .first().verifier;
  await call("auth/login", user(), 401);
  assert.equal(stored(), verifier);
  await call("auth/login", old);
  assert.match(stored(), /^v2\$600000\$[a-f0-9]{64}$/);
  assert.deepEqual((await call("profile")).library.seen, ["tt0098936"]);
  await client(env)("auth/login", old);
});
test("Password changes require confirmation and revoke old sessions and old recovery code", async () => {
  const env = envForTest(),
    a = client(env),
    b = client(env),
    u = user();
  await a("auth/register", { ...u, password: randomUUID().slice(0, 14) }, 400);
  const first = await a("auth/register", u);
  await b("auth/login", u);
  const nextPassword = randomUUID();
  await a("auth/password", { password: randomUUID(), nextPassword }, 401);
  await b("profile");
  const change = await a("auth/password", {
    password: u.password,
    nextPassword,
  });
  assert.ok(change.code && change.code !== first.code);
  await b("profile", null, 401);
  await a("profile");
  await b("auth/recover", { ...u, code: first.code }, 401);
  await b("auth/login", u, 401);
  await b("auth/login", { ...u, password: nextPassword });
  assert.equal((await a("profile")).owner, (await b("profile")).owner);
});
test("A missing server secret fails closed. Registration and reset share password policy", async (t) => {
  const errors = t.mock.method(console, "error", () => {});
  const env = envForTest(),
    u = user();
  await client({ DB: env.DB })("auth/register", u, 503);
  assert.deepEqual(
    errors.mock.calls.map((c) => c.arguments),
    [["epizod_auth_unavailable"]],
  );
  assert.equal(
    env.DB.prepare("SELECT count(*) AS total FROM ep_accounts").first().total,
    0,
  );
  const token = randomBytes(32).toString("hex");
  const sha = createHash("sha256").update(token).digest("hex");
  const call = client(env);
  await env.DB.prepare(
    "INSERT INTO ep_pending_signup(digest,email,expires) VALUES (?,?,?)",
  )
    .bind(sha, "test@example.com", Date.now() + 60000)
    .run();
  await call("auth/register", { token, name: "Test", password: u.password });
  await env.DB.prepare("UPDATE ep_accounts SET reset_digest=?,reset_until=?")
    .bind(sha, Date.now() + 60000)
    .run();
  await call("mail/reset", { token, password: u.password.slice(0, 10) }, 400);
  const password = randomUUID();
  await call("mail/reset", { token, password });
  await call("profile", null, 401);
  await call("auth/login", { email: "test@example.com", password });
});
test("Security headers cover the app, registration and recovery. No inline scripts needed", async () => {
  for (const path of [
    "/",
    "/?guest=1",
    "/login",
    "/register?start=1",
    "/reset",
    "/forgot",
    "/verify",
  ]) {
    const res = await worker.fetch(
      new Request("https://ep.test" + path),
      envForTest(),
    );
    const policy = res.headers.get("content-security-policy");
    assert.match(policy, /script-src 'self';/);
    assert.match(policy, /frame-ancestors 'none'/);
    assert.equal(res.headers.get("referrer-policy"), "no-referrer");
    assert.doesNotMatch(await res.text(), /<script(?![^>]*\bsrc=)/);
  }
});
test("Quota limits are isolated by action and log only the group name", async (t) => {
  const env = envForTest(),
    logs = [];
  t.mock.method(console, "warn", (s) => logs.push(s));
  const bucket =
    Math.floor(Date.now() / 900000) +
    "." +
    createHash("sha256").update("registration/shared").digest("hex");
  await env.DB.prepare("INSERT INTO ep_auth_limits(bucket,count) VALUES (?,?)")
    .bind(bucket, 50)
    .run();
  const u = user();
  await client(env)("auth/register", u, 429);
  assert.deepEqual(
    logs.map((s) => JSON.parse(s)),
    [{ event: "epizod_rate_limit", group: "registration" }],
  );
  assert.equal(
    env.DB.prepare("SELECT count(*) AS total FROM ep_accounts").first().total,
    0,
  );
});

test("The limited Web Crypto runtime uses a versioned MAC and will not reinterpret it with a different key", async (t) => {
  const limited = (await import("../dist/server/index.js?limited")).default;
  const env = envForTest(),
    u = user();
  const native = crypto.subtle.deriveBits.bind(crypto.subtle);
  t.mock.method(crypto.subtle, "deriveBits", async (algo, key, length) => {
    if (algo.iterations > 100000)
      throw Error("PBKDF2 iteration counts above 100000 are not supported");
    return native(algo, key, length);
  });
  const call = (action, vars) =>
    limited.fetch(
      new Request("https://ep.test/api/auth/" + action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(u),
      }),
      vars,
    );
  assert.equal((await call("register", env)).status, 200);
  assert.match(
    env.DB.prepare("SELECT verifier FROM ep_accounts").first().verifier,
    /^v2\$100000\$/,
  );
  assert.equal((await call("login", env)).status, 200);
  assert.equal(
    (await call("login", { ...env, EP_PASSWORD_KEY: randomUUID() })).status,
    401,
  );
});
test("A session stays bound to its own profile, with writes restricted to same-origin requests", async () => {
  const env = envForTest(),
    a = client(env),
    b = client(env);
  await a("auth/register", user());
  const other = await b("auth/register", { ...user(), handle: "viewer" });
  const profile = await a("profile");
  assert.ok(other.code);
  assert.notEqual((await b("profile")).owner, profile.owner);
  const external = await worker.fetch(
    new Request("https://ep.test/api/profile", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "Sec-Fetch-Site": "cross-site",
      },
      body: JSON.stringify({}),
    }),
    env,
  );
  assert.equal(external.status, 403);
});
