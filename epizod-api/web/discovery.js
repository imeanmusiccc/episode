function isEnglish() {
  return document.documentElement?.lang === "en";
}
// The same person and show index powers global search, details and the library.
const duties = {
  direct: "Режиссёр",
  create: "Создатель",
  write: "Сценарист",
  author: "Автор",
  camera: "Оператор",
  music: "Композитор",
  act: "В ролях",
  producer: "Исполнительный продюсер",
};
const facets = {
  all: "Все",
  series: "Сериалы",
  cast: "Актёры и команда",
  sets: "Подборки",
  users: "Зрители",
  reviews: "Рецензии",
};
const professions = {
  any: "Все",
  act: "Актёры",
  direct: "Режиссёры",
  write: "Сценаристы",
  create: "Создатели",
  more: "Другие",
};
const discovery = { term: "", tab: "all", role: "any", limit: 24, request: 0 };
const featuredPeople = [
  "24393",
  "29142",
  "56299",
  "41379",
  "37759",
  "14245",
  "1123",
  "52629",
  "31025",
  "31964",
  "6288",
  "6238",
];
const filmography = new Map();
const russianLetters = "абвгдежзийклмнопрстуфхцчшщъыьэюя";
const latinParts =
  "a b v g d e zh z i y k l m n o p r s t u f h ts ch sh sch - i - e yu ya".split(
    " ",
  );
