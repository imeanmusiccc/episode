import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const source = [
  "data",
  "credits",
  "collections",
  "discovery",
  "catalog-index",
  "online",
]
  .map((n) => readFileSync("web/" + n + ".js", "utf8"))
  .join("\n");
const { match, shows, names, picker } = runInNewContext(
  source +
    `
const items=()=>Object.values(db),U={lists:[]},trend=hot; indexCatalog();
({picker:term=>pickerResults(Object.keys(db),term).map(id=>db[id].n),shows:Object.keys(credits).length,names:filmography.size,
match:(term,tab='all',role='any')=>{
Object.assign(discovery,{term,tab,role})
const res=matchCatalog();return {cast:res.cast.map(x=>nameOf(x.key)),shows:res.series.map(i=>db[i].n),lists:res.sets.map(l=>l.list.name)}
}})
`,
  { document: { addEventListener() {} } },
);
test("Search links a creator to their series in both languages and filters roles", () => {
  assert.ok(shows >= 95);
  assert.ok(names >= 2500);
  for (const q of ["Дэвид Линч", "Lynch", "David Lynch", "Линч"]) {
    const results = match(q, "cast", "direct");
    assert.equal(results.cast[0], "Дэвид Линч");
    assert.equal(results.shows[0], "Твин Пикс");
  }
  assert.equal(match("Линч", "cast", "direct").cast.length, 1);
  assert.equal(match("Линч").cast.length, 2);
  assert.equal(match("Твин Пикс", "cast", "direct").cast[0], "Дэвид Линч");
  assert.ok(match("Breaking Bad").cast.includes("Брайан Крэнстон"));
  assert.ok(match("Dale Cooper").cast.includes("Кайл Маклахлен"));
  assert.equal(match("@Линч").cast.length, 0);
});
test("Title, Russian and English aliases, editorial collection membership", () => {
  assert.equal(match("Тьма").shows[0], "Тьма");
  assert.equal(match("Dark").shows[0], "Тьма");
  assert.equal(match("лост").shows[0], "Остаться в живых");
  assert.equal(match("Тело").shows[0], "The Body");
  assert.ok(match("Тьма").lists.includes("Город с секретом"));
  assert.ok(!match("Lost").lists.includes("Город с секретом"));
  assert.equal(match("Город с секретом").lists[0], "Город с секретом");
});

test("Both spellings work during first use without opening the catalog", () => {
  for (const [ru, en] of [
    ["Грань", "Fringe"],
    ["Дневники вампира", "The Vampire Diaries"],
    ["Симпсоны", "The Simpsons"],
  ]) {
    assert.equal(match(ru).shows[0], ru);
    assert.equal(match(en).shows[0], ru);
  }
});

test("Exact title matches in the picker are not buried under similar names of cast members", () => {
  assert.deepEqual([...picker("грань")], ["Грань"]);
  assert.equal(picker("Fringe")[0], "Грань");
  assert.equal(picker("Dark")[0], "Тьма");
});
