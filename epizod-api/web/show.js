let showTab = "overview";
let reviewDraft = null;
function scoreControl(key, label) {
  const value = U.rate[key];
  const choices = rateStars(key, value);
  return (
    '<div class="scorebox" data-score="' +
    key +
    '"><div class="row"><b>' +
    label +
    "</b>" +
    (value
      ? btn("score:" + key + ":0", value + "/10 · Снять", "text")
      : "<small>½ звезды = 1 балл</small>") +
    '</div><div class="rates" role="group" aria-label="' +
    label +
    '">' +
    choices +
    "</div></div>"
  );
}
function showSummary(a) {
  const stats = [
    a.y,
    type(a),
    runtimeText(a),
    ...a.g.slice(0, 2).map((g) => genre[g] || g),
  ].filter(Boolean);
  return (
    '<div class="showhead">' +
    posterButton(a.i) +
    "<div><h2>" +
    fmt(a) +
    '</h2><p class="sub">' +
    stats.map(esc).join(" · ") +
    '</p><div class="showactions">' +
    saveBtn(a.i, true).replace("hollow", "outline") +
    round("like", "heart", "Любимые", U.likes.includes(a.i) ? "saved" : "") +
    btn("add", "В подборку", "pill outline") +
    round("shareShow:" + a.i, "share", "Скопировать ссылку") +
    "</div></div></div>"
  );
}
function quickRate(i) {
  const a = db[i];
  current = i;
  open(
    '<div class="quickRate"><div class="quickHead"><img alt="" src="' +
      img(i) +
      '"><div><h2>' +
      fmt(a) +
      '</h2><p class="sub">' +
      esc([a.y, type(a)].join(" · ")) +
      "</p></div></div>" +
      scoreControl(i, "Оценка сериала") +
      (!U.seen.includes(i) && !U.watched[i]?.length
        ? '<p class="sub rateHint">С оценкой сериал попадёт в просмотренные.</p>'
        : "") +
      '<div class="actions">' +
      btn(
        "readmine:" + i,
        U.rev[i] ? "Моя рецензия" : "Написать рецензию",
        "text",
      ) +
      btn("close", "Готово", "pill solid") +
      "</div></div>",
  );
  (
    D.querySelector(".rates .lit[aria-pressed=true]") ||
    D.querySelector(".rates button")
  )?.focus({ preventScroll: true });
}
function overview(a) {
  return (
    scoreControl(a.i, "Оценка сериала") +
    '<div class="reviewShortcuts">' +
    btn("log:" + a.i, icon("plus") + "Записать просмотр", "text") +
    btn("showtab:review", "Рецензии зрителей", "text audienceLink") +
    "</div>" +
    '<div class="synopsis"><p>' +
    descriptionFor(a) +
    "</p>" +
    detailStatus(a) +
    castPreview(a) +
    "</div>" +
    '<div class="row wrap">' +
    btn(
      "seen",
      (U.seen.includes(a.i) ? icon("check") : "") + "Просмотрено",
      "pill outline " + (U.seen.includes(a.i) ? "active" : ""),
    ) +
    '<a class="text" href="https://www.imdb.com/title/' +
    a.i +
    '/" target="_blank" rel="noopener">IMDb ' +
    esc(a.r || "") +
    "</a></div>" +
    (allEp(a).length
      ? '<div class="overviewprogress">' +
        progress(a) +
        btn("showtab:episodes", "Перейти к сериям", "pill solid") +
        "</div>"
      : "")
  );
}
function episodeRows(a) {
  return a.e[season]
    .map(([n, title, average]) => {
      const key = a.i + "_" + season + "_" + n;
      const viewed = did(a.i, season, n);
      const expanded = String(n) === unit;
      return (
        '<div class="episodeLine ' +
        (expanded ? "expanded" : "") +
        '" id="episode-' +
        n +
        '"><div class="episodeBar">' +
        '<button data-a="unit:' +
        n +
        '" class="episodeTitle" aria-expanded="' +
        expanded +
        '"><span class="epno">' +
        String(n).padStart(2, "0") +
        '</span><span class="epname">' +
        esc(title || "Серия " + n) +
        "</span>" +
        (average
          ? '<small title="Оценка зрителей">' + esc(average) + "</small>"
          : "") +
        '<span class="mineScore">' +
        (U.rate[key] ? icon("star") + U.rate[key] : "Оценить") +
        "</span></button>" +
        btn(
          "watch:" + n,
          icon("check"),
          "mark " + (viewed ? "done" : ""),
          viewed ? "Снять отметку" : "Серия просмотрена",
        ) +
        "</div>" +
        (expanded ? scoreControl(key, "Серия " + n + " · моя оценка") : "") +
        "</div>"
      );
    })
    .join("");
}
function seasonPanel(a) {
  if (!season)
    return (
      detailStatus(a) || '<p class="sub pad">Список серий пока недоступен.</p>'
    );
  const entries = a.e[season],
    prefix = a.i + "_" + season + "_";
  const viewed = entries.filter(([n]) => did(a.i, season, n)).length;
  const options = Object.keys(a.e)
    .map(
      (num) =>
        '<option value="' +
        num +
        '" ' +
        (num === season ? "selected" : "") +
        ">Сезон " +
        num +
        "</option>",
    )
    .join("");
  const graph = entries.some((row) => row[2])
    ? '<details class="trendGraph"><summary>Рейтинг по сериям</summary><div class="graph">' +
      entries
        .map(
          ([n, , r]) =>
            '<button data-a="chartunit:' +
            n +
            '" title="Серия ' +
            n +
            '" style="height:' +
            (r ? r * 10 : 19) +
            '%">' +
            (r || "—") +
            "</button>",
        )
        .join("") +
      "</div><small>Оценки зрителей · " +
      (a.u ? "TVMaze" : "Cinemeta") +
      "</small></details>"
    : "";
  return (
    '<div class="row seasonNav"><select id="season" aria-label="Выбери сезон">' +
    options +
    "</select><small>" +
    viewed +
    " из " +
    entries.length +
    " просмотрено</small></div>" +
    '<details class="seasonScore"><summary>Моя оценка сезона <span>' +
    (U.rate[prefix + "s"] ? U.rate[prefix + "s"] + "/10" : "Оценить") +
    "</span></summary>" +
    scoreControl(prefix + "s", "Сезон " + season) +
    "</details>" +
    graph +
    '<div class="episodeList">' +
    episodeRows(a) +
    "</div>"
  );
}
function reviewPanel() {
  const r = U.rev[current];
  return (
    "<h3>Моя рецензия</h3>" +
    (!cloud.authenticated
      ? '<p class="sub">Сохраняется на этом устройстве. <a href="/login">Войти</a></p>'
      : !U.community?.visible
        ? '<p class="sub">Видно только тебе. ' +
          btn("visibility", "Настроить профиль", "text") +
          "</p>"
        : "") +
    '<div id="review" class="pad">' +
    (r && !reviewDraft
      ? '<div class="review">' +
        (r.hide ? btn("reveal", "Показать спойлер", "text") : esc(r.t)) +
        '</div><div class="actions pad"><small>' +
        (r.published && U.community?.visible ? "Видно всем" : "Только мне") +
        "</small>" +
        btn("editrev", "Изменить", "text") +
        btn("delrev", "Удалить", "text") +
        '</div><div class="myReviewLink">' +
        btn("go:profile/reviews", "Все мои рецензии " + icon("next"), "text") +
        "</div>"
      : formRev()) +
    '</div><div id="opinions">Загружаем мнения…</div>'
  );
}
function renderPanel() {
  const a = db[current];
  D.querySelectorAll(".showtabs button").forEach((button) =>
    button.classList.toggle("on", button.dataset.a === "showtab:" + showTab),
  );
  $("#showpanel").innerHTML =
    showTab === "cast"
      ? castPanel(a)
      : showTab === "episodes"
        ? seasonPanel(a)
        : showTab === "review"
          ? reviewPanel()
          : overview(a);
  if (showTab === "overview") {
    const link = D.querySelector(".audienceLink");
    communityData({ show: current, summary: 1 })
      .then(({ stats }) => {
        if (link?.isConnected && stats.votes)
          link.textContent =
            "Зрители · " + stats.average + "/10 · Читать отзывы";
      })
      .catch(() => {});
  }
  if (showTab === "review") {
    const box = $("#opinions");
    (cloud.authenticated ? flushCommunity() : Promise.resolve()).then(() => {
      if (box.isConnected) opinions();
    });
  }
  if (showTab === "review" && reviewDraft && $("#rev")) {
    $("#rev").value = reviewDraft.t;
    $("#spoiler").checked = reviewDraft.hide;
    if ($("#publishReview"))
      $("#publishReview").checked = reviewDraft.published;
  }
}
function detail(i, reset = true) {
  const a = db[i];
  if (!a) {
    open('<div id="loadingTitle">Загружаем сериал…</div>');
    loadTitle(i);
    return;
  }
  if (reset) {
    missingDetails.delete(i);
    current = i;
    showTab = "overview";
    reviewDraft = null;
    const next = nextEp(a);
    season = next?.split("-")[0] || Object.keys(a.e)[0] || "";
    unit = "";
  }
  open(
    '<div class="showbody">' +
      showSummary(a) +
      '<div class="showtabs">' +
      btn("showtab:overview", "Сериал") +
      btn("showtab:episodes", "Серии") +
      (Object.keys(credits[i] || {}).length
        ? btn("showtab:cast", "Команда")
        : "") +
      btn("showtab:review", "Отзывы") +
      '</div><div id="showpanel"></div></div>',
  );
  renderPanel();
  if (needsDetails(a)) loadTitle(i);
  else if (reset) localizeSavedTitle(a);
}
function updateEpisode(n, scroll = false) {
  const previous = $("#episode-" + n);
  const position = previous?.getBoundingClientRect().top;
  $(".episodeList").innerHTML = episodeRows(db[current]);
  const next = $("#episode-" + n);
  if (next && position !== undefined)
    D.scrollTop += next.getBoundingClientRect().top - position;
  if (scroll) next?.scrollIntoView({ block: "nearest" });
}
function epRender() {
  const openPanels = [...D.querySelectorAll("details[open]")].map(
    (el) => el.className,
  );
  const position = D.scrollTop;
  renderPanel();
  for (const name of openPanels) {
    const el = D.querySelector("details." + name);
    if (el) el.open = true;
  }
  D.scrollTop = position;
}
document.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-a]");
  if (!button) return;
  const [action, value, score] = button.dataset.a.split(":");
  if (action === "showtab") {
    if ($("#rev"))
      reviewDraft = {
        t: $("#rev").value,
        hide: $("#spoiler").checked,
        published: !!$("#publishReview")?.checked,
      };
    showTab = value;
    renderPanel();
    D.scrollTop = 0;
  }
  if (action === "score") {
    if (+score) {
      U.rate[value] = +score;
      if (db[value] && !U.watched[value]?.length) setWatched(value);
      if (db[value]) {
        U.later = U.later.filter((v) => v !== value);
        const button = D.querySelector(".showactions button");
        if (button)
          button.outerHTML = saveBtn(value, true).replace("hollow", "outline");
      }
    } else delete U.rate[value];
    save();
    if (button.closest(".quickRate")) {
      button.closest(".scorebox").outerHTML = scoreControl(
        value,
        "Оценка сериала",
      );
      if (+score) D.querySelector(".rateHint")?.remove();
      D.querySelector(".rates .lit[aria-pressed=true]")?.focus({
        preventScroll: true,
      });
    } else if (button.closest(".episodeLine")) updateEpisode(unit);
    else epRender();
  }
  if (action === "chartunit") {
    unit = value;
    updateEpisode(value, true);
  }
});
