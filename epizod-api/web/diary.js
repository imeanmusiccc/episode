function stars(n) {
  return n
    ? '<span class="starRead" aria-label="' +
        n +
        ' из 10"><span>' +
        "★".repeat(Math.floor(n / 2)) +
        "</span>" +
        (n % 2 ? "½" : "") +
        "</span>"
    : "";
}
function rateStars(key, value, action = "score") {
  const star = icon("star");
  return (
    '<div class="starInput">' +
    Array.from(
      { length: 10 },
      (_, i) =>
        '<button type="button" class="starPart ' +
        (i < value ? "lit " : "") +
        (i % 2 ? "rightHalf" : "leftHalf") +
        '" aria-label="' +
        (i + 1) +
        ' из 10" title="' +
        (i + 1) +
        '/10" data-a="' +
        action +
        ":" +
        key +
        ":" +
        (i + 1) +
        '" aria-pressed="' +
        (value === i + 1) +
        '">' +
        star +
        "</button>",
    ).join("") +
    "</div>"
  );
}
function localDay() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
const niceDate = (n, full = false) =>
  new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: full ? "long" : "short",
    year: "numeric",
  }).format(new Date(typeof n === "string" ? n + "T12:00:00" : n));
function setWatched(i, on = true) {
  if (on) {
    if (!U.seen.includes(i)) U.seen.unshift(i);
    U.watched[i] = allEp(db[i]);
    U.later = U.later.filter((v) => v !== i);
  } else {
    U.seen = U.seen.filter((v) => v !== i);
    U.watched[i] = [];
  }
}
// The series page and the one-tap library action must advance the same state.
function markEpisode(id, key, on) {
  const keys = allEp(db[id]);
  const watched = new Set(U.seen.includes(id) ? keys : U.watched[id]);
  if (!keys.includes(key)) return;
  if (on) watched.add(key);
  else watched.delete(key);
  if (keys.every((k) => watched.has(k))) {
    setWatched(id);
    return;
  }
  U.watched[id] = [...watched];
  U.seen = U.seen.filter((v) => v !== id);
  if (on) U.later = U.later.filter((v) => v !== id);
}
function quickButtons(id) {
  return (
    '<div class="posterTools">' +
    round(
      "marked:" + id,
      "eye",
      U.seen.includes(id) ? "Снять отметку" : "Просмотрено",
      U.seen.includes(id) ? "isActive" : "",
    ) +
    round(
      "heartShow:" + id,
      "heart",
      U.likes.includes(id) ? "Убрать из любимых" : "В любимые",
      U.likes.includes(id) ? "isActive" : "",
    ) +
    round("log:" + id, "plus", "Записать просмотр") +
    "</div>"
  );
}
function refreshPosts(i) {
  document
    .querySelectorAll('.cardlink[data-a="detail:' + i + '"]')
    .forEach((el) => {
      el.closest(".card").outerHTML = card(i);
    });
  if (page === "mine") library();
  if (page === "profile" && !D.open && profileView !== "alerts") profile();
  if (page === "home" && $("#ongoing")) $("#ongoing").innerHTML = ongoing();
  if (page === "diary") diaryPage();
}
let topDraft = [],
  diaryFilter = "",
  diaryYear = "",
  logScore = 0,
  editLogId = "",
  logShow = "";
