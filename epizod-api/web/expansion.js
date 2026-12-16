// The build inserts the TVmaze snapshot. Keep translations separate from account data.
const extendedTitles = /*CATALOG*/ [];
const laSeries = /*LOS_ANGELES*/ null;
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
}
const defaultNames = ["Мой профиль", "My profile"];
