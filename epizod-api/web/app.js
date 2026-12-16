const $ = (q) => document.querySelector(q),
  D = $("dialog"),
  M = $("main"),
  A = $("aside"),
  esc = (x) =>
    String(x ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
const shapes = {
  ...navSymbols,
  eye: '<path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  pen: '<path d="M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4"/>',
  chat: '<path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-6 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  share:
    '<path d="M9 10l6-4m-6 8 6 4"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><circle cx="6" cy="12" r="3"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  moon: '<path d="M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
  save: '<path d="M5 20.5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v15.5l-7-4.8Z"/>',
  heart: '<path d="M12 21 3 12C-2 5 7-1 12 6 17-1 26 5 21 12Z"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  prev: '<path d="m15 5-7 7 7 7"/>',
  x: '<path d="m5 5 14 14M19 5 5 19"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  star: '<path fill="currentColor" d="m12 2 3 6.5 7 1-5 5 .9 7-5.9-3.4-6.2 3.4 1.2-7-5-5 7-1Z"/>',
  spark:
    '<path fill="currentColor" stroke="none" d="M10 1C11 9 13 12 21 13 13 14 11 16 10 24 9 16 7 14 0 13 7 12 9 9 10 1M19 0Q19.5 4 24 5 19.5 6 19 10 18 6 14 5 18 4 19 0"/>',
  fire: '<path d="M12 22c-8 0-10-8-6-14 0 3 2 4 2 4s5-5 3-10c8 4 10 11 8 15q-2 5-7 5Z" fill="currentColor" stroke="none"/><path d="M12 21q-5-2 0-8 5 6 0 8" fill="#211928" stroke="none"/>',
  face: '<g stroke="none" fill="#211927"><ellipse cx="9" cy="10" rx="1.25" ry="3"/><ellipse cx="15" cy="10" rx="1.25" ry="3"/></g><path d="M5 14q7 8 14 0"/>',
};
const icon = (k) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  shapes[k] +
  "</svg>";
const btn = (a, t, c = "", l = "") =>
    '<button class="' +
    c +
    '" data-a="' +
    a +
    '" ' +
    (l ? 'aria-label="' + esc(l) + '" title="' + esc(l) + '"' : "") +
    ">" +
    t +
    "</button>",
  round = (a, k, l, c = "") => btn(a, icon(k), "circle " + c, l);
const genre = {
  Drama: "Драма",
  Comedy: "Комедия",
  Thriller: "Триллер",
  Fantasy: "Фэнтези",
  Romance: "Мелодрама",
  Horror: "Ужасы",
  Action: "Боевик",
  "Sci-Fi": "Фантастика",
  Crime: "Криминал",
  Mystery: "Детектив",
  Animation: "Анимация",
  Adventure: "Приключения",
  Family: "Семейный",
  Biography: "Биография",
  Documentary: "Документальный",
  History: "История",
  Music: "Музыка",
  Musical: "Мюзикл",
  War: "Военный",
  Sport: "Спорт",
  Western: "Вестерн",
  Medical: "Медицина",
  Espionage: "Шпионаж",
  Supernatural: "Сверхъестественное",
  Legal: "Юридический",
  Nature: "Природа",
  Food: "Еда",
  Travel: "Путешествия",
  Science: "Наука",
  "Film-Noir": "Нуар",
};
let U = JSON.parse(
  localStorage.getItem("epizod.serials") ||
    localStorage.getItem("epizod2") ||
    "{}",
);
U = {
  likes: [],
  later: [],
  seen: [],
  rate: {},
  rev: {},
  lists: [],
  name: "Мой профиль",
  watched: {},
  ...U,
};
U.extra = Object.fromEntries(
  Object.entries(U.extra || {}).filter(
    ([i, a]) => a.s && /^tt\d+$/.test(i) && !db[i],
  ),
);
Object.assign(db, U.extra);
Object.values(U.extra).forEach(tvCredits);
for (const key of ["likes", "seen", "later"])
  U[key] = U[key].filter((i) => db[i]);
for (let list of U.lists) list.items = list.items.filter((i) => db[i]);
for (let key of ["rate", "rev", "watched"])
  for (let i of Object.keys(U[key])) if (!db[i.split("_")[0]]) delete U[key][i];
let page = "home",
  slide = 0,
  mode = 0,
  query = "",
  gen = "",
  sort = "",
  year = "",
  limit = 36,
  li = -1,
  selected = [],
  current = "",
  season = "",
  unit = "",
  timer,
  trend = hot.slice(),
  live = false;
const pages = {
    home: "Главная",
    catalog: "Каталог",
    feed: "Лента",
    mine: "Библиотека",
    profile: "Профиль",
  },
  k = (n) => keys[n],
  items = () => Object.values(db),
  type = (a) => {
    const n = Object.keys(a.e).length;
    return n ? n + " " + plural(n, "сезон", "сезона", "сезонов") : "Сериал";
  },
  fmt = (a) => esc(titleOf(a)),
  img = (i, b = false) =>
    b && db[i]?.b ? "img/" + i + "b.webp" : posterUrl(i),
  ids = (l) => l.map(k).filter((i) => db[i]),
  topIds = ["tt8014982", "tt18224594", "tt14452776", "tt11280740"],
  logo = btn(
    "go:home",
    '<img src="icon.svg" alt=""><span>эпизод</span>',
    "logo",
  );
const save = () => persistLibrary(),
  note = (t, undo) => {
    clearTimeout(timer);
    const toast = $("#toast");
    toast.textContent = t;
    if (undo) {
      const action = document.createElement("button");
      action.textContent = "Отменить";
      action.className = "undoEpisode";
      action.addEventListener(
        "click",
        () => {
          toast.replaceChildren();
          undo();
        },
        { once: true },
      );
      toast.append(action);
    }
    timer = setTimeout(() => toast.replaceChildren(), undo ? 6500 : 2100);
  };
function header() {
  document.documentElement.classList.toggle("violet", !!U.dark);
  $("header").innerHTML =
    logo +
    primaryNav() +
    '<div class="tools">' +
    searchControl() +
    btn(
      "log",
      icon("plus") + "<span>Запись</span>",
      "logNow",
      "Записать просмотр",
    ) +
    (cloud.revision
      ? round(
          "go:profile/alerts",
          "bell",
          "Уведомления",
          "alertBell" +
            (page === "profile" && profileView === "alerts" ? " current" : ""),
        )
      : '<a class="pill accountbtn" href="/login">Войти</a>') +
    avatarControl() +
    "</div>";
}
function open(html) {
  $("#toast .undoEpisode")?.parentElement.replaceChildren();
  A.hidden = true;
  D.innerHTML = round("close", "x", "Закрыть", "x") + html;
  if (!D.open) D.showModal();
  D.scrollTop = 0;
}
const allEp = (a) =>
    Object.entries(a.e).flatMap(([s, l]) => l.map(([n]) => s + "-" + n)),
  did = (i, s, n) => U.seen.includes(i) || U.watched[i]?.includes(s + "-" + n),
  nextEp = (a) => allEp(a).find((x) => !U.watched[a.i]?.includes(x));

function progress(a) {
  let total = allEp(a).length,
    v = U.seen.includes(a.i) ? total : (U.watched[a.i] || []).length;
  return (
    '<div class="row"><b>Мой прогресс</b><span>' +
    v +
    " из " +
    total +
    '</span></div><progress value="' +
    v +
    '" max="' +
    total +
    '"></progress>'
  );
}
function inProgress() {
  return Object.keys(U.watched).filter(
    (i) =>
      db[i] && !U.seen.includes(i) && U.watched[i]?.length && nextEp(db[i]),
  );
}
function ongoing() {
  const list = inProgress();
  if (!list.length) return "";
  return (
    '<div class="continueRow">' +
    list
      .map((i) => {
        const a = db[i],
          [s, n] = nextEp(a).split("-"),
          count = allEp(a).length;
        return btn(
          "resume:" + i,
          '<img alt="" src="' +
            img(i, a.b) +
            '"><span><small>Дальше · Сезон ' +
            s +
            " · Серия " +
            n +
            "</small><b>" +
            fmt(a) +
            '</b><progress aria-label="Прогресс" max="' +
            count +
            '" value="' +
            U.watched[i].length +
            '"></progress></span>' +
            icon("next"),
          "resumeTile",
        );
      })
      .join("") +
    "</div>"
  );
}

function saveBtn(i, hero = false) {
  let yes = U.later.includes(i);
  return btn(
    "save:" + i,
    icon("save"),
    (hero ? "circle hollow" : "save") + (yes ? " saved" : ""),
    yes ? "Убрать из «Буду смотреть»" : "Буду смотреть",
  );
}
function card(i) {
  const a = db[i];
  const score = U.rate[i];
  return (
    '<article class="card"><button class="cardlink" data-a="detail:' +
    i +
    '" aria-label="' +
    fmt(a) +
    '"><span class="poster">' +
    posterTag(i) +
    (score
      ? '<span class="personalTag">Моя · ' + score + "</span>"
      : U.seen.includes(i)
        ? '<span class="personalTag">Просмотрено</span>'
        : "") +
    '</span><span class="name">' +
    fmt(a) +
    "</span></button>" +
    saveBtn(i) +
    quickButtons(i) +
    '<div class="row"><span class="sub">' +
    (a.y ? esc(a.y) + " · " : "") +
    type(a) +
    "</span>" +
    (a.r
      ? '<span class="rating" title="IMDb">' +
        icon("star") +
        esc(a.r) +
        "</span>"
      : "") +
    "</div></article>"
  );
}
const cards = (l) =>
    l
      .filter((i) => db[i])
      .map((i) => card(i))
      .join(""),
  arrows = (id) =>
    round("left:" + id, "prev", "Назад") +
    round("right:" + id, "next", "Вперёд"),
  tabs = (labels, a, v) =>
    '<div class="tabs">' +
    labels.map((n, j) => btn(a + ":" + j, n, v === j ? "on" : "")).join("") +
    "</div>",
  modes = () => tabs(["Все", "Новинки", "IMDb 8+"], "mode", mode);
function hero() {
  const i = topIds[slide],
    a = db[i];
  const labels = [
    "В центре внимания",
    "В центре внимания",
    "Выбор редакции",
    "Выбор редакции",
  ];
  const media = [
    a.y,
    type(a),
    runtimeText(a),
    ...a.g.slice(0, 2).map((x) => genre[x] || x),
  ].filter(Boolean);
  const currentScore = U.rate[i];
  return (
    '<div class="spotlight scene' +
    slide +
    '">' +
    '<img class="scene" fetchpriority="high" src="' +
    img(i, true) +
    '" alt="">' +
    '<div class="spotCopy"><div class="spotLabel">' +
    icon("spark") +
    labels[slide] +
    "</div>" +
    '<h1><img class="titleArt" alt="' +
    fmt(a) +
    '" src="/img/logo' +
    i +
    '.png"></h1>' +
    '<div class="meta">' +
    media.map((x) => "<span>" + esc(x) + "</span>").join("") +
    "</div><p>" +
    descriptionFor(a) +
    "</p>" +
    '<div class="actions">' +
    btn("detail:" + i, "О сериале", "pill solid") +
    btn(
      "quickrate:" + i,
      icon("star") + (currentScore ? "Моя · " + currentScore : "Оценить"),
      "pill rateNow " + (currentScore ? "scored" : ""),
    ) +
    saveBtn(i, true) +
    "</div></div>" +
    '<div class="filmstrip">' +
    round("left:hero", "prev", "Предыдущий сериал") +
    topIds
      .map(
        (id, j) =>
          '<button data-a="slide:' +
          j +
          '" aria-pressed="' +
          (slide === j) +
          '" aria-label="' +
          fmt(db[id]) +
          '"><img alt="" src="' +
          img(id, true) +
          '"></button>',
      )
      .join("") +
    round("right:hero", "next", "Следующий сериал") +
    "</div></div>"
  );
}
function rail(id, title, l, extra = "") {
  return (
    '<section><div class="head"><h2 class="heading">' +
    title +
    '</h2><div class="flex">' +
    extra +
    arrows(id) +
    '</div></div><div class="rail" id="' +
    id +
    '">' +
    cards([...new Set(l)]) +
    "</div></section>"
  );
}
function popular() {
  return trend
    .filter(
      (i) =>
        db[i] &&
        (!mode ||
          (mode === 1 ? +db[i].y === new Date().getFullYear() : +db[i].r >= 8)),
    )
    .slice(0, 30);
}
function rec() {
  const weights = {};
  const known = new Set([
    ...U.seen,
    ...U.likes,
    ...Object.keys(U.rate).filter((i) => db[i]),
  ]);
  const bump = (genre, amount) => {
    weights[genre] =
      (weights[genre] || 0) + amount * (genre === "Drama" ? 0.35 : 1);
  };
  for (const id of known) {
    if (!db[id]) continue;
    const value =
      (U.rate[id] ? (U.rate[id] - 5.5) / 2 : 0.45) +
      (U.likes.includes(id) ? 2 : 0);
    for (const g of db[id].g) bump(g, value);
  }
  const score = (a) =>
    a.g.reduce((sum, g) => sum + (weights[g] || 0), 0) /
      Math.sqrt(a.g.length || 1) +
    (+a.r || 6) / 8;
  const pool = items().filter(
    (a) => !known.has(a.i) && !U.watched[a.i]?.length,
  );
  return pool
    .sort((a, b) => score(b) - score(a))
    .slice(0, 24)
    .map((a) => a.i);
}
function rowPicks() {
  const busy = new Set([
    ...topIds,
    ...Object.keys(U.watched).filter(
      (i) => U.watched[i]?.length && !U.seen.includes(i),
    ),
  ]);
  const trending = popular()
    .filter((i) => !busy.has(i))
    .slice(0, 15);
  trending.forEach((i) => busy.add(i));
  const picks = rec()
    .filter((i) => !busy.has(i))
    .slice(0, 12);
  picks.forEach((i) => busy.add(i));
  const classics = ids([
    9, 12, 34, 11, 48, 38, 6, 31, 32, 33, 3, 40, 49, 43, 35, 4, 10, 42, 37, 39,
  ]).filter((i) => !busy.has(i));
  return { trending, picks, classics };
}
function shelves() {
  const { trending, picks, classics } = rowPicks();
  const personal =
    U.seen.length || U.likes.length || Object.keys(U.rate).length;
  return (
    rail("trends", "Сейчас в топе", trending, modes()) +
    (picks.length
      ? rail(
          "rec",
          personal ? "Для тебя" : "С чего начать",
          picks,
          btn("pick", "Отметить сериалы", "text"),
        )
      : "") +
    '<section class="homeedit"><div class="head"><h2>Подборки</h2>' +
    btn("go:sets", "Смотреть все", "text") +
    "</div>" +
    editorCards(3) +
    "</section>" +
    (classics.length ? rail("classics", "На все времена", classics) : "")
  );
}
function home() {
  M.innerHTML =
    '<div id="feature">' +
    hero() +
    '</div><div id="ongoing">' +
    ongoing() +
    '</div><div id="popular">' +
    shelves() +
    "</div>";
}
function norm(s) {
  return String(s)
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/[^а-яa-z0-9]/g, "");
}
function match(a, q) {
  return matchesShow(a, q);
}
let viewFilter = "";
function result(l) {
  const term = cleanText(query);
  return l
    .filter(
      (a) =>
        match(a, query) &&
        (!viewFilter ||
          (viewFilter === "new"
            ? !U.seen.includes(a.i)
            : viewFilter === "watched"
              ? U.seen.includes(a.i)
              : viewFilter === "saved"
                ? U.later.includes(a.i)
                : !!U.rate[a.i])) &&
        (!mode ||
          (mode === 1 ? +a.y === new Date().getFullYear() : +a.r >= 8)) &&
        (!gen || a.g.includes(gen)) &&
        (!year ||
          (year === "old" ? +a.y < 2000 : Math.floor(+a.y / 10) * 10 == year)),
    )
    .sort((a, b) =>
      sort === "me"
        ? (U.rate[b.i] || 0) - (U.rate[a.i] || 0)
        : sort === "r"
          ? Number(b.r || 0) - Number(a.r || 0)
          : sort === "y"
            ? b.y - a.y
            : sort === "n"
              ? a.n.localeCompare(b.n, "ru")
              : term
                ? scoreMatch(titleData(b), term, true) -
                  scoreMatch(titleData(a), term, true)
                : 0,
    );
}
function select(id, label, opts, v) {
  return (
    '<select id="' +
    id +
    '" aria-label="' +
    label +
    '"><option value="">' +
    label +
    "</option>" +
    Object.entries(opts)
      .map(
        ([k, n]) =>
          '<option value="' +
          k +
          '" ' +
          (v === k ? "selected" : "") +
          ">" +
          n +
          "</option>",
      )
      .join("") +
    "</select>"
  );
}
const empty = (title, desc, action = "go:catalog", label = "В каталог") =>
  '<div class="empty"><h3>' +
  title +
  '</h3><p class="sub">' +
  desc +
  "</p>" +
  btn(action, label, "pill solid") +
  "</div>";
