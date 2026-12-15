import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

const api = readFileSync(new URL("../web/account.js", import.meta.url), "utf8");
function context() {
  const sandbox = vm.createContext({
    structuredClone,
    tvCredits() {},
    window: { addEventListener() {} },
    setInterval() {},
    db: {},
    U: {},
  });
  return vm.runInContext(
    api + "\n;({mergeState,adopt,user:()=>U,librarySnapshot})",
    sandbox,
  );
}
test("The first rating and watchlist change after login do not mutate the cloud snapshot", () => {
  const { adopt, user, librarySnapshot } = context();
  const saved = {
    likes: [],
    seen: [],
    later: [],
    lists: [],
    watched: {},
    rev: {},
    rate: {},
    extra: {},
    name: "test",
  };
  adopt(saved);
  user().rate.tt0098936 = 9;
  user().later.push("tt0098936");
  assert.deepEqual(saved.rate, {});
  assert.deepEqual(saved.later, []);
  assert.notDeepEqual(librarySnapshot(), saved);
});
test("Concurrent diary entries survive a revision conflict and an unrelated deletion stays deleted", () => {
  const { mergeState } = context();
  const entry = (id, at) => ({ id, at, day: "2026-01-03" });
  const old = entry("a", 1),
    fromMobile = entry("b", 2),
    fromLaptop = entry("c", 3);
  const combined = mergeState(
    { diary: [old] },
    { diary: [fromMobile] },
    { diary: [fromLaptop, old] },
  );
  assert.deepEqual(
    Array.from(combined.diary, (d) => d.id),
    ["c", "b"],
  );
});