function selectShow(mode) {
  const container = $("#showMatches");
  if (!container) return;
  const q = $("#titleSearch").value.trim(),
    preferred = [
      ...new Set([
        ...inProgress(),
        ...U.later,
        ...U.likes,
        ...U.seen,
        ...trend,
        ...Object.keys(db),
      ]),
    ].filter((i) => db[i] && (mode !== "pin" || !topDraft.includes(i)));
  const matches = preferred.filter((i) => !q || match(db[i], q));
  if (q)
    matches.sort(
      (a, b) =>
        scoreMatch(titleData(db[b]), cleanText(q), true) -
        scoreMatch(titleData(db[a]), cleanText(q), true),
    );
  container.innerHTML =
    matches
      .slice(0, 18)
      .map((i) =>
        btn(
          mode + ":" + i,
          posterTag(i, true) +
            "<span>" +
            fmt(db[i]) +
            "<small>" +
            esc(db[i].y) +
            "</small></span>" +
            icon("plus"),
          "showChoice",
        ),
      )
      .join("") || '<p class="sub">Сериал не найден.</p>';
}
function showSelector(mode) {
  const pin = mode === "pin";
  open(
    "<h2>" +
      (pin
        ? "Любимая четвёрка"
        : mode === "quickrate"
          ? "Оценить сериал"
          : mode === "readmine"
            ? "Написать рецензию"
            : "Записать просмотр") +
      "</h2>" +
      (pin
        ? '<p class="sub pad">Выбери до четырёх сериалов по порядку.</p><div id="topDraft"></div>'
        : mode === "log" && page !== "diary"
          ? '<a class="text diaryShortcut" href="#diary">Мой дневник →</a>'
          : "") +
      '<input autocomplete="off" type="search" class="field pad" id="titleSearch" aria-label="Найти сериал" placeholder="Название сериала" data-mode="' +
      mode +
      '"><div id="showMatches"></div>' +
      (pin
        ? (cloud.publicId
            ? '<label class="inlineChoice"><input type="checkbox" id="publishTop" ' +
              (U.community?.shareFavorites ? "checked" : "") +
              "> Показывать четвёрку в профиле</label>"
            : "") +
          '<div class="pinFooter">' +
          btn("keepPins", "Сохранить", "pill solid") +
          "</div>"
        : ""),
  );
  if (pin) renderTop();
  else selectShow(mode);
  $("#titleSearch").focus({ preventScroll: true });
}
function renderTop() {
  $("#topDraft").innerHTML = topDraft
    .map((i) =>
      btn(
        "unpin:" + i,
        '<img alt="' + fmt(db[i]) + '" src="' + img(i) + '">' + icon("x"),
        "unpin",
        "Убрать " + titleOf(db[i]),
      ),
    )
    .join("");
  $("#titleSearch").hidden = topDraft.length === 4;
  $("#showMatches").hidden = topDraft.length === 4;
  selectShow("pin");
}
function favoriteStrip(ids, edit = false) {
  const l = (ids || []).filter((i) => db[i]).slice(0, 4);
  if (!edit && !l.length) return "";
  return (
    '<div class="topFour"><div class="head"><h2>Любимая четвёрка</h2>' +
    (edit ? btn("pickTop", l.length ? "Изменить" : "Выбрать", "text") : "") +
    '</div><div class="fourGrid">' +
    cards(l) +
    (edit
      ? Array.from({ length: 4 - l.length }, (_, n) =>
          btn(
            "pickTop",
            icon("plus"),
            "emptyPin",
            "Выбрать сериал " + (n + l.length + 1),
          ),
        ).join("")
      : "") +
    "</div></div>"
  );
}
function scoreBars(counts) {
  return (
    '<div class="chartBars">' +
    counts
      .map(
        (n, j) =>
          '<span title="' +
          (j + 1) +
          " из 10 · " +
          n +
          '"><small>' +
          n +
          '</small><i style="height:' +
          Math.max(3, Math.round((n / Math.max(...counts)) * 90)) +
          'px"></i><b>' +
          (j + 1) +
          "</b></span>",
      )
      .join("") +
    "</div>"
  );
}
function logEditor(id, entry = null) {
  const a = db[id];
  if (!a) return;
  logShow = id;
  editLogId = entry?.id || "";
  logScore = entry?.score ?? U.rate[id] ?? 0;
  const rewatch = entry
    ? entry.rewatch
    : U.seen.includes(id) || U.diary?.some((x) => x.show === id);
  open(
    '<form id="logForm"><div class="logHeader"><img src="' +
      img(id) +
      '" alt=""><div><small>' +
      (entry ? "Изменить запись" : "Записать просмотр") +
      "</small><h2>" +
      fmt(a) +
      '</h2><p class="sub">' +
      esc(a.y) +
      '</p></div></div><div class="logDetails"><label>Дата просмотра<input type="date" name="date" class="field" required max="' +
      localDay() +
      '" value="' +
      (entry?.day || localDay()) +
      '"></label><label class="tickLabel"><input name="repeat" type="checkbox" ' +
      (rewatch ? "checked" : "") +
      '> Пересмотр</label></div><div id="logStars"></div><label>Заметка<textarea name="text" maxlength="4000" placeholder="Что запомнилось?">' +
      esc(entry?.text || "") +
      '</textarea></label><label>Теги<input name="tags" class="field" maxlength="180" placeholder="через запятую" value="' +
      esc(entry?.tags?.join(", ") || "") +
      '"></label><div class="logChecks"><label class="tickLabel"><input name="spoiler" type="checkbox" ' +
      (entry?.spoiler ? "checked" : "") +
      "> Есть спойлеры</label>" +
      (cloud.publicId
        ? '<label class="tickLabel"><input name="publish" type="checkbox"> ' +
          (U.rev[id]
            ? "Заменить рецензию этой заметкой и опубликовать"
            : "Опубликовать заметку как рецензию") +
          "</label>"
        : "") +
      '</div><p class="sub">' +
      (cloud.authenticated
        ? "Дата и теги видны только тебе."
        : "Дневник сохранится в этом браузере.") +
      '</p><div class="actions pad"><button type="submit" class="pill solid">Сохранить</button>' +
      (entry
        ? '<button type="button" data-a="deleteLog:' +
          entry.id +
          '" class="text">Удалить запись</button>'
        : "") +
      "</div></form>",
  );
  renderLogScore();
}
function renderLogScore() {
  $("#logStars").innerHTML =
    rateStars(logShow, logScore, "logStar") +
    '<button type="button" class="text" data-a="clearLog">' +
    (logScore ? logScore + "/10 · Снять" : "Без оценки") +
    "</button>";
}
function diaryRows() {
  const q = cleanText(diaryFilter);
  const list = (U.diary || [])
    .filter(
      (e) =>
        db[e.show] &&
        (!diaryYear || e.day.startsWith(diaryYear)) &&
        (!q ||
          [db[e.show].n, db[e.show].o, e.text, ...e.tags]
            .map(cleanText)
            .some((s) => s.includes(q))),
    )
    .sort((a, b) => b.day.localeCompare(a.day) || b.at - a.at);
  let last = "";
  $("#diaryRows").innerHTML =
    list
      .map((e) => {
        const a = db[e.show],
          month = e.day.slice(0, 7);
        const divider =
          last !== month
            ? "<h3>" +
              new Intl.DateTimeFormat("ru-RU", {
                month: "long",
                year: "numeric",
              }).format(new Date(e.day + "T12:00:00")) +
              "</h3>"
            : "";
        last = month;
        return (
          divider +
          '<article class="diaryRow"><time datetime="' +
          e.day +
          '">' +
          e.day.slice(-2) +
          '</time><button class="diaryPoster" data-a="detail:' +
          e.show +
          '"><img alt="' +
          fmt(a) +
          '" src="' +
          img(e.show) +
          '"></button><div>' +
          btn("detail:" + e.show, fmt(a), "diaryTitle") +
          '<div class="row wrap diaryInfo">' +
          stars(e.score) +
          (e.rewatch ? '<span class="sub">Пересмотр</span>' : "") +
          "</div>" +
          (e.text ? sharedText({ t: e.text, hide: e.spoiler }) : "") +
          '<div class="tagRow">' +
          e.tags.map((t) => btn("tagFilter", esc(t), "tag")).join("") +
          "</div></div>" +
          round("editLog:" + e.id, "pen", "Изменить запись") +
          "</article>"
        );
      })
      .join("") ||
    empty(
      (U.diary || []).length ? "Совпадений нет" : "Первая запись",
      "Сохрани дату просмотра, оценку и свои впечатления.",
      "log",
      "Записать просмотр",
    );
}
function diaryPage() {
  const years = [...new Set((U.diary || []).map((e) => e.day.slice(0, 4)))]
    .sort()
    .reverse();
  if (!years.includes(diaryYear)) diaryYear = "";
  if (!U.diary?.length) {
    M.innerHTML =
      libraryHeading("diary") +
      '<section class="diaryPage diaryContent"><div class="feedEmpty diaryIntro"><h2>Когда ты это смотрел?</h2><p>Запиши дату, добавь оценку и пару слов о серии или сериале. Каждый пересмотр можно сохранить отдельно. Дневник видишь только ты.</p>' +
      btn("log", icon("plus") + "Записать просмотр", "pill solid") +
      "</div></section>";
    return;
  }
  M.innerHTML =
    libraryHeading("diary") +
    '<section class="diaryPage diaryContent"><div class="diaryFilter"><input type="search" class="field" id="diaryQuery" placeholder="Сериал, заметка или тег" value="' +
    esc(diaryFilter) +
    '" aria-label="Поиск по дневнику">' +
    select(
      "diaryYear",
      "Все годы",
      Object.fromEntries(years.map((y) => [y, y])),
      diaryYear,
    ) +
    '</div><div id="diaryRows"></div></section>';
  diaryRows();
}
document.addEventListener("input", (e) => {
  if (e.target.id === "titleSearch") selectShow(e.target.dataset.mode);
  if (e.target.id === "diaryQuery") {
    diaryFilter = e.target.value;
    diaryRows();
  }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "diaryYear") {
    diaryYear = e.target.value;
    diaryRows();
  }
});
document.addEventListener("submit", (e) => {
  if (e.target.id !== "logForm") return;
  e.preventDefault();
  const form = new FormData(e.target),
    id = logShow,
    day = form.get("date"),
    text = form.get("text").trim();
  if (!day || day > localDay()) return;
  if (form.has("publish") && !text) {
    e.target.elements.text.focus();
    return;
  }
  const tags = [
    ...new Set(
      form
        .get("tags")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ];
  const entry = {
    id: editLogId || crypto.randomUUID(),
    at: Date.now(),
    show: id,
    day,
    text,
    tags,
    spoiler: form.has("spoiler"),
    rewatch: form.has("repeat"),
    score: logScore,
  };
  U.diary = [entry, ...(U.diary || []).filter((x) => x.id !== entry.id)];
  setWatched(id);
  const latest = U.diary
    .filter((x) => x.show === id && x.score)
    .sort((a, b) => b.day.localeCompare(a.day) || b.at - a.at)[0];
  if (latest && latest.id === entry.id) U.rate[id] = logScore;
  if (form.has("publish"))
    U.rev[id] = { t: text, hide: entry.spoiler, published: true };
  save();
  D.close();
  refreshPosts(id);
  note("Сохранено в дневнике");
});
document.addEventListener("click", async (e) => {
  const button = e.target.closest("button[data-a]");
  if (!button) return;
  const [action, id, n] = button.dataset.a.split(":");
  if (action === "marked") {
    setWatched(id, !U.seen.includes(id));
    save();
    refreshPosts(id);
  }
  if (action === "heartShow") {
    flip(U.likes, id);
    refreshPosts(id);
  }
  if (action === "pickTop") {
    topDraft = [...(U.topFour || [])].filter((i) => db[i]);
    showSelector("pin");
  }
  if (action === "pin" && topDraft.length < 4) {
    topDraft.push(id);
    $("#titleSearch").value = "";
    renderTop();
  }
  if (action === "unpin") {
    topDraft = topDraft.filter((i) => i !== id);
    renderTop();
  }
  if (action === "keepPins") {
    U.topFour = [...topDraft];
    if ($("#publishTop") && U.community)
      U.community.shareFavorites = $("#publishTop").checked;
    save();
    D.close();
  }
  if (action === "log") id ? logEditor(id) : showSelector("log");
  if (action === "logStar") {
    logScore = Number(n);
    renderLogScore();
  }
  if (action === "clearLog") {
    logScore = 0;
    renderLogScore();
  }
  if (action === "editLog") {
    const entry = U.diary.find((v) => v.id === id);
    if (entry) logEditor(entry.show, entry);
  }
  if (action === "deleteLog")
    open(
      '<h2>Удалить запись?</h2><p class="sub pad">Оценка, отметка просмотра и рецензия останутся.</p><div class="actions pad">' +
        btn("confirmLog:" + id, "Удалить", "pill solid") +
        btn("close", "Отмена", "pill outline") +
        "</div>",
    );
  if (action === "confirmLog") {
    diaryFilter = "";
    U.diary = U.diary.filter((v) => v.id !== id);
    save();
    D.close();
    diaryPage();
  }
  if (action === "tagFilter") {
    diaryFilter = button.textContent;
    $("#diaryQuery").value = diaryFilter;
    diaryRows();
  }
  if (action === "shareShow") copyPage(location.origin + "/#show/" + id);
});
async function copyPage(url) {
  try {
    await navigator.clipboard.writeText(url);
    note("Ссылка скопирована");
  } catch {
    open(
      '<h2>Ссылка на страницу</h2><input readonly class="field pad" value="' +
        esc(url) +
        '">',
    );
    D.querySelector("input").select();
  }
}
