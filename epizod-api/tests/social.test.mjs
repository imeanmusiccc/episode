import { test } from "node:test";
import assert from "node:assert/strict";
import { previewDatabase } from "../scripts/preview-db.mjs";
import worker from "../dist/server/index.js";
function session(env, owner) {
  let cookie = "";
  const call = async (path, body, status = 200) => {
    const res = await worker.fetch(
      new Request("https://ep.test/api/" + path, {
        method: !body ? "GET" : path === "profile" ? "PUT" : "POST",
        headers: {
          cookie,
          "Content-Type": "application/json",
          ...(owner ? { "oai-authenticated-user-id": owner } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      }),
      env,
    );
    if (res.headers.get("set-cookie"))
      cookie = res.headers.get("set-cookie").split(";")[0];
    const data = await res.json();
    assert.equal(res.status, status, path + " " + (data.error || ""));
    if (path.startsWith("social") || path.startsWith("community"))
      assert.doesNotMatch(
        JSON.stringify(data),
        /secret|private|digest|verifier/,
      );
    return data;
  };
  return call;
}
test("A recovery code is single-use, invalidates old sessions and cannot be reused after rotation", async () => {
  const env = { EP_PASSWORD_KEY: crypto.randomUUID(), DB: previewDatabase() },
    a = session(env),
    b = session(env);
  const user = {
    method: "nick",
    handle: "Сериал_7",
    password: crypto.randomUUID(),
  };
  const first = await a("auth/register", user);
  assert.match(first.code, /^[a-f0-9]{32}$/);
  const orig = await a("profile");
  await a("auth/rotate", {}, 401);
  const fresh = await a("auth/rotate", { password: user.password });
  const next = { ...user, password: crypto.randomUUID() };
  await b("auth/recover", { ...next, code: first.code }, 401);
  const replacement = await b("auth/recover", { ...next, code: fresh.code });
  assert.notEqual(replacement.code, fresh.code);
  await a("profile", null, 401);
  await b("auth/recover", { ...next, code: fresh.code }, 401);
  await b("auth/login", user, 401);
  await b("auth/login", next);
  assert.equal((await b("profile")).owner, orig.owner);
});
async function publish(call, alias) {
  const data = await call("profile"),
    l = data.library;
  l.community = {
    visible: true,
    alias,
    ratings: true,
    bio: "Спойлеры прячу",
    shareFavorites: true,
  };
  l.diary = [{ text: "private", day: "2026-02-01" }];
  l.topFour = ["tt0098936", "tt14452776"];
  l.rev = {
    tt0098936: { t: "Впечатляет", hide: true, published: true },
    tt5753856: { t: "secret" },
  };
  l.lists = [
    {
      name: "Кино",
      items: ["tt0098936"],
      published: true,
      publicKey: "d".repeat(32),
    },
  ];
  l.rate = { tt0098936: 8, tt14452776: 9, tt0098936_1_2: 9 };
  async function save() {
    const out = await call("profile", data);
    data.revision = out.revision;
    return out.publicId;
  }
  return { id: await save(), l, save };
}
test("Following, feed filtering, thread visibility and moderation work across separate profiles", async () => {
  const env = { EP_PASSWORD_KEY: crypto.randomUUID(), DB: previewDatabase() },
    a = session(env, "private-a"),
    b = session(env, "private-b"),
    c = session(env, "private-c"),
    guest = session(env);
  const A = await publish(a, "Режиссёр"),
    B = await publish(b, "Зритель"),
    author = A.id,
    item = "tt0098936";
  const profile = await guest("community?id=" + author);
  assert.deepEqual(profile.favorite, A.l.topFour);
  const pub = await guest("social?action=feed");
  assert.equal(pub.entries.length, 6);
  assert.equal(
    (await b("social?action=feed&mode=following")).entries.length,
    0,
  );
  const follow = { action: "follow", author, on: true };
  await guest("social", follow, 401);
  await c("profile");
  await c("social", follow, 403);
  await a("social", follow, 400);
  assert.equal((await b("social", follow)).followers, 1);
  assert.equal((await b("social", follow)).followers, 1);
  assert.equal(
    (await a("social?action=followers&author=" + author)).entries[0].id,
    B.id,
  );
  assert.equal(
    (await b("social?action=feed&mode=following")).entries.length,
    3,
  );
  const like = { action: "heart", author, item, on: true };
  await b("social", { ...like, item: "tt5753856" }, 404);
  assert.equal((await b("social", like)).hearts, 1);
  assert.equal((await b("social", like)).hearts, 1);
  assert.equal(
    (await b("social", { ...like, item: "d".repeat(32) })).hearts,
    1,
  );
  assert.equal((await b("social?action=feed&mode=liked")).entries.length, 2);
  const post = await b("social", {
    author,
    item,
    action: "comment",
    text: "Осторожно",
    spoiler: true,
  });
  assert.equal(post.entries[0].hide, 1);
  assert.equal(post.entries[0].name, "Зритель");
  const notices = await a("social?action=feed&mode=alerts");
  assert.deepEqual(notices.entries.map((e) => e.kind).sort(), [
    "comment",
    "follow",
    "heart",
    "heart",
  ]);
  assert.equal(notices.entries.find((e) => e.listName).listName, "Кино");
  assert.equal(
    (await guest("social?action=feed&mode=alerts")).entries.length,
    0,
  );
  assert.equal((await b("social?action=feed&mode=alerts")).entries.length, 0);
  const remove = {
    action: "remove",
    author,
    item,
    comment: post.entries[0].comment,
  };
  await publish(c, "Сосед");
  await c("social", remove, 403);
  assert.equal((await a("social", remove)).entries.length, 0);
  A.l.rev[item].published = false;
  await A.save();
  await guest(
    "social?action=thread&author=" + author + "&item=" + item,
    null,
    404,
  );
  assert.equal((await b("social?action=feed&mode=liked")).entries.length, 1);
  assert.equal((await a("social?action=feed&mode=alerts")).entries.length, 2);
  A.l.community.visible = false;
  await A.save();
  assert.equal(
    (await b("social?action=feed&mode=following")).entries.length,
    0,
  );
  assert.equal((await b("social?action=stats&author=" + B.id)).following, 0);
});

test("Nickname accounts can choose discoverability. Ratings and watch history are private by default.", async () => {
  const env = { EP_PASSWORD_KEY: crypto.randomUUID(), DB: previewDatabase() },
    privateCall = session(env),
    optIn = session(env),
    reader = session(env);
  const user = {
    method: "nick",
    handle: "Monica",
    password: crypto.randomUUID(),
  };
  await privateCall("auth/register", user);
  assert.equal((await privateCall("profile")).publicId, null);
  await optIn("auth/register", {
    ...user,
    handle: "Cooper",
    discoverable: true,
  });
  const state = await optIn("profile");
  assert.ok(state.publicId);
  state.library.seen = ["tt0098936"];
  state.library.rate = { tt0098936: 8 };
  await optIn("profile", state);
  const view = await reader("community?id=" + state.publicId);
  assert.equal(view.name, "Cooper");
  assert.deepEqual(view.ratings, {});
  assert.equal(view.seen, undefined);
  assert.deepEqual((await reader("social?action=feed")).entries, []);
});

test("Audience histogram includes only published votes and updates after a rating is hidden", async () => {
  const env = { EP_PASSWORD_KEY: crypto.randomUUID(), DB: previewDatabase() },
    a = session(env, "first"),
    b = session(env, "second"),
    publicRead = session(env);
  const A = await publish(a, "A");
  await publish(b, "B");
  const summary = async () =>
    (await publicRead("community?show=tt0098936&summary=1")).stats;
  assert.deepEqual((await summary()).counts, [0, 0, 0, 0, 0, 0, 0, 2, 0, 0]);
  A.l.community.ratings = false;
  await A.save();
  assert.equal((await summary()).counts[7], 1);
});

test("Discovery feed excludes my activity and applies content filters with each mode", async () => {
  const env = { EP_PASSWORD_KEY: crypto.randomUUID(), DB: previewDatabase() },
    a = session(env, "private-a"),
    b = session(env, "private-b"),
    guest = session(env);
  const own = await publish(a, "Мой профиль"),
    other = await publish(b, "Сосед");
  const feed = async (call, mode, kind = "") =>
    (await call("social?action=feed&mode=" + mode + "&kind=" + kind)).entries;
  assert.equal((await feed(guest, "new")).length, 6);
  assert.ok((await feed(a, "own")).every((e) => e.id === own.id));
  assert.equal((await feed(a, "own")).length, 3);
  await a("social", { action: "follow", author: other.id, on: true });
  for (const mode of ["new", "popular", "following"]) {
    const entries = await feed(a, mode);
    assert.equal(entries.length, 3);
    assert.ok(entries.every((e) => e.id === other.id));
    for (const kind of ["review", "list", "rating"]) {
      const byType = await feed(a, mode, kind + "s");
      assert.equal(byType.length, 1);
      assert.equal(byType[0].kind, kind);
      assert.equal(byType[0].id, other.id);
    }
  }
  await a("social", {
    action: "heart",
    author: other.id,
    item: "tt0098936",
    on: true,
  });
  assert.equal((await feed(a, "liked", "reviews")).length, 1);
  assert.equal((await feed(a, "liked", "lists")).length, 0);
  assert.equal((await feed(a, "reviews")).length, 1);
});
