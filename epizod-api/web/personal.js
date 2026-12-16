// Views refer to the same saved library. Only navigation and display state live here.
let libraryView = "watching",
  libraryTerm = "",
  profileView = "overview",
  profileTerm = "",
  scoreOrder = "name",
  scoreKind = "all";
const navSymbols = {
  home: '<path d="M3 10 12 3l9 7v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2Z"/>',
  catalog:
    '<rect x="3" y="3" width="7" height="7" rx="1.7"/><rect x="14" y="3" width="7" height="7" rx="1.7"/><rect x="3" y="14" width="7" height="7" rx="1.7"/><rect x="14" y="14" width="7" height="7" rx="1.7"/>',
  feed: '<path d="M4 16c-1-1.6-1.5-3-1.5-4.8 0-5.3 4.2-8.6 9.5-8.6s9.5 3.3 9.5 8.6-4.2 8.8-9.5 8.8c-1.3 0-2.6-.2-3.7-.7L3 21l1-5Z"/><path d="M8 10h8m-8 4h5"/>',
  mine: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><path d="M12 5v15M16 5l4.8 14.5"/>',
  profile:
    '<circle cx="12" cy="8" r="4.3"/><path d="M3.7 21c.7-4.2 3.5-6.1 8.3-6.1s7.6 1.9 8.3 6.1"/>',
  bell: '<path d="M5 10c0-4 2-7 7-7s7 3 7 7v3l1.5 3.5H3.5L5 13Z"/><path d="M10 20q2 2 4 0M12 2V1"/>',
  controls:
    '<path d="M4 7h3m5 0h8M4 17h8m5 0h3"/><circle cx="9.5" cy="7" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/>',
  book: '<path d="M6 3H20v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM4 18c0-1 .9-2 2-2h14M9 7h6"/>',
};
function primaryNav() {
  const active = activeSection(page);
  return (
    '<nav aria-label="Основное меню">' +
    Object.entries(pages)
      .filter(([id]) => id !== "profile")
      .map(
        ([v, name]) =>
          '<button data-a="go:' +
          v +
          '"' +
          (active === v ? ' class="on" aria-current="page"' : "") +
          ">" +
          icon(v) +
          "<span>" +
          name +
          "</span></button>",
      )
      .join("") +
    "</nav>"
  );
}
function sectionLinks(items, current, label) {
  return (
    '<div class="sectionLinks" aria-label="' +
    label +
    '" role="navigation">' +
    items
      .map(
        ([key, title, href, num]) =>
          '<a href="' +
          href +
          '"' +
          (current === key ? ' aria-current="page"' : "") +
          ">" +
          title +
          (num === undefined ? "" : "<span>" + num + "</span>") +
          "</a>",
      )
      .join("") +
    "</div>"
  );
}
function catalogHeading(sets, controls) {
  return (
    '<div class="head sectionHead"><h1>Каталог</h1>' +
    controls +
    "</div>" +
    sectionLinks(
      [
        ["series", "Сериалы", "#catalog"],
        ["sets", "Подборки", "#sets"],
      ],
      sets ? "sets" : "series",
      "Разделы каталога",
    )
  );
}
function libraryTab(hash, user, ongoing) {
  const key = hash.split("/")[1];
  if (["watching", "later", "seen", "favorites"].includes(key)) return key;
  return ongoing.length
    ? "watching"
    : user.later.length
      ? "later"
      : user.seen.length
        ? "seen"
        : user.likes.length
          ? "favorites"
          : "watching";
}
function libraryHeading(tab) {
  const tabs = [
    ["watching", "Смотрю", "#mine/watching", inProgress().length],
    ["later", "Буду смотреть", "#mine/later", U.later.length],
    ["seen", "Просмотрено", "#mine/seen", U.seen.length],
    ["favorites", "Любимые", "#mine/favorites", U.likes.length],
  ];
  const diaryButton =
    '<a class="pill outline diaryLink' +
    (tab === "diary" ? " selected" : "") +
    '" href="#diary" ' +
    (tab === "diary" ? 'aria-current="page"' : "") +
    ">" +
    icon("book") +
    "Дневник</a>";
  return (
    '<div class="libraryHeader"><div class="head sectionHead"><h1>Библиотека</h1><div class="actions">' +
    (tab === "diary"
      ? '<a class="text" href="#mine">' + icon("prev") + "К сериалам</a>"
      : diaryButton) +
    "</div></div>" +
    (tab === "diary"
      ? '<div class="head diaryHead"><h2>Дневник</h2>' +
        (U.diary?.length
          ? btn("log", icon("plus") + "Записать просмотр", "pill solid")
          : "") +
        "</div>"
      : sectionLinks(tabs, tab, "Статус просмотра")) +
    "</div>"
  );
}
function libraryIds() {
  return {
    watching: inProgress(),
    later: U.later,
    seen: U.seen,
    favorites: U.likes,
  }[libraryView].filter((id) => db[id]);
}
function personalSearch(id, value, placeholder) {
  return (
    '<label class="personalSearch">' +
    icon("search") +
    '<input autocomplete="off" type="search" id="' +
    id +
    '" placeholder="' +
    placeholder +
    '" aria-label="' +
    placeholder +
    '" value="' +
    esc(value) +
    '"></label>'
  );
}
function artStack(ids) {
  return (
    '<div class="artStack" aria-hidden="true">' +
    ids
      .slice(0, 3)
      .map((i) => posterTag(i, true))
      .join("") +
    "</div>"
  );
}
function invitation(title, text, action, label, ids) {
  return (
    '<div class="invite"><div><h2>' +
    title +
    "</h2><p>" +
    text +
    "</p>" +
    btn(action, label, "pill solid") +
    "</div>" +
    artStack(ids) +
    "</div>"
  );
}
function watchingRow(id) {
  const a = db[id],
    next = nextEp(a),
    [s, n] = next.split("-"),
    ep = a.e[s]?.find((row) => String(row[0]) === n);
  const episodes = allEp(a),
    watched = new Set(U.watched[id]),
    count = episodes.filter((k) => watched.has(k)).length;
  const key = "Сезон " + s + " · Серия " + n;
  return (
    '<article class="watchingRow">' +
    btn("detail:" + id, posterTag(id, true), "watchingImage", titleOf(a)) +
    '<div class="watchingInfo">' +
    btn("detail:" + id, fmt(a), "personalTitle") +
    "<p>" +
    key +
    (ep?.[1] ? " <span>· " + esc(ep[1]) + "</span>" : "") +
    "</p>" +
    '<div class="track"><progress max="' +
    episodes.length +
    '" value="' +
    count +
    '" aria-label="Просмотрено серий"></progress><small>' +
    count +
    " из " +
    episodes.length +
    "</small></div></div>" +
    '<div class="watchingActions">' +
    btn(
      "resume:" + id,
      "К серии " + icon("next"),
      "pill outline",
      "К серии · " + key,
    ) +
    btn(
      "finishNext:" + id + ":" + next,
      icon("check") + "Просмотрено",
      "pill solid",
      "Просмотрено · " + key,
    ) +
    "</div></article>"
  );
}
function libraryResults() {
  const node = $("#libraryResults");
  if (!node) return;
  const ids = libraryIds(),
    term = cleanText(libraryTerm);
  const hits = ids.filter(
    (id) => !term || scoreMatch(titleData(db[id]), term, true),
  );
  if (!ids.length) {
    const messages = {
      watching: [
        "Что ты сейчас смотришь?",
        "Отметь серию в карточке сериала. Здесь появятся твой прогресс и следующая серия.",
        "go:catalog",
        "Выбрать сериал",
        ["tt14452776", "tt11280740", "tt5753856"],
      ],
      later: [
        "Что посмотреть потом?",
        "Нажми на закладку на постере, чтобы вернуться к сериалу в удобный момент.",
        "go:catalog",
        "В каталог",
        ["tt11280740", "tt14452776", "tt0903747"],
      ],
      seen: [
        "Что ты уже смотрел?",
        "Выбери знакомые сериалы. При желании сразу поставь им оценки.",
        "pick",
        "Отметить просмотренное",
        ["tt0903747", "tt0108778", "tt0944947"],
      ],
      favorites: [
        "К чему хочется вернуться?",
        "Отметь сериал сердцем в его карточке. Здесь соберутся твои любимые сериалы.",
        "go:catalog",
        "В каталог",
        ["tt0108778", "tt14452776", "tt0098936"],
      ],
    };
    node.innerHTML = invitation(...messages[libraryView]);
    return;
  }
  if (!hits.length) {
    node.innerHTML =
      '<p class="notFound">Сериал не найден. ' +
      btn("clearLibrary", "Сбросить поиск", "text") +
      "</p>";
    return;
  }
  node.innerHTML =
    libraryView === "watching"
      ? '<div class="watchingList">' + hits.map(watchingRow).join("") + "</div>"
      : '<div class="grid">' + cards(hits) + "</div>";
}
function library() {
  const count = libraryIds().length;
  M.innerHTML =
    '<section class="librarySection">' +
    libraryHeading(libraryView) +
    (count > 4 || libraryTerm || (libraryView === "seen" && count)
      ? '<div class="personalTools">' +
        (count > 4 || libraryTerm
          ? personalSearch("librarySearch", libraryTerm, "Найти в библиотеке")
          : "") +
        (libraryView === "seen" && count
          ? btn("pick", icon("plus") + "Отметить просмотренное", "pill outline")
          : "") +
        "</div>"
      : "") +
    '<div id="libraryResults"></div></section>';
  libraryResults();
}
function scoreEntries(ratings, shows) {
  return Object.entries(ratings).flatMap(([key, value]) => {
    const [id, s, n] = key.split("_");
    if (!shows[id] || !(value > 0 && value <= 10)) return [];
    const kind = !s ? "series" : n === "s" ? "season" : "episode";
    const ep =
      kind === "episode"
        ? shows[id].e?.[s]?.find((r) => String(r[0]) === n)
        : null;
    const label =
      kind === "series"
        ? "Весь сериал"
        : kind === "season"
          ? "Сезон " + s
          : "Сезон " + s + " · Серия " + n + (ep?.[1] ? " · " + ep[1] : "");
    return [{ id, key, kind, label, value: Number(value) }];
  });
}
function ratingRow({ id, key, label, value }) {
  const a = db[id];
  return (
    '<button class="ratingRow" data-a="scoreTarget:' +
    key +
    '">' +
    posterTag(id, true) +
    '<span class="ratingName"><b>' +
    fmt(a) +
    "</b><small>" +
    esc(label) +
    '</small></span><span class="myValue">' +
    icon("star") +
    value +
    "<small>/10</small></span>" +
    icon("next") +
    "</button>"
  );
}
function myReviewRow([id, r]) {
  const a = db[id],
    shared = r.published && cloud.publicId;
  return (
    '<article class="reviewEntry">' +
    btn("detail:" + id, posterTag(id, true), "watchingImage", titleOf(a)) +
    '<div><div class="reviewEntryHead">' +
    btn("readmine:" + id, fmt(a), "personalTitle") +
    stars(U.rate[id]) +
    "</div>" +
    "<small>" +
    (shared ? "Видно всем" : "Только мне") +
    "</small>" +
    sharedText(r) +
    '<div class="actions">' +
    btn("readmine:" + id, icon("pen") + "Открыть рецензию", "text") +
    (shared ? threadLink(cloud.publicId, id, "Комментарии") : "") +
    "</div></div></article>"
  );
}
function profileHeader(ratings, reviewCount) {
  const visible = !!cloud.publicId;
  const uname = cloud.authenticated
    ? U.name === defaultNames[0]
      ? "Мой профиль"
      : U.name
    : !U.name || defaultNames.includes(U.name)
      ? "Гость"
      : U.name;
  const tabs = [
    ["overview", "Обзор", "#profile"],
    ["ratings", "Оценки", "#profile/ratings", ratings.length],
    ["reviews", "Рецензии", "#profile/reviews", reviewCount],
    ["lists", "Подборки", "#profile/lists", U.lists.length],
  ];
  return (
    '<div class="identity"><div class="identityMain">' +
    avatarControl(true) +
    "<div><h1>" +
    esc(uname) +
    '</h1><div class="identityDesc">' +
    (cloud.authenticated
      ? visible
        ? (U.community?.alias !== uname
            ? esc(U.community?.alias) + " · "
            : "") + "Открытый профиль"
        : "Закрытый профиль"
      : "Данные хранятся в этом браузере") +
    "</div>" +
    (visible ? relationship(cloud.publicId) : "") +
    "</div></div>" +
    '<div class="identityActions">' +
    (visible
      ? '<a class="pill outline" href="#viewer/' +
        cloud.publicId +
        '">Как видят другие ' +
        icon("next") +
        "</a>"
      : !cloud.authenticated
        ? '<a href="/register" class="pill solid">Создать аккаунт</a>'
        : "") +
    (cloud.authenticated
      ? btn(
          "settings",
          icon("controls") + "<span>Настройки</span>",
          "pill outline profileSettings",
          "Настройки профиля",
        )
      : btn(
          "settings",
          icon("controls"),
          "pill outline profileSettings",
          "Настройки профиля",
        )) +
    "</div></div>" +
    sectionLinks(tabs, profileView, "Мой профиль")
  );
}
function profileOverview(ratings) {
  const favorites = (U.topFour || []).filter((i) => db[i]).slice(0, 4);
  const pins = favorites.length
    ? favoriteStrip(favorites, true)
    : invitation(
        "Любимая четвёрка",
        "Какие четыре сериала лучше всего описывают твой вкус?",
        "pickTop",
        "Выбрать сериалы",
        ["tt0098936", "tt14452776", "tt5753856"],
      );
  const counts = Array(10).fill(0);
  for (const r of ratings) counts[r.value - 1]++;
  const avg = ratings.length
    ? (
        ratings.reduce((sum, r) => sum + r.value, 0) / ratings.length
      ).toLocaleString("ru-RU", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })
    : "";
  return (
    '<div class="profileOverview"><div class="pinBlock">' +
    pins +
    '</div><div class="distribution">' +
    '<div class="head"><h3>Средний балл</h3>' +
    (avg ? "<strong>" + avg + "<small> / 10</small></strong>" : "") +
    "</div>" +
    (ratings.length
      ? scoreBars(counts) +
        '<a href="#profile/ratings" class="text">Все оценки ' +
        icon("next") +
        "</a>"
      : '<div class="noScores">' +
        icon("star") +
        "<p>Поставь первую оценку сериалу, сезону или серии.</p>" +
        btn("chooseScore", "Оценить сериал", "text") +
        "</div>") +
    "</div></div>"
  );
}
function profileContent() {
  const box = $("#myRecords");
  if (!box) return;
  const term = cleanText(profileTerm);
  const matchTitle = (id) => !term || scoreMatch(titleData(db[id]), term, true);
  if (profileView === "ratings") {
    const hits = scoreEntries(U.rate, db).filter(
      (r) =>
        (scoreKind === "all" || scoreKind === r.kind) &&
        (matchTitle(r.id) || cleanText(r.label).includes(term)),
    );
    hits.sort(
      (a, b) =>
        (scoreOrder === "best"
          ? b.value - a.value
          : scoreOrder === "worst"
            ? a.value - b.value
            : 0) ||
        db[a.id].n.localeCompare(db[b.id].n, "ru") ||
        a.key.localeCompare(b.key, "en", { numeric: true }),
    );
    box.innerHTML = hits.map(ratingRow).join("");
  } else if (profileView === "reviews") {
    box.innerHTML = Object.entries(U.rev)
      .filter(
        ([id, r]) =>
          db[id] && (matchTitle(id) || cleanText(r.t).includes(term)),
      )
      .map(myReviewRow)
      .join("");
  }
  if (!box.childElementCount)
    box.innerHTML =
      '<p class="notFound">Совпадений нет. ' +
      btn("clearRecords", "Сбросить фильтры", "text") +
      "</p>";
}
function profile() {
  if (profileView === "alerts") {
    notificationsPage();
    return;
  }
  if (!["ratings", "reviews", "lists", "overview"].includes(profileView))
    profileView = "overview";
  const ratings = scoreEntries(U.rate, db),
    reviews = Object.keys(U.rev).filter((id) => db[id]);
  let content = "";
  if (profileView === "ratings") {
    content = !ratings.length
      ? invitation(
          "Первые оценки",
          "Оцени сериал целиком или выбери отдельную серию в его карточке.",
          "chooseScore",
          "Оценить сериал",
          ["tt0098936", "tt5753856", "tt14452776"],
        )
      : '<div class="personalTools">' +
        personalSearch("profileSearch", profileTerm, "Сериал или серия") +
        select(
          "scoreKind",
          "Все оценки",
          { series: "Сериалы", season: "Сезоны", episode: "Серии" },
          scoreKind,
        ) +
        select(
          "scoreOrder",
          "По названию",
          { best: "Сначала высокие", worst: "Сначала низкие" },
          scoreOrder,
        ) +
        '</div><div id="myRecords" class="personalRecords"></div>';
  } else if (profileView === "reviews") {
    content = reviews.length
      ? '<div class="personalTools">' +
        personalSearch(
          "profileSearch",
          profileTerm,
          "Название или текст рецензии",
        ) +
        btn("chooseReview", icon("pen") + "Написать рецензию", "pill solid") +
        '</div><div id="myRecords" class="personalRecords"></div>'
      : invitation(
          "Твои рецензии",
          "Расскажи, что зацепило. Ты сам решаешь, какие тексты увидят другие зрители.",
          "chooseReview",
          "Написать рецензию",
          ["tt14452776", "tt0098936", "tt11280740"],
        );
  } else if (profileView === "lists") {
    content = U.lists.length
      ? '<div class="personalTools">' +
        btn("compose", icon("plus") + "Создать подборку", "pill solid") +
        '</div><div class="usergrid">' +
        U.lists.map(userTile).join("") +
        "</div>"
      : invitation(
          "Первая подборка",
          "Собери сериалы на одну тему и расставь их в своём порядке.",
          "compose",
          "Создать подборку",
          ["tt5753856", "tt11280740", "tt0098936"],
        );
  } else content = profileOverview(ratings);
  M.innerHTML =
    '<section class="personalSection">' +
    profileHeader(ratings, reviews.length) +
    content +
    "</section>";
  if (cloud.publicId)
    loadRelation(cloud.publicId, M.querySelector(".relations"));
  profileContent();
}
function settingsPanel() {
  if (!cloud.authenticated)
    return open(
      '<div class="settingsPanel"><h2>Настройки</h2>' +
        languageControl() +
        "</div>",
    );
  open(
    '<div class="settingsPanel"><h2>Настройки профиля</h2><div class="settingsRow"><b>' +
      esc(U.name) +
      "</b>" +
      btn("edit", "Изменить имя", "text") +
      '</div><div class="settingsRow"><b>' +
      (cloud.publicId ? "Открытый профиль" : "Закрытый профиль") +
      "</b>" +
      btn(
        "visibility",
        cloud.publicId ? "Настроить видимость" : "Открыть профиль",
        "text",
      ) +
      "</div>" +
      (cloud.authenticated
        ? btn(
            "photoEdit",
            U.avatar ? "Изменить фото" : "Загрузить фото",
            "text photoAction",
          )
        : "") +
      languageControl() +
      accountPanel() +
      "</div>",
  );
}
function openRating(key) {
  const [id, s, n] = key.split("_");
  if (!db[id]) return;
  if (!s) {
    quickRate(id);
    return;
  }
  detail(id);
  if (!db[id].e[s]) {
    note("Список серий пока недоступен");
    return;
  }
  season = s;
  unit = n === "s" ? "" : n;
  showTab = "episodes";
  renderPanel();
  const target =
    n === "s"
      ? D.querySelector(".seasonScore")
      : D.querySelector("#episode-" + Number(n));
  if (n === "s" && target) target.open = true;
  target?.scrollIntoView({ block: "nearest" });
  target
    ?.querySelector('[aria-pressed="true"]')
    ?.focus({ preventScroll: true });
}
document.addEventListener("input", (event) => {
  if (event.target.id === "librarySearch") {
    libraryTerm = event.target.value;
    libraryResults();
  }
  if (event.target.id === "profileSearch") {
    profileTerm = event.target.value;
    profileContent();
  }
});
document.addEventListener("change", (event) => {
  if (event.target.id === "scoreOrder") {
    scoreOrder = event.target.value || "name";
    profileContent();
  }
  if (event.target.id === "scoreKind") {
    scoreKind = event.target.value || "all";
    profileContent();
  }
});
document.addEventListener("click", (event) => {
  const trigger = event.target.closest("button[data-a]");
  if (!trigger) return;
  const [action, id, key] = trigger.dataset.a.split(":");
  if (action === "clearLibrary") {
    libraryTerm = "";
    library();
  }
  if (action === "clearRecords") {
    profileTerm = "";
    scoreKind = "all";
    scoreOrder = "name";
    profile();
  }
  if (action === "chooseScore") showSelector("quickrate");
  if (action === "settings") settingsPanel();
  if (action === "scoreTarget") openRating(id);
  if (action === "finishNext" && db[id] && nextEp(db[id]) === key) {
    const previousPosition = U.later.indexOf(id);
    markEpisode(id, key, true);
    save();
    library();
    note(nextEp(db[id]) ? "Серия отмечена" : "Сериал просмотрен", () => {
      if (!U.watched[id]?.includes(key)) return;
      markEpisode(id, key, false);
      if (previousPosition !== -1 && !U.later.includes(id))
        U.later.splice(previousPosition, 0, id);
      save();
      library();
    });
  }
});
