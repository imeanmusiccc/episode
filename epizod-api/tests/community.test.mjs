import { test } from "node:test";
import assert from "node:assert/strict";
import { previewDatabase } from "../scripts/preview-db.mjs";
import worker from "../dist/server/index.js";
const key = "0123456789abcdef".repeat(2);
function site() {
  const env = { EP_PASSWORD_KEY: crypto.randomUUID(), DB: previewDatabase() };
  async function api(path, owner, body) {
    const req = new Request("https://ep.test/api/" + path, {
      method: body ? "PUT" : "GET",
      headers: {
        "Content-Type": "application/json",
        ...(owner ? { "oai-authenticated-user-id": owner } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return worker.fetch(req, env);
  }
  async function get(query) {
    const r = await api("community?" + new URLSearchParams(query));
    assert.equal(r.status, 200);
    const data = await r.json();
    assert.doesNotMatch(
      JSON.stringify(data),
      /never-public|"search"|private-owner/,
    );
    return data;
  }
  async function author(alias) {
    const owner = "private-owner-" + encodeURIComponent(alias);
    const profile = await (await api("profile", owner)).json();
    const library = profile.library;
    library.name = "never-public";
    library.community = { alias, visible: true, ratings: false };
    library.rev = {
      tt0098936: {
        t: "Сложный финал, всё ещё думаю",
        hide: true,
        published: true,
      },
      tt5753856: { t: "never-public" },
    };
    library.rate = { tt0098936: 9, tt0098936_1_s: 8, tt0098936_1_2: 10 };
    library.lists = [
      {
        publicKey: key,
        name: "Сосны",
        description: "Подборка про лес",
        items: ["tt0098936", "tt0098936", "bad"],
        published: true,
        secret: "never-public",
      },
      { name: "never-public", publicKey: key, items: ["tt5753856"] },
    ];
    const save = async () => {
      const r = await api("profile", owner, {
        owner,
        library,
        revision: profile.revision,
      });
      assert.equal(r.status, 200);
      const out = await r.json();
      profile.revision = out.revision;
      return out.publicId;
    };
    return { id: await save(), library, save };
  }
  return { api, get, author };
}
test("Public viewer, list and review discovery only exposes opted-in material", async () => {
  const { api, get, author } = site();
  assert.equal((await api("profile")).status, 401);
  const { id, library, save } = await author("Семён");
  assert.equal((await get({ q: "СЕМЕН" })).people[0].id, id);
  assert.deepEqual((await get({ id })).ratings, {});
  for (const params of [
    { q: "СОСНЫ" },
    { q: "Семён" },
    { q: "Лес" },
    { q: "Пикс", shows: "tt0098936" },
  ]) {
    const { entries } = await get({ scope: "lists", ...params });
    assert.equal(entries.length, 1);
    assert.deepEqual(entries[0].list, {
      key,
      name: "Сосны",
      description: "Подборка про лес",
      items: ["tt0098936"],
    });
  }
  assert.equal(
    (await get({ scope: "lists", q: "Тьма", shows: "tt5753856" })).entries
      .length,
    0,
  );
  const reviews = await get({ scope: "reviews", q: "ВСЕ ЕЩЁ" });
  assert.deepEqual(reviews.entries[0].review, {
    t: library.rev.tt0098936.t,
    hide: true,
  });
  assert.equal(
    (await get({ scope: "reviews", q: "Пикс", shows: "tt0098936" })).entries
      .length,
    1,
  );
  assert.equal((await get({ show: "tt0098936" })).stats.votes, 0);
  library.community.ratings = true;
  assert.equal(await save(), id);
  assert.deepEqual((await get({ id })).ratings, library.rate);
  assert.equal((await get({ show: "tt0098936" })).stats.average, 9);
  library.lists[0].published = false;
  library.rev.tt0098936.published = false;
  await save();
  assert.equal((await get({ scope: "lists" })).entries.length, 0);
  assert.equal((await get({ scope: "reviews" })).entries.length, 0);
  library.community.visible = false;
  assert.equal(await save(), null);
  assert.equal((await api("community?id=" + id)).status, 404);
  assert.equal((await get({})).people.length, 0);
});
test("Different accounts have separate libraries and paginated public feeds", async () => {
  const { get, author } = site();
  for (let n = 0; n < 21; n++) await author("Автор " + n);
  for (const scope of ["lists", "reviews"]) {
    const first = await get({ scope }),
      second = await get({ scope, offset: 20 });
    assert.equal(first.more, true);
    assert.equal(second.more, false);
    assert.equal(
      new Set(first.entries.concat(second.entries).map((e) => e.id)).size,
      21,
    );
  }
});
test("Nickname sign-up, logout and return preserve the same account", async () => {
  const env = { EP_PASSWORD_KEY: crypto.randomUUID(), DB: previewDatabase() };
  let cookie = "";
  const auth = {
    method: "nick",
    handle: "kino_tester",
    password: crypto.randomUUID(),
  };
  async function call(path, body) {
    const req = new Request("https://ep.test/api/" + path, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", cookie },
      body: body ? JSON.stringify(body) : undefined,
    });
    const out = await worker.fetch(req, env);
    if (out.headers.get("Set-Cookie"))
      cookie = out.headers.get("Set-Cookie").split(";")[0];
    return out;
  }
  assert.equal((await call("auth/register", auth)).status, 200);
  const one = await (await call("profile")).json();
  assert.equal(one.library.introSeen, false);
  assert.equal(one.library.name, auth.handle);
  assert.equal(one.publicId, null);
  assert.equal((await call("auth/logout", {})).status, 200);
  assert.equal((await call("profile")).status, 401);
  assert.equal((await call("auth/login", auth)).status, 200);
  assert.equal((await (await call("profile")).json()).owner, one.owner);
});
