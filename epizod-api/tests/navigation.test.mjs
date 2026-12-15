import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = ["routes", "personal", "network", "diary"]
  .map((n) => readFileSync("web/" + n + ".js", "utf8"))
  .join("\n");
function setup(hash = "") {
  const U = { watched: {}, later: ["tt1"], likes: [], seen: [] };
  const location = { hash };
  const cloud = { publicId: "a".repeat(32) };
  const db = {
    tt1: {
      i: "tt1",
      e: {
        1: [
          [1, "Начало"],
          [2, "Конец"],
        ],
      },
    },
  };
  const bindings = {
    U,
    db,
    cloud,
    location,
    document: { addEventListener() {} },
    window: { addEventListener() {} },
    allEp: () => ["1-1", "1-2"],
  };
  return {
    ...bindings,
    ...runInNewContext(
      source +
        "\n;({activeSection,canonicalRoute,libraryTab,scoreEntries,feedOptions,feedPath,markEpisode})",
      bindings,
    ),
  };
}
test("Each nested screen belongs to one primary destination and old links still work", () => {
  const { activeSection, canonicalRoute, location, cloud } = setup();
  for (const [sub, parent] of Object.entries({
    diary: "mine",
    sets: "catalog",
    personalList: "profile",
    profile: "profile",
    mine: "mine",
    feed: "feed",
    thread: "feed",
    visitor: "feed",
  }))
    assert.equal(activeSection(sub), parent);
  for (const tab of ["lists", "reviews", "ratings"])
    assert.equal(canonicalRoute("#mine/" + tab), "#profile/" + tab);
  assert.equal(canonicalRoute("#mine/diary"), "#diary");
  assert.equal(canonicalRoute("#feed/alerts"), "#profile/alerts");
  assert.equal(canonicalRoute("#mine-list/3"), "#mine-list/3");
  location.hash = canonicalRoute("#feed/own");
  assert.equal(location.hash, "#viewer/" + cloud.publicId);
  assert.equal(activeSection("visitor"), "profile");
  cloud.publicId = null;
  assert.equal(canonicalRoute("#feed/own"), "#profile");
});
test("Library advances from queue to watching, then seen, with reversible episode check-ins", () => {
  const { U, libraryTab, markEpisode } = setup();
  assert.equal(libraryTab("#mine", U, []), "later");
  markEpisode("tt1", "1-1", true);
  assert.equal(U.later.length, 0);
  assert.equal(U.seen.length, 0);
  assert.equal(libraryTab("#mine", U, ["tt1"]), "watching");
  assert.equal(libraryTab("#mine/favorites", U, ["tt1"]), "favorites");
  markEpisode("tt1", "1-2", true);
  assert.equal(U.seen[0], "tt1");
  assert.equal(libraryTab("#mine", U, []), "seen");
  markEpisode("tt1", "1-2", false);
  assert.deepEqual([...U.watched.tt1], ["1-1"]);
  assert.equal(U.seen.length, 0);
});
test("Ratings preserve exact targets and omit missing titles and removed ratings", () => {
  const { scoreEntries, db } = setup();
  const result = scoreEntries(
    { tt1: 7, tt1_1_s: 9, tt1_1_2: 10, tt1_1_1: 0, tt2: 4 },
    db,
  );
  assert.deepEqual(
    Array.from(result, (x) => x.kind),
    ["series", "season", "episode"],
  );
  assert.equal(result[2].key, "tt1_1_2");
  assert.equal(result[2].label, "Сезон 1 · Серия 2 · Конец");
});
test("Feed tabs keep the chosen post type and support earlier URLs", () => {
  const { location, feedOptions, feedPath } = setup("#feed/lists");
  assert.equal(feedOptions().mode, "new");
  assert.equal(feedOptions().kind, "lists");
  location.hash = feedPath("following", "reviews");
  assert.equal(feedOptions().mode, "following");
  assert.equal(feedOptions().kind, "reviews");
  location.hash = "#feed/liked/ratings";
  assert.equal(feedOptions().kind, "");
  assert.equal(feedPath("liked", "ratings"), "#feed/liked");
});
