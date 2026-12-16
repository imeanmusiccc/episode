import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { Script, runInNewContext } from "node:vm";
import { previewDatabase } from "../scripts/preview-db.mjs";
import worker from "../dist/server/index.js";

const endpoint = "https://ep.test";
const request = (path, headers = {}, method = "GET", body) =>
  new Request(endpoint + path, {
    method,
    headers,
    body: body && JSON.stringify(body),
  });
test("Both language bundles load with correct fingerprints and full local TV search", async () => {
  for (const lang of ["en", "ru"]) {
    const headers = { cookie: "ep_language=" + lang };
    const read = async (path) =>
      (await worker.fetch(request(path, headers), {})).text();
    for (const path of ["/?guest=1", "/login", "/forgot"]) {
      const html = await read(path);
      assert.ok(html.includes('lang="' + lang + '"'));
      const url = html.match(/src="(\/[^"]*\.js\?v=[0-9a-f]+)"/)[1];
      const text = await read(url);
      assert.equal(
        url.split("=")[1],
        createHash("sha256").update(text).digest("hex").slice(0, 16),
      );
      new Script(text);
      if (path !== "/?guest=1") continue;
      const doc = {
        documentElement: { lang },
        querySelector() {
          return { addEventListener() {} };
        },
        addEventListener() {},
      };
      const report = runInNewContext(
        text.slice(0, text.lastIndexOf("startPortal();")) +
          ';indexCatalog();discovery.term="i love la";const top=matchCatalog().series[0]; const la=db[top];' +
          `const studio=db.tt23649128;
          function first(term){discovery.term=term;return matchCatalog().series[0]}
          const queries=["Киностудия","киностудия","Кино студия","The Studio","Киностудия (2025)","The Studio 2025"];
          const studioResult={
            first:queries.map(first),
            inPicker:pickerResults(Object.keys(db),"киностудия")[0],
            matches:matchesShow(studio,"киностудия"),
            cast:filmography.get("11107").works.includes(studio.i),
            episodes:allEp(studio).length, poster:posterUrl(studio.i),
            title:fmt(studio),summary:descriptionFor(studio),
            other:["Меломанка","Пингвин","Больница Питт"].map(first)
          };` +
          "({studioResult,total:items().length,top,poster:posterUrl(top),title:fmt(la),episodes:allEp(la).length,cast:la.c.length,summary:descriptionFor(la),home:pages.home," +
          "empty:extendedTitles.filter(([id])=>!/[а-яё]{2}/i.test(plotPairs[id][0])||!plotPairs[id][1]).length})",
        {
          document: doc,
          setInterval() {},
          setTimeout() {},
          clearTimeout() {},
          window: { addEventListener() {} },
          localStorage: {
            getItem() {
              return null;
            },
          },
          location: { search: "", hash: "" },
          URLSearchParams,
          structuredClone,
          console,
        },
      );
      assert.ok(report.total >= 4100);
      const studio = report.studioResult;
      assert.deepEqual([...studio.first], Array(6).fill("tt23649128"));
      assert.deepEqual(
        [...studio.other],
        ["tt8577458", "tt15435876", "tt31938062"],
      );
      assert.equal(studio.inPicker, "tt23649128");
      assert.ok(studio.matches && studio.cast);
      assert.equal(studio.episodes, 10);
      assert.match(studio.poster, /1424520.jpg/);
      assert.equal(studio.title, lang === "en" ? "The Studio" : "Киностудия");
      assert.match(studio.summary, lang === "en" ? /Matt/ : /Мэтт/);
      assert.equal(report.top, "tt33362589");
      assert.equal(report.episodes, 8);
      assert.equal(report.empty, 0);
      assert.ok(report.cast > 0);
      assert.match(report.poster, /1490312.jpg/);
      assert.equal(
        report.title,
        lang === "en" ? "I Love LA" : "Я люблю Лос-Анджелес",
      );
      assert.equal(report.home, lang === "en" ? "Home" : "Главная");
      assert.match(report.summary, lang === "en" ? /Los Angeles/ : /Майя/);
    }
  }
});
test("A photo is private until selected. A visitor sees exactly the published list, top four and review", async () => {
  const objects = new Map();
  const env = {
    EP_PASSWORD_KEY: crypto.randomUUID(),
    DB: previewDatabase(),
    BUCKET: {
      get: (k) => objects.get(k),
      put: (k, body, options) => objects.set(k, { body, ...options }),
      delete: (k) => objects.delete(k),
    },
  };
  const api = (path, owner = "", method = "GET", body) =>
    worker.fetch(
      request(
        "/api/" + path,
        {
          "content-type": "application/json",
          ...(owner ? { "oai-authenticated-user-id": owner } : {}),
        },
        method,
        body,
      ),
      env,
    );
  const owner = "owner1",
    state = await (await api("profile", owner)).json();
  const lib = state.library;
  assert.equal(
    (await api("avatar", owner, "POST", { jpeg: "abc" })).status,
    400,
  );
  const saved = await api("avatar", owner, "POST", {
    jpeg: "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAEgASADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFgEBAQEAAAAAAAAAAAAAAAAAAAMG/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AvgF2pAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf/9k=",
  });
  assert.equal(saved.status, 200);
  const { avatar } = await saved.json();
  assert.match(avatar, /^[0-9a-f]{32}$/);
  const image = "avatar?v=" + avatar;
  assert.equal((await api(image)).status, 401);
  assert.equal((await api(image, "different")).status, 404);
  assert.equal((await api(image, owner)).status, 200);
  Object.assign(lib, {
    avatar,
    community: { alias: "M.", visible: true },
    topFour: ["tt33362589"],
    lists: [{ name: "LA", items: ["tt33362589"], publicKey: "c".repeat(32) }],
    rev: { tt33362589: { t: "Loved it." } },
    rate: { tt33362589: 9 },
  });
  const sync = async () => {
    const row = await (await api("profile", owner)).json();
    const update = await api("profile", owner, "PUT", {
      owner,
      library: lib,
      revision: row.revision,
    });
    assert.equal(update.status, 200);
    return (await update.json()).publicId;
  };
  const id = await sync(),
    publicPhoto = image + "&id=" + id;
  assert.equal((await api(publicPhoto)).status, 404);
  const visitor = async () => (await api("community?id=" + id)).json();
  let profile = await visitor();
  assert.ok(
    !profile.avatar &&
      !profile.favorite.length &&
      !profile.lists.length &&
      !profile.reviews.tt33362589,
  );
  Object.assign(lib.community, { shareFavorites: true, showPhoto: true });
  lib.lists[0].published = true;
  lib.rev.tt33362589.published = true;
  assert.equal(await sync(), id);
  profile = await visitor();
  assert.deepEqual(profile.favorite, lib.topFour);
  assert.equal(profile.lists[0].name, "LA");
  assert.equal(profile.reviews.tt33362589.t, "Loved it.");
  assert.equal(profile.avatar, avatar);
  assert.deepEqual(profile.ratings, {});
  assert.equal((await api(publicPhoto)).status, 200);
  lib.community.showPhoto = false;
  await sync();
  assert.equal((await api(publicPhoto)).status, 404);
  assert.equal(
    (await api("avatar", owner, "POST", { remove: true })).status,
    200,
  );
  assert.equal((await api(image, owner)).status, 404);
});