function grid() {
  let l = result(items());
  $("#count").textContent = "Найдено · " + l.length;
  $("#results").innerHTML = l.length
    ? cards(l.slice(0, limit).map((a) => a.i))
    : empty(
        "Совпадений нет",
        "Попробуй другое название или измени фильтры.",
        "reset",
        "Сбросить фильтры",
      );
  $("#more").hidden = limit >= l.length;
  $("#extend").hidden =
    !!query || limit < l.length || (!!viewFilter && viewFilter !== "new");
  $("#catalogOnline").innerHTML = onlineAction(query);
}
function catalog() {
  M.innerHTML =
    '<section class="catalogSection">' +
    catalogHeading(false, modes()) +
    '<div class="flex wrap filters"><input id="query" aria-label="Поиск в каталоге" type="search" class="field" placeholder="Сериал, актёр или режиссёр" value="' +
    esc(query) +
    '">' +
    select(
      "gen",
      "Все жанры",
      Object.fromEntries(
        Object.entries(genre)
          .filter(([g]) => items().some((a) => a.g.includes(g)))
          .sort((a, b) => a[1].localeCompare(b[1])),
      ),
      gen,
    ) +
    select(
      "year",
      "Все годы",
      { 2020: "2020-е", 2010: "2010-е", 2000: "2000-е", old: "До 2000" },
      year,
    ) +
    select(
      "sort",
      "По умолчанию",
      {
        me: "По моей оценке",
        r: "По рейтингу IMDb",
        y: "Сначала новые",
        n: "По алфавиту",
      },
      sort,
    ) +
    select(
      "viewFilter",
      "Все сериалы",
      {
        new: "Не смотрел",
        watched: "Просмотрел",
        saved: "Буду смотреть",
        rated: "Оценил",
      },
      viewFilter,
    ) +
    '</div><div class="row pad"><span id="count" class="sub"></span>' +
    btn("reset", "Сбросить фильтры", "text") +
    '</div><div id="results" class="grid"></div><div class="center" id="more">' +
    btn("more", "Показать ещё", "pill outline") +
    '</div><div class="onlineSearch" id="catalogOnline"></div><div class="center"><button id="extend" class="pill outline" data-a="extend">Ещё из TVmaze</button></div></section>';
  grid();
  if (!catalogPage) extendCatalog();
}
function formRev() {
  let r = U.rev[current];
  return (
    '<textarea id="rev" maxlength="4000" placeholder="Что запомнилось после просмотра?">' +
    esc(r?.t) +
    '</textarea><div class="row pad"><label class="mini"><input id="spoiler" type="checkbox" class="check" ' +
    (r?.hide ? "checked" : "") +
    "> Спойлеры</label>" +
    (cloud.authenticated && U.community?.visible
      ? '<label class="mini"><input id="publishReview" type="checkbox" class="check" ' +
        (r?.published ? "checked" : "") +
        "> Видно всем</label>"
      : "") +
    btn("review", "Сохранить", "pill solid") +
    "</div>"
  );
}

