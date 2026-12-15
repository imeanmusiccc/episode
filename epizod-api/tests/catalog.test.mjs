import test from "node:test";
import assert from "node:assert/strict";
import worker from "../dist/server/index.js";
test("Extended catalog keeps IMDb identifiers, omits future episodes and normalizes credits", async (t) => {
  const show = {
    name: "Sample",
    id: 9008,
    externals: { imdb: "tt8001112" },
    premiered: "2019-08-16",
    image: {
      original:
        "https://static.tvmaze.com/uploads/images/original_untouched/777/733.jpg",
    },
    genres: ["Science-Fiction"],
    summary: "<p>Text</p>",
    _embedded: {
      cast: [{ person: { id: 5, name: "Actor" }, character: { name: "Lead" } }],
      crew: [{ person: { id: 42, name: "Director" }, type: "Director" }],
      episodes: [
        {
          season: 1,
          number: 2,
          airdate: "2019-09-10",
          name: "Episode",
          rating: { average: 9 },
        },
        { season: 3, number: 12, airdate: "2180-05-01" },
      ],
    },
  };
  t.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(new URL(url).origin, "https://api.tvmaze.com");
    return Response.json(
      url.includes("/search/shows")
        ? [{ show }, { show: {} }]
        : url.includes("/shows?page=")
          ? [show]
          : show,
    );
  });
  async function lookup(query) {
    const r = await worker.fetch(
      new Request("https://ep.test/api/series?" + query),
      {},
    );
    assert.equal(r.status, 200);
    return (await r.json()).results;
  }
  const list = await lookup("page=0");
  assert.equal(list[0].i, "tt8001112");
  assert.equal(list[0].d, "Text");
  assert.equal((await lookup("q=Sample")).length, 1);
  const [entry] = await lookup("imdb=tt8001112");
  assert.deepEqual(entry.g, ["Sci-Fi"]);
  assert.deepEqual(entry.e, { 1: [[2, "Episode", 9]] });
  assert.deepEqual(entry.people["42"], ["Director", "", ["direct"]]);
  assert.deepEqual(entry.people["5"], ["Actor", "", ["act:Lead"]]);
});