function cleanText(text) {
  return String(text ?? "")
    .toLowerCase()
    .replaceAll("ё", "е")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^а-яa-z0-9]+/g, " ")
    .trim();
}
function phonetic(text) {
  return text
    .replace(/[а-я]/g, (ch) => latinParts[russianLetters.indexOf(ch)] || ch)
    .replace(/ph/g, "f")
    .replace(/ch|sh|zh/g, "j")
    .replace(/ck|kh/g, "k")
    .replace(/c(?=[ei])/g, "s")
    .replace(/c/g, "k")
    .replace(/w/g, "v")
    .replace(/y/g, "i")
    .replace(/([a-z])\1+/g, "$1")
    .replace(/[^a-z0-9]/g, "");
}
const sounds = new Map();
function soundsLike(s, target, multi) {
  if (!sounds.has(s)) sounds.set(s, s.split(" ").map(phonetic));
  const words = sounds.get(s);
  return (
    words.some((w) => w.startsWith(target)) ||
    (multi && words.join("").includes(target))
  );
}
function scoreMatch(values, query, loose = false) {
  if (!query) return 1;
  const compressed = query.replaceAll(" ", "");
  let best = 0;
  for (const v of values) {
    if (!v) continue;
    if (query.length === 1) {
      best = Math.max(
        best,
        v === query
          ? 100
          : v.startsWith(query)
            ? 90
            : v.includes(" " + query)
              ? 70
              : 0,
      );
      continue;
    }
    const flat = v.replaceAll(" ", "");
    const score =
      flat === compressed
        ? 100
        : (" " + v + " ").includes(" " + query + " ")
          ? 90
          : v.startsWith(query)
            ? 85
            : v.includes(" " + query)
              ? 75
              : v.includes(query) ||
                  (query.includes(" ") && flat.includes(compressed))
                ? 65
                : query.includes(" ") &&
                    query.split(" ").every((t) => v.includes(t))
                  ? 55
                  : 0;
    if (score > best) best = score;
  }
  if (!best && loose && compressed.length >= 3) {
    const approx = phonetic(query);
    if (
      approx.length >= 3 &&
      values.some((s) => soundsLike(s, approx, query.includes(" ")))
    )
      best = 35;
  }
  return best;
}
function duty(entry) {
  return entry.split(":")[0];
}
function roleNames(roles, max = Infinity) {
  return Object.keys(duties)
    .filter((k) => roles.some((r) => duty(r) === k))
    .slice(0, max)
    .map((k) => duties[k])
    .join(" · ");
}
function roleText(roles) {
  return [
    ...new Set(
      roles.map((r) =>
        r.includes(":") ? r.slice(r.indexOf(":") + 1) : duties[r],
      ),
    ),
  ].join(" · ");
}
function nameOf(id) {
  return (!isEnglish() && performers[id]?.[2]) || performers[id]?.[0] || "";
}
function indexes(entries = Object.entries(credits)) {
  for (const [id, cast] of entries) {
    for (const [key, roles] of Object.entries(cast)) {
      const [original, photo, ...aliases] = performers[key];
      if (!filmography.has(key))
        filmography.set(key, {
          key,
          original,
          photo,
          names: [original, ...aliases].map(cleanText),
          characters: [],
          works: [],
          roles: [],
        });
      const p = filmography.get(key);
      p.works.push(id);
      p.roles.push(...roles);
      for (const role of roles)
        if (role.startsWith("act:"))
          p.characters.push(cleanText(role.slice(4)));
    }
  }
}
indexes();
const knownTitles = new Map();
function titleData(a) {
  if (!knownTitles.has(a.i))
    knownTitles.set(
      a.i,
      [
        a.n,
        a.o,
        ...(a.aliases || []),
        ...(a.y ? [a.n + " " + a.y, a.o + " " + a.y] : []),
        ...(a.i === "tt33362589"
          ? [
              "Я люблю ЛА",
              "Ай лав ЛА",
              "I Love L.A.",
              "Люблю Лос-Анджелес",
              "I Love LA 2025",
              "I Love LA (2025)",
            ]
          : []),
        ...(a.i === "tt8014982" ? ["тело"] : []),
        ...(a.i === "tt0411008" ? ["лост"] : []),
      ].map(cleanText),
    );
  return knownTitles.get(a.i);
}
// Within a title picker, a direct title match takes precedence over a
// loose match in a cast member's name. Keep the original order for ties.
function pickerResults(ids, term) {
  const q = cleanText(term);
  if (!q) return ids;
  const ranked = ids
    .map((id) => ({ id, score: scoreMatch(titleData(db[id]), q, true) }))
    .filter((a) => a.score);
  if (!ranked.length) return ids.filter((id) => matchesShow(db[id], term));
  return ranked.sort((a, b) => b.score - a.score).map((a) => a.id);
}
function matchesShow(a, term) {
  const t = cleanText(term);
  if (!t || scoreMatch(titleData(a), t, true)) return true;
  if ((a.c || []).some((n) => scoreMatch([cleanText(n)], t))) return true;
  return Object.keys(credits[a.i] || {}).some((key) =>
    scoreMatch(filmography.get(key).names, t, true),
  );
}
function portrait(key) {
  const [original, path] = performers[key],
    initials = original
      .split(" ")
      .map((w) => w[0])
      .slice(0, 2)
      .join("");
  return (
    '<span class="portrait" style="--h:' +
    ((parseInt(key) || original.length * 39) % 360) +
    '"><span>' +
    esc(initials) +
    "</span>" +
    (path
      ? '<img loading="lazy" src="https://static.tvmaze.com/uploads/images/medium_portrait/' +
        path +
        '" alt="">'
      : "") +
    "</span>"
  );
}
function billing(show, key) {
  const rank = (show.c || []).findIndex(
    (n) => cleanText(n) === filmography.get(key).names[0],
  );
  return rank >= 0 ? rank : 100;
}
function personCard(key, subtitle = "") {
  const p = filmography.get(key);
  return (
    '<a class="talent" href="#person/' +
    key +
    '">' +
    portrait(key) +
    "<span><b>" +
    esc(nameOf(key)) +
    "</b><small>" +
    esc(subtitle || roleNames(p.roles, 2)) +
    "</small></span></a>"
  );
}
function castPanel(a) {
  const data = credits[a.i] || {};
  const entries = Object.entries(data),
    parts = [
      ["В ролях", true],
      ["Съёмочная группа", false],
    ];
  return (
    parts
      .map(([label, actors]) => {
        const names = entries
          .map(([key, roles]) => [
            key,
            roles.filter((r) => (duty(r) === "act") === actors),
          ])
          .filter((x) => x[1].length);
        if (actors)
          names.sort(([id], [other]) => billing(a, id) - billing(a, other));
        else
          names.sort(
            (a, b) =>
              Math.min(
                ...a[1].map((r) => Object.keys(duties).indexOf(duty(r))),
              ) -
              Math.min(
                ...b[1].map((r) => Object.keys(duties).indexOf(duty(r))),
              ),
          );
        return names.length
          ? '<div class="roll"><h3>' +
              label +
              '</h3><div class="roster">' +
              names.map(([key, r]) => personCard(key, roleText(r))).join("") +
              "</div></div>"
          : "";
      })
      .join("") +
    '<p class="creditSource">Включены основные роли и команда первой серии. Данные <a href="https://www.tvmaze.com/" target="_blank" rel="noopener">TVmaze</a> и Cinemeta.</p>'
  );
}
function castPreview(a) {
  const keys = Object.keys(credits[a.i] || {});
  if (!keys.length)
    return a.c?.length
      ? '<p class="sub">' + a.c.map(esc).join(", ") + "</p>"
      : "";
  const best = keys.filter((k) =>
    credits[a.i][k].some((t) => duty(t) === "act"),
  );
  best.sort((x, y) => billing(a, x) - billing(a, y));
  return (
    '<div class="castPreview">' +
    best
      .slice(0, 3)
      .map((k) => personCard(k))
      .join("") +
    "</div>"
  );
}
function actorPage() {
  const key = location.hash.slice(8),
    p = filmography.get(key);
  if (!p || !Object.hasOwn(performers, key)) {
    M.innerHTML = empty(
      "Профиль не найден",
      "Поищи другое имя.",
      "find:cast",
      "Искать по имени",
    );
    return;
  }
  const works = p.works
    .filter((i) => db[i])
    .sort((a, b) => Number(db[b].y) - Number(db[a].y));
  const related = new Map();
  for (const id of works) {
    for (const [k, roles] of Object.entries(credits[id])) {
      if (k === key) continue;
      const colleague = filmography.get(k);
      const points =
        (related.get(k)?.points || 0) +
        200 +
        (100 - billing(db[id], k)) +
        (colleague.photo ? 20 : 0) +
        (colleague.names.length > 1 ? 12 : 0) +
        (roles.includes("direct") || roles.includes("create") ? 20 : 0);
      related.set(k, { k, id, points });
    }
  }
  const colleagues = [...related.values()]
    .sort((a, b) => b.points - a.points)
    .slice(0, 8);
  M.innerHTML =
    '<section class="filmPage">' +
    backSearch("cast") +
    '<div class="filmBio">' +
    portrait(key) +
    "<div><h1>" +
    esc(nameOf(key)) +
    "</h1>" +
    (nameOf(key) !== p.original ? "<p>" + esc(p.original) + "</p>" : "") +
    "<small>" +
    esc(roleNames(p.roles)) +
    "</small></div>" +
    btn("shareviewer", "Скопировать ссылку", "pill outline") +
    '</div><div class="head"><h2>Сериалы в Эпизоде</h2></div><div class="workList">' +
    works
      .map((i) => {
        const a = db[i],
          roles = credits[i][key],
          acting = roles.filter((r) => duty(r) === "act"),
          other = roles.filter((r) => duty(r) !== "act");
        return (
          '<article class="work">' +
          btn(
            "detail:" + i,
            '<img alt="" src="' +
              img(i) +
              '"><span><small>' +
              esc(
                [a.y, type(a), a.r ? "IMDb " + a.r : ""]
                  .filter(Boolean)
                  .join(" · "),
              ) +
              "</small><b>" +
              fmt(a) +
              "</b>" +
              (acting.length
                ? '<span class="character">' + esc(roleText(acting)) + "</span>"
                : "") +
              (other.length
                ? "<small>" + esc(roleNames(other)) + "</small>"
                : "") +
              "</span>",
            "workLink",
          ) +
          saveBtn(i, true) +
          "</article>"
        );
      })
      .join("") +
    "</div></section>" +
    (colleagues.length
      ? '<section class="faces"><div class="head"><h2>Работали вместе</h2></div><div class="talentRail">' +
        colleagues.map(({ k, id }) => personCard(k, titleOf(db[id]))).join("") +
        "</div></section>"
      : "");
}
function backSearch(tab) {
  return btn(
    "find:" + (discovery.term || discovery.tab !== "all" ? discovery.tab : tab),
    icon("prev") + "К поиску",
    "text backSearch",
  );
}
function inRole(p) {
  const types = p.roles.map(duty);
  return (
    discovery.role === "any" ||
    (discovery.role === "more"
      ? types.some((x) => ["camera", "producer", "music"].includes(x))
      : discovery.role === "write"
        ? types.includes("write") || types.includes("author")
        : types.includes(discovery.role))
  );
}
function matchCatalog() {
  const q = cleanText(discovery.term),
    shows = new Map(),
    artists = [],
    collections = [];
  if (
    (!q && discovery.term.trim()) ||
    discovery.tab === "users" ||
    (discovery.term.trim().startsWith("@") && discovery.tab === "all")
  )
    return { series: [], cast: [], sets: [], titles: [] };
  for (const a of items()) {
    const score = scoreMatch(titleData(a), q, true);
    if (score) shows.set(a.i, score);
  }
  const titles = [...shows.keys()].sort((a, b) => shows.get(b) - shows.get(a));
  if (discovery.tab === "reviews") return { titles };
  const exactTitle = !!q && shows.get(titles[0]) === 100;
  const meeting = new Set(titles.filter((i) => shows.get(i) === 100));
  const performersByShow = new Map(),
    artistsForShow = new Map();
  if (discovery.tab !== "sets")
    for (const p of filmography.values()) {
      if (discovery.tab === "cast" && !inRole(p)) continue;
      const rank = featuredPeople.indexOf(p.key);
      const direct = q
        ? scoreMatch(p.names, q, true) ||
          (exactTitle ? 0 : scoreMatch(p.characters, q) * 0.4)
        : rank >= 0
          ? 100 - rank
          : 1;
      if (direct && q)
        for (const id of p.works)
          if (db[id] && direct * 0.5 > (performersByShow.get(id) || 0)) {
            performersByShow.set(id, direct * 0.5);
            if (!shows.has(id)) artistsForShow.set(id, p.key);
          }
      const match =
        direct || Math.max(0, ...p.works.map((i) => shows.get(i) || 0)) * 0.3;
      if (match) {
        const part =
          !direct &&
          p.works.find(
            (id) =>
              shows.has(id) &&
              (discovery.tab !== "cast" ||
                inRole({ roles: credits[id][p.key] })),
          );
        if (!direct && !part) continue;
        const roles = part ? credits[part][p.key] : [];
        const weight = part
          ? (100 - billing(db[part], p.key)) * 15 + (meeting.has(part) ? 15 : 0)
          : 0;
        const sub = part
          ? (discovery.role === "any" || discovery.role === "act"
              ? roleText(roles.filter((r) => duty(r) === "act"))
              : "") ||
            roleNames(
              roles.filter((r) => duty(r) !== "act"),
              2,
            )
          : "";
        artists.push({
          key: p.key,
          sub,
          score: match,
          weight:
            weight +
            (p.photo ? 5 : 0) +
            (p.roles.some((x) => duty(x) === "act") ? 4 : 0) +
            (p.roles.includes("direct") ? 4 : 0) +
            (p.names.length > 1 ? 3 : 0) +
            p.works.length,
        });
      }
    }
  artists.sort((a, b) => b.score - a.score || b.weight - a.weight);
  for (const [id, n] of performersByShow)
    if ((shows.get(id) || 0) < n) shows.set(id, n);
  if (q && discovery.tab !== "sets")
    for (const a of items())
      if (
        !credits[a.i] &&
        a.c?.some((n) => scoreMatch([cleanText(n)], q, true))
      )
        shows.set(a.i, Math.max(20, shows.get(a.i) || 0));
  const order = q
    ? Array.from(shows)
        .sort((a, b) => b[1] - a[1])
        .map(([id]) => id)
    : [...new Set([...trend, ...shows.keys()])].filter((i) => db[i]);
  function add(list, url, owner) {
    const score =
      scoreMatch([list.name, list.description].map(cleanText), q) ||
      (list.items.some((i) => titles.includes(i)) && 40);
    if (score) collections.push({ list, url, owner, score });
  }
  U.lists.forEach((list, k) => add(list, "#mine-list/" + k, "Моя подборка"));
  editorial.forEach((e, k) =>
    add(
      { name: e.title, description: e.sub, items: e.entries.map((a) => a[0]) },
      "#selection/" + k,
      "Редакция",
    ),
  );
  collections.sort((a, b) => b.score - a.score);
  return {
    titles,
    artistsForShow,
    series: order,
    cast: artists,
    sets: collections,
    firstCast: q && artists[0]?.score > (shows.get(order[0]) || 0),
  };
}
function listPreview(list, url, owner) {
  const pics = list.items.filter((i) => db[i]).slice(0, 3);
  return (
    '<a class="listPreview" href="' +
    url +
    '"><span class="deck">' +
    (pics.length
      ? pics
          .map((i) => '<img alt="" loading="lazy" src="' + esc(img(i)) + '">')
          .join("")
      : '<img alt="" src="/icon.svg">') +
    "</span><span><b>" +
    esc(list.name) +
    "</b><small>" +
    esc(owner) +
    " · " +
    list.items.length +
    " " +
    plural(list.items.length, "сериал", "сериала", "сериалов") +
    "</small></span></a>"
  );
}
function listUrl(id, list) {
  return "#list/" + id + "/" + list.key;
}
async function publicCollection() {
  const [, id, key] = location.hash.split("/");
  M.innerHTML = '<section id="sharedList"><p>Загружаем подборку…</p></section>';
  const box = $("#sharedList");
  try {
    const p = await communityData({ id });
    publicTitles(p.titles);
    const list = p.lists.find((l) => l.key === key);
    if (!list) throw Error();
    box.innerHTML =
      backSearch("sets") +
      '<div class="head"><h1>' +
      esc(list.name) +
      "</h1>" +
      btn("shareviewer", "Скопировать ссылку", "pill outline") +
      '</div><div class="listOwner">' +
      personLink(p, "Автор подборки") +
      '</div><p class="pad">' +
      esc(list.description) +
      "</p>" +
      threadLink(id, list.key, "Лайки и комментарии") +
      listProgress(list.items) +
      '<div class="grid pad rankedList">' +
      list.items
        .map((i) => (db[i] ? card(i) : "<p>" + esc(p.titles[i] || i) + "</p>"))
        .join("") +
      "</div>";
  } catch {
    box.innerHTML = empty(
      "Подборка недоступна",
      "Возможно, автор изменил видимость.",
      "find:sets",
      "Другие подборки",
    );
  }
}
function searchUrl() {
  return (
    "#search/" +
    discovery.tab +
    (discovery.term ? "?q=" + encodeURIComponent(discovery.term) : "") +
    (discovery.tab === "cast" && discovery.role !== "any"
      ? (discovery.term ? "&" : "?") + "role=" + discovery.role
      : "")
  );
}
function readSearch() {
  const [section, params] = location.hash.slice(8).split("?"),
    args = new URLSearchParams(params);
  discovery.term = (args.get("q") || "").slice(0, 100);
  discovery.tab = Object.hasOwn(facets, section) ? section : "all";
  discovery.role = Object.hasOwn(professions, args.get("role"))
    ? args.get("role")
    : "any";
  discovery.limit = 24;
}
function findPage() {
  M.innerHTML =
    '<section class="discover"><div class="findtabs" id="findtabs"></div><div id="findroles"></div><div id="found" aria-live="polite"></div></section>';
  renderSearch();
}
function showMatch(id) {
  const a = db[id];
  const subtitle = [
    !isEnglish() && a.o !== a.n ? a.o : "",
    a.y,
    type(a),
    a.r ? "IMDb " + a.r : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    '<div class="matchedShow">' +
    (a.b ? '<img class="matchArt" alt="" src="' + img(id, true) + '">' : "") +
    btn(
      "detail:" + id,
      '<img alt="" src="' +
        img(id) +
        '"><span><b>' +
        fmt(a) +
        "</b><small>" +
        esc(subtitle) +
        "</small>" +
        (a.d || a.dRu || plotPairs[id]
          ? '<span class="matchDesc">' + descriptionFor(a) + "</span>"
          : "") +
        "</span>",
      "workLink",
    ) +
    saveBtn(id, true) +
    "</div>"
  );
}
function searchHeading(key, title, more) {
  return (
    '<div class="head"><h2>' +
    esc(title) +
    "</h2>" +
    (more ? btn("scope:" + key, "Смотреть все", "text") : "") +
    "</div>"
  );
}
function renderSearch() {
  const { tab, term, limit, role } = discovery;
  if (!$("#found")) return;
  const query = term.trim();
  const all = tab === "all";
  const request = ++discovery.request;
  const field = $("#search");
  field.placeholder =
    {
      users: "Имя зрителя или @ник",
      sets: "Подборка или сериал",
      cast: "Имя, персонаж или сериал",
      series: "Название, актёр или режиссёр",
      reviews: "Сериал, автор или текст рецензии",
    }[tab] || "Сериал, имя, подборка или зритель";
  scheduleSearch(query, request);
  const local = matchCatalog();
  discovery.local = local;
  $(".lookup .circle").hidden = !term;
  $("#findtabs").innerHTML = Object.entries(facets)
    .map(
      ([k, n]) =>
        '<button aria-pressed="' +
        (k === tab) +
        '" data-a="scope:' +
        k +
        '">' +
        n +
        "</button>",
    )
    .join("");
  $("#findroles").innerHTML =
    tab === "cast"
      ? '<div class="facetRow">' +
        Object.entries(professions)
          .map(([k, n]) =>
            btn("role:" + k, n, "pill " + (role === k ? "solid" : "outline")),
          )
          .join("") +
        "</div>"
      : "";
  const order = all
    ? query.startsWith("@")
      ? ["users"]
      : local.firstCast
        ? ["cast", "series", "sets", "users", "reviews"]
        : ["series", "cast", "sets", "users", "reviews"]
    : [tab];
  $("#found").classList.toggle(
    "paired",
    !!(
      all &&
      query &&
      local.series.length &&
      local.cast.length &&
      Math.max(local.series.length, local.cast.length) <= 3
    ),
  );
  const groups = order.filter(
    (k) => !(all && !query && ["cast", "users", "reviews"].includes(k)),
  );
  const anyResults = groups.some((k) => local[k]?.length);
  $("#found").innerHTML =
    groups
      .map((k) => '<div class="group" id="group-' + k + '"></div>')
      .join("") + '<div id="searchStatus"></div>';
  if ((query || !all) && !anyResults)
    $("#searchStatus").innerHTML = '<p class="sub">Ищем совпадения…</p>';
  for (const k of groups) {
    const node = $("#group-" + k),
      arr = local[k];
    if (!arr || !arr.length) continue;
    const max = all ? (k === "series" ? 6 : k === "cast" ? 6 : 3) : limit;
    const title =
      !query && all
        ? {
            series: "Сейчас в топе",

            sets: "Подборки",
          }[k]
        : facets[k];
    const content =
      k === "series"
        ? arr
            .slice(0, max)
            .map((id) => {
              const key = local.artistsForShow.get(id);
              if (!key && arr.length === 1) return showMatch(id);
              return key
                ? '<div style="min-width:0">' +
                    card(id) +
                    '<a href="#person/' +
                    key +
                    '" class="creditMatch">' +
                    esc(nameOf(key)) +
                    "</a></div>"
                : card(id);
            })
            .join("")
        : k === "cast"
          ? arr
              .slice(0, max)
              .map((p) => personCard(p.key, p.sub))
              .join("")
          : arr
              .slice(0, max)
              .map((r) => listPreview(r.list, r.url, r.owner))
              .join("");
    node.innerHTML =
      searchHeading(k, title, all && arr.length > max) +
      '<div class="findGrid ' +
      k +
      'Grid">' +
      content +
      "</div>" +
      (!all && arr.length > max
        ? btn("expand", "Показать ещё", "pill outline expand")
        : "");
  }
  const needed = groups.filter(
    (k) => ["users", "reviews", "sets"].includes(k) && (!all || query),
  );
  clearTimeout(discovery.timer);
  if (needed.length)
    discovery.timer = setTimeout(
      () =>
        Promise.all(needed.map((k) => remoteGroup(k, request, 0))).then(() =>
          finishResults(request),
        ),
      query ? 230 : 0,
    );
  else finishResults(request);
}
function finishResults(request) {
  if (request !== discovery.request || !$("#searchStatus")) return;
  if (
    discovery.openNext === request &&
    document.activeElement === $("#search")
  ) {
    discovery.openNext = null;
    const first = $("#found .findGrid button,#found .findGrid a");
    if (first) {
      first.click();
      return;
    }
  }
  const text = $("#searchStatus");
  text.innerHTML = "";
  if (!$("#found .group:not(:empty)")) {
    const viewer =
      discovery.tab === "users" || discovery.term.trim().startsWith("@");
    text.innerHTML =
      '<div class="searchEmpty"><h3>' +
      (viewer && !discovery.term
        ? "Открытых профилей пока нет"
        : discovery.tab === "reviews" && !discovery.term
          ? "Публичных рецензий пока нет"
          : "Ничего не нашли") +
      '</h3><p class="sub">' +
      (viewer
        ? !discovery.term
          ? "Здесь появятся зрители, которые открыли свой профиль."
          : "Ищи по публичному имени зрителя."
        : "Попробуй изменить запрос или раздел поиска.") +
      "</p>" +
      (viewer
        ? visitorActions()
        : discovery.tab === "reviews" && !discovery.term
          ? btn("go:catalog", "Выбрать сериал", "pill outline")
          : btn("erase", "Очистить поиск", "pill outline")) +
      "</div>";
  }
  if (["all", "series"].includes(discovery.tab))
    text.insertAdjacentHTML(
      "beforeend",
      '<div class="onlineSearch">' + onlineAction(discovery.term) + "</div>",
    );
}
async function remoteGroup(k, request, offset) {
  const node = $("#group-" + k);
  if (!node || request !== discovery.request) return;
  const q = discovery.term.trim(),
    all = discovery.tab === "all";
  const params = { q: k === "users" ? q.replace(/^@/, "") : q, offset };
  if (k !== "users") {
    params.scope = k === "sets" ? "lists" : "reviews";
    params.shows = q ? discovery.local.titles.join(",") : "";
  }
  try {
    const response = await communityData(params);
    if (!node.isConnected || request !== discovery.request) return;
    for (const entry of response.entries || [])
      if (entry.show) publicTitles({ [entry.show]: entry.title });
    const entries = (response.people || response.entries).filter(
      (p) => k !== "sets" || p.id !== cloud.publicId,
    );
    node.querySelector(".moreRemote")?.remove();
    if (!entries.length && !response.more) return;
    if (!node.querySelector(".findGrid"))
      node.innerHTML =
        searchHeading(
          k,
          facets[k],
          all && (entries.length > 3 || response.more),
        ) +
        '<div class="findGrid ' +
        k +
        'Grid"></div>';
    const grid = node.querySelector(".findGrid"),
      room = all ? Math.max(0, 3 - grid.children.length) : 20;
    const added = entries
      .slice(0, room)
      .map((p) => {
        if (k === "users")
          return personLink(
            p,
            "Оценки · " + p.scores + " / Рецензии · " + p.texts,
          );
        if (k === "sets")
          return listPreview(p.list, listUrl(p.id, p.list), p.name);
        const a = db[p.show];
        return (
          '<article class="resultReview">' +
          personLink(p, "Автор рецензии") +
          (a
            ? btn("detail:" + a.i, fmt(a), "reviewTitle")
            : p.title
              ? "<h3>" + esc(p.title) + "</h3>"
              : "") +
          sharedText(p.review) +
          threadLink(p.id, p.show) +
          "</article>"
        );
      })
      .join("");
    grid.insertAdjacentHTML("beforeend", added);
    if (all && entries.length > room && !node.querySelector(".head .text"))
      node
        .querySelector(".head")
        .insertAdjacentHTML(
          "beforeend",
          btn("scope:" + k, "Смотреть все", "text"),
        );
    if (!all && response.more)
      node.insertAdjacentHTML(
        "beforeend",
        btn(
          "fetchmore:" + k + ":" + (offset + 20),
          "Показать ещё",
          "pill outline moreRemote",
        ),
      );
  } catch {
    if (!node.isConnected || request !== discovery.request) return;
    node.querySelector(".moreRemote")?.remove();
    node.insertAdjacentHTML(
      "beforeend",
      btn(
        "fetchmore:" + k + ":" + offset,
        "Повторить поиск · " + facets[k],
        "text moreRemote",
      ),
    );
  }
}
function updateSearch() {
  history.replaceState(history.state, "", searchUrl());
  renderSearch();
}
document.addEventListener("input", (event) => {
  if (event.target.id === "search") {
    discovery.term = event.target.value;
    discovery.limit = 24;
    updateSearch();
  }
});
document.addEventListener("keydown", (event) => {
  if (page !== "find" || D.open) return;
  if (event.key === "Escape") {
    if (discovery.term) {
      event.preventDefault();
      $('[data-a="erase"]').click();
    } else endSearch();
  }
  if (
    event.target.id === "search" &&
    event.key === "Enter" &&
    !event.isComposing
  ) {
    event.preventDefault();
    const first = $("#found .findGrid button,#found .findGrid a");
    if (first) first.click();
    else if (discovery.timer) discovery.openNext = discovery.request;
  }
});
document.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-a]");
  if (!button) return;
  const [action, value, offset] = button.dataset.a.split(":");
  if (action === "find") {
    discovery.tab = value;
    go("find");
    $("#search")?.focus({ preventScroll: true });
  }
  if (action === "scope" || action === "role") {
    if (action === "scope") {
      discovery.tab = value;
      discovery.role = "any";
    } else discovery.role = value;
    discovery.limit = 24;
    updateSearch();
    document
      .querySelector('[data-a="' + action + ":" + value + '"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    window.scrollTo(0, 0);
  }
  if (action === "erase") {
    discovery.term = "";
    discovery.role = "any";
    discovery.limit = 24;
    $("#search").value = "";
    $("#search").focus();
    updateSearch();
  }
  if (action === "expand") {
    discovery.limit += 24;
    renderSearch();
  }
  if (action === "fetchmore") {
    button.disabled = true;
    remoteGroup(value, discovery.request, Number(offset)).then(() =>
      finishResults(discovery.request),
    );
  }
});