function flip(l, i) {
  if (l.includes(i)) l.splice(l.indexOf(i), 1);
  else l.unshift(i);
  save();
}
function draw() {
  header();
  if (document.body.dataset.page !== page) {
    M.classList.add("entering");
    setTimeout(() => M.classList.remove("entering"), 320);
  }
  document.body.dataset.page = page;
  if (page === "home") home();
  if (page === "catalog") catalog();
  if (page === "mine") library();
  if (page === "diary") diaryPage();
  if (page === "thread") threadPage();
  if (page === "feed") feedPage();
  if (page === "profile") profile();
  if (page === "find") findPage();
  if (page === "person") actorPage();
  if (page === "sharedList") publicCollection();
  if (page === "visitor") visitorPage();
  if (page === "sets" || page === "personalList") showCollectionRoute();
  footer();
}
function footer() {
  $("footer").innerHTML =
    logo +
    '<span class="sub">Тренды · <a href="https://www.stremio.com/" target="_blank" rel="noopener">Cinemeta</a> · ' +
    (live ? "обновлено сегодня" : "9 декабря 2026") +
    '</span><span class="sub">IMDb · <a href="https://www.tvmaze.com/" target="_blank" rel="noopener">TVmaze</a> <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA</a></span>' +
    round("theme", U.dark ? "sun" : "moon", "Сменить оттенок фона");
}
function resetFilters() {
  query = sort = gen = year = viewFilter = "";
  limit = 36;
  mode = 0;
}
function go(p) {
  navigateTo(p);
}
function listForm(add) {
  open(
    '<h2>Новая подборка</h2><input class="field pad" id="listname" maxlength="45" placeholder="Например, на выходные">' +
      (Number(add) && cloud.publicId
        ? '<label class="inlineChoice"><input type="checkbox" id="newPublic"> Показывать в профиле</label>'
        : "") +
      btn("create:" + add, "Создать", "pill solid"),
  );
}
function addList() {
  open(
    '<h2>В подборку</h2><div class="pad">' +
      U.lists
        .map((x, j) =>
          btn(
            "into:" + j,
            (x.items.includes(current) ? icon("check") : "") +
              esc(x.name) +
              (x.published && U.community?.visible
                ? " <small>Видно всем</small>"
                : ""),
            "listitem" + (x.items.includes(current) ? " inList" : ""),
            (x.items.includes(current) ? "Убрать из «" : "Добавить в «") +
              x.name +
              "»",
          ),
        )
        .join("") +
      "</div>" +
      btn("new:1", "Новая подборка", "pill solid") +
      " " +
      btn("detail:" + current, "К карточке", "pill outline"),
  );
}
function popularRender() {
  if (!$("#popular")) return;
  const offsets = Object.fromEntries(
    [...document.querySelectorAll(".rail")].map((el) => [el.id, el.scrollLeft]),
  );
  $("#popular").innerHTML = shelves();
  for (const [id, x] of Object.entries(offsets)) {
    const node = $("#" + id);
    if (node) node.scrollLeft = x;
  }
}
document.addEventListener("input", (e) => {
  let x = e.target;
  if (x.id === "query") {
    query = x.value;
    limit = 36;
    grid();
  }

  if (x.id === "pquery") {
    choices();
    D.scrollTop = 0;
  }
});
document.addEventListener("change", (e) => {
  let x = e.target;
  if (x.id === "season") {
    season = x.value || Object.keys(db[current].e)[0];
    unit = "";
    renderPanel();
  }
  if (["gen", "year", "sort", "viewFilter"].includes(x.id)) {
    if (x.id === "viewFilter") viewFilter = x.value;
    if (x.id === "gen") gen = x.value;
    if (x.id === "year") year = x.value;
    if (x.id === "sort") sort = x.value;
    limit = 36;
    grid();
  }
});
document.addEventListener("keydown", (e) => {
  if (
    e.key === "/" &&
    !e.metaKey &&
    !e.ctrlKey &&
    !D.open &&
    !["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)
  ) {
    e.preventDefault();
    $("#search")?.focus();
  }
});
D.addEventListener("click", (e) => {
  if (e.target === D) {
    let r = D.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      D.querySelector(".x")?.click();
  }
});
document.addEventListener("click", (e) => {
  let b = e.target.closest("[data-a]");
  if (!b) return;
  let [a, i] = b.dataset.a.split(":"),
    n = +i;
  switch (a) {
    case "go":
      go(i);
      break;
    case "theme":
      U.dark = !U.dark;
      save();
      header();
      footer();
      break;
    case "close":
      if (D.querySelector("#choices")) {
        U.introSeen = true;
        save();
      }
      D.close();
      break;
    case "pick":
      picker();
      break;
    case "left":
    case "right": {
      let dir = a === "left" ? -1 : 1;
      if (i === "hero") {
        slide = (slide + dir + topIds.length) % topIds.length;
        $("#feature").innerHTML = hero();
      } else {
        let r = $("#" + i),
          end = r.scrollWidth - r.clientWidth;
        r.scrollTo({
          left:
            dir > 0 && r.scrollLeft >= end - 3
              ? 0
              : dir < 0 && r.scrollLeft < 2
                ? end
                : r.scrollLeft + dir * r.clientWidth * 0.85,
          behavior: "smooth",
        });
      }
      break;
    }
    case "slide":
      slide = n;
      $("#feature").innerHTML = hero();
      break;
    case "mode":
      mode = n;
      limit = 36;
      if (page === "home") {
        popularRender();
        $("#trends").scrollLeft = 0;
      } else catalog();
      break;
    case "reset":
      resetFilters();
      catalog();
      break;
    case "more":
      limit += 36;
      grid();
      break;
    case "quickrate":
      quickRate(i);
      break;
    case "detail":
      detail(i);
      break;
    case "save":
      flip(U.later, i);
      document.querySelectorAll('[data-a="save:' + i + '"]').forEach((x) => {
        x.classList.toggle("saved", U.later.includes(i));
        x.title = U.later.includes(i)
          ? "Убрать из «Буду смотреть»"
          : "Буду смотреть";
        x.setAttribute("aria-label", x.title);
      });
      if (page === "mine" && !D.open) library();
      if (!D.open)
        note(
          U.later.includes(i)
            ? "Библиотека · Буду смотреть"
            : "Убрано из списка",
        );
      break;
    case "like":
      flip(U.likes, current);
      b.classList.toggle("saved");
      break;
    case "seen": {
      let yn = !U.seen.includes(current);
      setWatched(current, yn);
      save();
      D.querySelector(".showactions button").outerHTML = saveBtn(
        current,
        true,
      ).replace("hollow", "outline");
      epRender();
      break;
    }
    case "watch": {
      const key = season + "-" + n;
      markEpisode(current, key, !did(current, season, n));
      save();
      D.querySelector(".showactions button").outerHTML = saveBtn(
        current,
        true,
      ).replace("hollow", "outline");
      epRender();
      break;
    }
    case "readmine":
      detail(i);
      showTab = "review";
      renderPanel();
      break;
    case "resume": {
      detail(i);
      const next = nextEp(db[i]);
      if (next) {
        [season, unit] = next.split("-");
        showTab = "episodes";
        renderPanel();
        $("#episode-" + unit)?.scrollIntoView({ block: "center" });
      }
      break;
    }
    case "unit":
      unit = unit === i ? "" : i;
      updateEpisode(i, true);
      break;
    case "review": {
      let t = $("#rev").value.trim();
      if (!t) {
        $("#rev").focus();
        break;
      }
      U.rev[current] = {
        t,
        hide: $("#spoiler").checked,
        published: !!$("#publishReview")?.checked,
      };
      save();
      reviewDraft = null;
      renderPanel();
      break;
    }
    case "reveal":
      b.parentElement.textContent = U.rev[current].t;
      break;
    case "editrev":
      $("#review").innerHTML = formRev();
      break;
    case "delrev":
      reviewDraft = null;
      delete U.rev[current];
      save();
      renderPanel();
      break;
    case "new":
      listForm(i || "0");
      break;
    case "add":
      addList();
      break;
    case "into": {
      const list = U.lists[n];
      if (!list) break;
      const removed = list.items.includes(current);
      if (removed && list.items.length === 1) list.published = false;
      flip(list.items, current);
      D.close();
      visitCollection("mine-list", n);
      note(
        removed
          ? "Сериал убран из подборки"
          : "✓ Добавлено в «" + list.name + "»",
      );
      break;
    }
    case "create": {
      let name = $("#listname").value.trim();
      if (!name) {
        $("#listname").focus();
        break;
      }
      const fresh = { name, items: n ? [current] : [] };
      if ($("#newPublic")?.checked && n) {
        fresh.published = true;
        fresh.publicKey = crypto.randomUUID().replaceAll("-", "");
      }
      U.lists.push(fresh);
      save();
      D.close();
      visitCollection("mine-list", U.lists.length - 1);
      note(n ? "✓ Сериал добавлен в новую подборку" : "Подборка создана");
      break;
    }
    case "delete":
      if (i !== undefined) li = n;
      if (!U.lists[li]) break;
      open(
        '<h2>Удалить подборку?</h2><p class="pad">' +
          esc(U.lists[li].name) +
          "</p>" +
          btn("confirm", "Удалить", "pill solid") +
          " " +
          btn("close", "Отмена", "pill outline"),
      );
      break;
    case "confirm":
      if (li < 0 || !U.lists[li]) break;
      U.lists.splice(li, 1);
      li = -1;
      save();
      D.close();
      history.replaceState(null, "", "#profile/lists");
      routeApp();
      break;
    case "edit":
      open(
        '<h2>Имя профиля</h2><input class="field pad" id="username" maxlength="32" value="' +
          esc(U.name) +
          '">' +
          btn("name", "Сохранить", "pill solid"),
      );
      break;
    case "name":
      U.name = $("#username").value.trim() || U.name;
      save();
      D.close();
      break;
  }
});
D.addEventListener("close", () => {
  if (D.open) return;
  if (location.hash.startsWith("#show/")) history.replaceState(null, "", "/");
  if (page === "diary") diaryPage();
  if (page === "mine") library();
  if (page === "profile" && profileView !== "alerts") profile();
  if (page === "home" && $("#ongoing")) {
    $("#ongoing").innerHTML = ongoing();
    $("#feature").innerHTML = hero();
    popularRender();
  }
  if (page === "catalog") grid();
  if (page === "sets") {
    const y = window.scrollY;
    showCollectionRoute();
    scrollTo(0, y);
  }
  if (page === "find") renderSearch();
  if (page === "person") actorPage();
  if (page === "sharedList") publicCollection();
  if (
    page === "personalList" &&
    location.hash.startsWith("#mine-list/") &&
    listView >= 0 &&
    U.lists[listView]
  ) {
    const y = window.scrollY;
    viewUser(listView);
    scrollTo(0, y);
  }
});
D.addEventListener("cancel", () => {
  if ($("#choices")) {
    U.introSeen = true;
    save();
  }
});
async function refresh() {
  try {
    let responses = await Promise.all(
      ["series"].map(
        async (t) =>
          (
            await (
              await fetch(
                "https://v3-cinemeta.strem.io/catalog/" + t + "/top.json",
                { signal: AbortSignal.timeout(12000) },
              )
            ).json()
          ).metas,
      ),
    );
    let next = [];
    for (let list of responses)
      for (let a of list) {
        let i = a.id;
        if (a.type !== "series" || !/^tt\d+$/.test(i)) continue;
        if (!db[i]) {
          let ep = {};
          for (let v of a.videos || [])
            if (
              Number.isInteger(v.season) &&
              Number.isInteger(v.number) &&
              (v.released || "").slice(0, 10) <=
                new Date().toISOString().slice(0, 10)
            )
              (ep[v.season] ??= []).push([
                Number(v.number),
                v.name,
                Number(v.rating) || 0,
              ]);
          db[i] = {
            i,
            n: a.name,
            o: a.name,
            y: parseInt(a.year) || "",
            s: a.type === "series",
            r: a.imdbRating || "",
            g: a.genres || [],
            c: a.cast || [],
            d: a.description || "",
            e: ep,
            m: a.runtime || "",
            remote: "https://images.metahub.space/poster/large/" + i + "/img",
          };
          (U.extra ??= {})[i] = db[i];
        } else if (a.imdbRating) db[i].r = a.imdbRating;
        next.push(i);
      }
    if (next.length > 20) {
      trend = next;
      live = true;
      save();
      popularRender();
      if (
        page === "find" &&
        ["all", "series", "sets"].includes(discovery.tab) &&
        !discovery.term
      )
        renderSearch();
      if (page === "catalog") grid();
      if (page === "sharedList") publicCollection();
      footer();
    }
  } catch {}
}
startPortal();
