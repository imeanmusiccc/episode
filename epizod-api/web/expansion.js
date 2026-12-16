// The build inserts the TVmaze snapshot. Keep translations separate from account data.
const extendedTitles = /*CATALOG*/ [];
const laSeries = /*LOS_ANGELES*/ null;
const featuredSeries = /*FEATURED*/ [];
const plotPairs = /*LEGACY*/ {};
function installExpansion() {
  if (!laSeries) return;
  const old = db[laSeries.i];
  db[laSeries.i] = old?.ready
    ? { ...laSeries, ...old, n: laSeries.n, dRu: laSeries.dRu }
    : laSeries;
  tvCredits(db[laSeries.i]);
  knownTitles.delete(laSeries.i);
  for (const [
    i,
    tv,
    o,
    y,
    time,
    genres,
    poster,
    en,
    ru,
    alias,
  ] of extendedTitles) {
    plotPairs[i] = [ru, en];
    const orig = db[i];
    if (!orig || orig.placeholder) {
      db[i] = {
        i,
        tv,
        n: o,
        o,
        y,
        s: true,
        c: [],
        g: genres ? genres.split(",") : [],
        m: time ? time + " мин" : "",
        e: {},
        d: "",
        u: "https://www.tvmaze.com/shows/" + tv,
        cover:
          "https://static.tvmaze.com/uploads/images/original_untouched/" +
          poster,
      };
    }
    if (alias && alias !== o) db[i].aliases = [alias];
    knownTitles.delete(i);
  }
  for (const entry of featuredSeries) {
    const id = entry.i,
      existing = db[id];
    // Merge by IMDb ID so old saves, scores and links still refer to the same show.
    // Retain later episodes already fetched on the viewer's device.
    if (!existing || existing.placeholder || existing.tv || existing.remote) {
      const episodes = { ...entry.e };
      for (const [season, rows] of Object.entries(existing?.e || {})) {
        if (rows.length > (episodes[season]?.length || 0))
          episodes[season] = rows;
      }
      db[id] = { ...entry, e: episodes, r: existing?.r || entry.r };
      plotPairs[id] = [entry.dRu, entry.d];
      tvCredits(db[id]);
    }
    const a = db[id];
    a.aliases = [
      ...new Set([
        ...(a.aliases || []),
        entry.n,
        entry.o,
        ...(entry.aliases || []),
      ]),
    ];
    knownTitles.delete(id);
  }
  for (const [key, name] of Object.entries(studioCastNames)) {
    const actor = filmography.get(key);
    if (!actor) continue;
    if (!performers[key][2]) performers[key][2] = name;
    if (!actor.names.includes(cleanText(name)))
      actor.names.push(cleanText(name));
  }
}
const studioCastNames = {
  11107: "Сет Роген",
  11100: "Айк Баринхолц",
  273201: "Чейз Суй Уондерс",
  21315: "Кэтрин Хан",
  57816: "Кэтрин О’Хара",
};
const defaultNames = ["Мой профиль", "My profile"];
