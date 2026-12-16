let catalogPage = 1,
  catalogBusy = false;
// Only lightweight search metadata is needed on initial load. Preserve
// any saved episodes and never replace the curated catalog with a stub.
function indexCatalog() {
  for (const [i, tv, n, o, y, m, g] of catalogIndex) {
    const prior = db[i];
    if (!prior || prior.placeholder)
      db[i] = {
        i,
        tv,
        n,
        o,
        y,
        m,
        g,
        s: true,
        c: [],
        e: {},
        d: "",
        u: "https://www.tvmaze.com/shows/" + tv,
      };
    else if (prior.tv || prior.remote) {
      prior.n = n;
      prior.o = o;
    }
    knownTitles.delete(i);
  }
  if (typeof installExpansion === "function") installExpansion();
}
const missingDetails = new Set();
function needsDetails(a) {
  return a.placeholder || (!a.ready && (a.tv || a.remote));
}
function detailStatus(a) {
  if (!needsDetails(a)) return "";
  if (missingDetails.has(a.i))
    return (
      '<div class="detailStatus">Не удалось загрузить данные. ' +
      btn("retryDetails:" + a.i, "Повторить", "text") +
      "</div>"
    );
  return '<p class="sub detailStatus" role="status">Загружаем данные о сериале…</p>';
}
async function tvLoad(params) {
  const res = await fetch("/api/series?" + new URLSearchParams(params), {
    signal: AbortSignal.timeout(18500),
  });
  if (!res.ok) throw Object.assign(Error(), { status: res.status });
  return (await res.json()).results;
}
function tvCredits(a) {
  if (!a.people || credits[a.i]) return;
  credits[a.i] = {};
  for (const [id, [name, path, roles]] of Object.entries(a.people)) {
    if (!/^\d+$/.test(id)) continue;
    performers[id] ??= [name, path];
    credits[a.i][id] = roles;
  }
  indexes([[a.i, credits[a.i]]]);
}
function addSeries(a) {
  const prior = db[a.i];
  if (
    !prior ||
    prior.placeholder ||
    (a.ready && (prior.tv || prior.remote)) ||
    (prior.remote && !allEp(prior).length)
  ) {
    if (prior && !prior.placeholder) {
      if (prior.n && prior.n !== prior.o) a.n = prior.n;
      if (prior.aliases) a.aliases = prior.aliases;
      if (prior.dRu && !a.dRu) a.dRu = prior.dRu;
      if (prior.r) a.r = prior.r;
      if (!a.d && prior.d) a.d = prior.d;
      if (!Object.keys(a.e || {}).length && prior.e) a.e = prior.e;
    }
    db[a.i] = a;
    knownTitles.delete(a.i);
    tvCredits(a);
  }
  return a.i;
}
function publicTitles(titles) {
  for (const [id, name] of Object.entries(titles || {}))
    if (!db[id] && /^tt\d+$/.test(id) && name) {
      db[id] = {
        i: id,
        n: name,
        o: name,
        e: {},
        s: true,
        y: "",
        g: [],
        c: [],
        d: "",
        placeholder: true,
      };
    }
}
function onlineAction(q) {
  const value = q.trim();
  return value.length >= 2 && value.length <= 100 && !value.startsWith("@")
    ? btn("online", icon("search") + "Искать сериал в TVmaze", "pill outline")
    : "";
}
async function extendCatalog(manual = false) {
  if (catalogBusy) return;
  catalogBusy = true;
  const loading = $("#extend");
  if (loading) {
    loading.disabled = true;
    loading.textContent = "Загружаем…";
  }
  try {
    const results = await tvLoad({ page: catalogPage });
    const count = Object.keys(db).length;
    results.forEach(addSeries);
    catalogPage++;
    if (page === "catalog") {
      if (manual) limit += 36;
      grid();
      if (manual)
        note("Добавлено сериалов · " + (Object.keys(db).length - count));
    }
  } catch {
    if (manual) note("Не удалось загрузить TVmaze. Повтори позже.");
  } finally {
    catalogBusy = false;
    if (loading) {
      loading.disabled = false;
      loading.textContent = "Ещё из TVmaze";
    }
  }
}
async function loadTitle(i) {
  if (!/^tt\d+$/.test(i)) return;
  const a = db[i];
  if (a && !needsDetails(a)) return;
  missingDetails.delete(i);
  const pending =
    D.querySelector(".showbody") || D.querySelector("#loadingTitle");
  try {
    const records = await tvLoad({
      ...(a?.tv ? { id: a.tv } : { imdb: i }),
      ...(!plotPairs[i]?.[0] ? { translate: "ru" } : {}),
    });
    const record = records.find((r) => r.i === i);
    if (!record) throw Error();
    addSeries(record);
    if (U.seen.includes(i)) U.watched[i] = allEp(record);
    if (U.extra?.[i]) U.extra[i] = record;
    if (
      U.extra?.[i] ||
      U.seen.includes(i) ||
      U.likes.includes(i) ||
      U.later.includes(i) ||
      U.rate[i]
    )
      save();
    if (!D.open || !pending?.isConnected) return;
    if (pending.id === "loadingTitle") {
      detail(i);
      return;
    }
    if (current !== i) return;
    if (!record.e[season]) {
      season = Object.keys(record.e)[0] || "";
      unit = "";
    }
    if (showTab === "overview" || showTab === "episodes") {
      const y = D.scrollTop;
      detail(i, false);
      D.scrollTop = y;
    }
  } catch {
    missingDetails.add(i);
    if (pending?.isConnected && D.open) {
      if (pending.id === "loadingTitle")
        pending.innerHTML =
          "<h2>Сериал пока недоступен</h2>" +
          btn("detail:" + i, "Повторить", "pill solid pad");
      else if (showTab === "episodes" || showTab === "overview") renderPanel();
    }
  }
}
document.addEventListener("click", async (e) => {
  const button = e.target.closest("button[data-a]");
  if (!button) return;
  if (button.dataset.a === "retryDetails:" + current) {
    missingDetails.delete(current);
    renderPanel();
    loadTitle(current);
    return;
  }
  if (button.dataset.a === "extend") return extendCatalog(true);
  if (button.dataset.a !== "online") return;
  const term = (page === "catalog" ? query : discovery.term).trim();
  const dest = button.closest(".onlineSearch");
  if (!dest) return;
  const initial = button.innerHTML;
  button.disabled = true;
  button.textContent = "Ищем в TVmaze…";
  try {
    const matches = await tvLoad({ q: term });
    if (!dest.isConnected || !button.isConnected) return;
    const found = [...new Set(matches.map(addSeries))];
    if (!found.length) {
      dest.innerHTML =
        '<p class="sub">В TVmaze нет совпадений. Попробуй оригинальное название.</p>';
      return;
    }
    dest.innerHTML =
      '<div class="head"><h2>Нашли в TVmaze</h2></div><div class="grid">' +
      cards(found) +
      "</div>";
  } catch {
    if (dest.isConnected) {
      button.disabled = false;
      button.innerHTML = initial;
      note("TVmaze временно недоступен. Повтори позже.");
    }
  }
});
