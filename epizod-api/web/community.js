async function communityData(params) {
  const res = await fetch("/api/community?" + new URLSearchParams(params), {
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw Object.assign(Error(), { status: res.status });
  return res.json();
}
function badge(p) {
  if (p.avatar)
    return (
      '<span class="viewerBadge">' + photoImage(p.avatar, p.id) + "</span>"
    );
  return (
    '<span class="viewerBadge" style="--h:' +
    (parseInt(p.id.slice(0, 4), 16) % 360) +
    '">' +
    esc(Array.from(p.name)[0].toUpperCase()) +
    "</span>"
  );
}
function personLink(p, subtitle = "") {
  return (
    '<a class="viewerLink" href="#viewer/' +
    p.id +
    '">' +
    badge(p) +
    "<span><b>" +
    esc(p.name) +
    "</b><small>" +
    esc(subtitle) +
    "</small></span>" +
    icon("next") +
    "</a>"
  );
}
function sharedText(r) {
  const body = '<p class="viewerText">' + esc(r.t) + "</p>";
  return r.hide
    ? '<details class="spoilerBox"><summary>Показать спойлер</summary>' +
        body +
        "</details>"
    : body;
}
function visitorActions() {
  if (!cloud.authenticated)
    return '<a href="/login" class="pill solid">Войти в Эпизод</a>';
  return (
    (cloud.publicId
      ? '<a class="pill outline" href="#viewer/' +
        cloud.publicId +
        '">Мой профиль для других</a>'
      : "") +
    btn(
      "visibility",
      cloud.publicId ? "Настроить видимость" : "Открыть свой профиль",
      "pill solid",
    )
  );
}
function setupVisibility(selectWorks = false) {
  if (!cloud.authenticated) return;
  const prefs = U.community || {};
  const reviews = Object.entries(U.rev).filter(([id]) => /^tt\d+$/.test(id));
  open(
    '<h2>Публичный профиль</h2><form id="visibilityForm" class="visibilityForm"><p class="sub">Имя и выбранные материалы будут видны всем, даже без входа. Почта и история просмотров останутся личными. Подписки и комментарии видны всем. Если скрыть профиль, ссылка и подписки перестанут действовать.</p><label>Имя для других зрителей<input class="field" name="alias" maxlength="32" placeholder="Придумай псевдоним" value="' +
      esc(prefs.alias || (cloud.provider === "nick" ? U.name : "")) +
      '"></label><label>О себе<textarea maxlength="240" name="bio">' +
      esc(prefs.bio || "") +
      '</textarea></label><label><input name="shareFavorites" type="checkbox" ' +
      (prefs.shareFavorites ? "checked" : "") +
      '> Показывать любимую четвёрку</label><label><input type="checkbox" name="ratings" ' +
      (prefs.ratings ? "checked" : "") +
      "> Показывать все мои оценки сериалов, сезонов и серий, включая будущие</label><b>Рецензии</b>" +
      (reviews.length
        ? reviews
            .map(
              ([id, r]) =>
                '<label><input type="checkbox" name="share" value="' +
                id +
                '" ' +
                (r.published ? "checked" : "") +
                ">" +
                esc(titleOf(db[id]) || id) +
                "</label>",
            )
            .join("")
        : '<p class="sub">Выбирай, какие рецензии публиковать, при сохранении текста.</p>') +
      (U.lists.length
        ? "<b>Подборки</b>" +
          U.lists
            .map(
              (l, i) =>
                '<label><input name="list" type="checkbox" value="' +
                i +
                '" ' +
                (l.published ? "checked" : "") +
                (!l.items.length ? " disabled" : "") +
                "> " +
                esc(l.name) +
                (l.items.length ? "" : " · пока пусто") +
                "</label>",
            )
            .join("")
        : "") +
      '<div class="actions"><button type="submit" class="pill solid">' +
      (cloud.publicId ? "Сохранить изменения" : "Открыть профиль") +
      "</button>" +
      (cloud.publicId
        ? '<button type="submit" name="hide" class="pill outline">Скрыть профиль</button>'
        : "") +
      '</div><p role="status"></p></form>',
  );
  const form = $("#visibilityForm");
  if (U.avatar)
    form
      .querySelector('label:has([name="shareFavorites"])')
      .insertAdjacentHTML(
        "beforebegin",
        '<label><input type="checkbox" name="showPhoto" ' +
          (prefs.showPhoto ? "checked" : "") +
          "> Показывать фото в профиле</label>",
      );
  const choose = form.querySelector('label:has([name="shareFavorites"])');
  choose.insertAdjacentHTML(
    "beforebegin",
    '<button type="button" class="text chooseWorks">Выбрать топ-4, рецензии и подборки</button>',
  );
  form.querySelector(".chooseWorks").onclick = () => {
    form
      .querySelectorAll(
        '[name="shareFavorites"],[name="list"]:enabled,[name="share"]',
      )
      .forEach((x) => (x.checked = true));
    form.querySelector(".chooseWorks").textContent =
      "✓ Выбрано · проверь и сохрани";
  };
  if (selectWorks) form.querySelector(".chooseWorks").click();
  form.onsubmit = async (e) => {
    e.preventDefault();
    const data = new FormData(form),
      visible = e.submitter?.name !== "hide",
      alias = data.get("alias").trim();
    if (visible && !alias) {
      form.elements.alias.focus();
      form.querySelector("[role=status]").textContent = "Укажи публичное имя";
      return;
    }
    form.querySelectorAll("button").forEach((b) => (b.disabled = true));
    U.community = {
      ...prefs,
      visible,
      showPhoto: data.has("showPhoto"),
      alias,
      ratings: data.has("ratings"),
      bio: String(data.get("bio") || "").trim(),
      shareFavorites: data.has("shareFavorites"),
    };
    U.lists.forEach((list, i) => {
      list.published = data.getAll("list").includes(String(i));
      if (list.published && !list.publicKey)
        list.publicKey = crypto.randomUUID().replaceAll("-", "");
    });
    for (const [id] of reviews)
      U.rev[id].published = data.getAll("share").includes(id);
    save();
    await flushCommunity();
    if (!form.isConnected) return;
    if (!communitySynced()) {
      form.querySelector("[role=status]").textContent =
        "Сервер ещё не подтвердил изменения. Проверь подключение и повтори сохранение.";
      form.querySelectorAll("button").forEach((b) => (b.disabled = false));
      return;
    }
    D.close();
    if (page === "visitor" && !visible) go("profile");
    else draw();
    note(visible ? "Профиль открыт" : "Профиль скрыт");
  };
}
const communitySynced = () =>
  JSON.stringify(cloud.base) === JSON.stringify(librarySnapshot());
async function flushCommunity() {
  for (let n = 0; n < 100 && cloud.busy; n++)
    await new Promise((r) => setTimeout(r, 100));
  if (!cloud.busy) await syncLibrary();
}
async function visitorPage() {
  const id = location.hash.slice(8);
  M.innerHTML =
    '<section class="viewerPage">' +
    (id === cloud.publicId
      ? btn("go:profile", icon("prev") + "Мой профиль", "text")
      : backSearch("users")) +
    '<div id="visitor">Загрузка профиля…</div></section>';
  const box = $("#visitor");
  try {
    const own = id === cloud.publicId;
    if (own) await flushCommunity();
    const p = await communityData({ id });
    if (!box.isConnected) return;
    publicTitles(p.titles);
    const lists = p.lists || [];
    const entries = Object.entries(p.ratings),
      texts = Object.entries(p.reviews);
    const onlyLists = !entries.length && !texts.length && lists.length;
    const both = entries.filter(([key]) => U.rate[key] && !key.includes("_"));
    const common =
      both.length && cloud.publicId !== id
        ? '<p class="sub">Сериалов, которые вы оба оценили · ' +
          both.length +
          "</p>"
        : "";
    function series(i) {
      const title = esc(titleOf(db[i]) || p.titles[i] || i);
      return db[i]
        ? btn(
            "detail:" + i,
            '<img alt="" loading="lazy" src="' +
              img(i) +
              '"><b>' +
              title +
              "</b>",
            "viewerTitle",
          )
        : "<b>" + title + "</b>";
    }
    function comparison(i, value) {
      if (!value) return "";
      const mine =
        U.rate[i] && cloud.publicId !== id
          ? "<small>У тебя · " + U.rate[i] + "/10</small>"
          : "";
      return (
        '<div class="compareScore"><strong>' +
        value +
        "/10</strong>" +
        mine +
        "</div>"
      );
    }
    const groups = new Map();
    for (const [key, val] of entries) {
      const [i, s, n] = key.split("_");
      if (!groups.has(i)) groups.set(i, { units: [] });
      const group = groups.get(i);
      if (!s) group.main = val;
      else
        group.units.push(
          '<div class="row"><span>Сезон ' +
            s +
            (n === "s" ? "" : " · Серия " + n) +
            "</span><b>" +
            val +
            "/10</b></div>",
        );
    }
    const hiddenWorks =
      own &&
      ((U.topFour?.length && !U.community?.shareFavorites) ||
        U.lists.some((x) => x.items.length && !x.published) ||
        Object.values(U.rev).some((x) => x.t && !x.published));
    box.innerHTML =
      (own
        ? '<div class="previewRibbon"><div><b>Как видят другие</b><p>' +
          (!communitySynced()
            ? "Сохранение не завершено. Здесь последняя версия с сервера."
            : hiddenWorks
              ? "Часть материалов видна только тебе. Выбери, что показать в профиле."
              : "Здесь только то, что ты разрешил показать.") +
          "</p></div><div>" +
          (hiddenWorks
            ? btn("selectWorks", "Выбрать материалы", "pill solid")
            : "") +
          btn("visibility", "Видимость", "pill outline") +
          "</div></div>"
        : "") +
      '<div class="viewerHead">' +
      badge(p) +
      "<h1>" +
      esc(p.name) +
      "</h1>" +
      btn("shareviewer", "Скопировать ссылку", "pill outline") +
      "</div>" +
      (p.bio ? '<p class="publicBio">' + esc(p.bio) + "</p>" : "") +
      relationship(id) +
      favoriteStrip(p.favorite) +
      common +
      '<div class="viewerTabs">' +
      btn(
        "viewtab:texts",
        "Рецензии · " + texts.length,
        "pill " + (texts.length ? "solid" : "outline"),
      ) +
      btn(
        "viewtab:rates",
        "Оценки · " + entries.length,
        "pill " + (!texts.length && !onlyLists ? "solid" : "outline"),
      ) +
      (lists.length
        ? btn(
            "viewtab:publicLists",
            "Подборки · " + lists.length,
            "pill " + (onlyLists ? "solid" : "outline"),
          )
        : "") +
      '</div><div class="findGrid setsGrid" id="publicLists" ' +
      (onlyLists ? "" : "hidden") +
      ">" +
      lists.map((l) => listPreview(l, listUrl(id, l), p.name)).join("") +
      "</div>" +
      '<div id="texts" ' +
      (!texts.length ? "hidden" : "") +
      ">" +
      (texts
        .map(
          ([i, r]) =>
            '<article><div class="row">' +
            series(i) +
            comparison(i, p.ratings[i]) +
            "</div>" +
            sharedText(r) +
            threadLink(id, i) +
            "</article>",
        )
        .join("") || '<p class="sub">Публичных рецензий пока нет.</p>') +
      "</div>" +
      '<div id="rates" ' +
      (texts.length || onlyLists ? "hidden" : "") +
      ">" +
      ([...groups]
        .map(
          ([i, g]) =>
            '<article><div class="row">' +
            series(i) +
            comparison(i, g.main) +
            "</div>" +
            (g.units.length
              ? "<details><summary>Сезоны и серии · " +
                g.units.length +
                "</summary>" +
                g.units.join("") +
                "</details>"
              : "") +
            "</article>",
        )
        .join("") || '<p class="sub">Публичных оценок пока нет.</p>') +
      "</div>";
    loadRelation(id, box.querySelector(".relations"));
  } catch (e) {
    box.textContent =
      e.status === 404
        ? "Профиль скрыт или не существует."
        : "Не удалось загрузить профиль. Попробуй позже.";
  }
}
async function opinions(offset = 0) {
  const box = $("#opinions"),
    id = current;
  if (!box) return;
  try {
    const { people, more, stats } = await communityData({ show: id, offset });
    if (!offset)
      box.innerHTML =
        "<h3>Зрители Эпизода</h3>" +
        (stats.votes
          ? '<p class="sub">Средняя оценка · ' +
            stats.average +
            " из 10 &nbsp; / &nbsp; Голосов · " +
            stats.votes +
            "</p>" +
            scoreBars(stats.counts)
          : "") +
        (!people.length
          ? '<p class="sub">Публичных оценок и рецензий пока нет.</p>'
          : "");
    box.querySelector(".moreView")?.remove();
    box.insertAdjacentHTML(
      "beforeend",
      people
        .map(
          (p) =>
            "<article>" +
            personLink(
              p,
              p.score ? "Оценка · " + p.score + "/10" : "Рецензия",
            ) +
            (p.review ? sharedText(p.review) + threadLink(p.id, id) : "") +
            "</article>",
        )
        .join("") +
        (more
          ? btn(
              "moreopinions:" + (offset + 20),
              "Показать ещё",
              "pill outline moreView",
            )
          : ""),
    );
  } catch {
    box.innerHTML = btn("moreopinions:0", "Загрузить мнения ещё раз", "text");
  }
}
document.addEventListener("click", async (e) => {
  const link = e.target.closest('a[href^="#viewer/"],a[href^="#person/"]');
  if (link && link.hash === location.hash) {
    D.close();
    return;
  }
  const b = e.target.closest("[data-a]");
  if (!b) return;
  const [action, value] = b.dataset.a.split(":");
  if (action === "visibility") setupVisibility();
  if (action === "selectWorks") setupVisibility(true);

  if (action === "moreopinions") opinions(+value);
  if (action === "shareviewer") {
    try {
      await navigator.clipboard.writeText(location.href);
      note("Ссылка скопирована");
    } catch {
      open(
        '<h2>Ссылка на страницу</h2><input readonly class="field" value="' +
          esc(location.href) +
          '">',
      );
      D.querySelector("input").select();
    }
  }
  if (action === "viewtab") {
    $("#texts").hidden = value !== "texts";
    $("#rates").hidden = value !== "rates";
    if ($("#publicLists")) $("#publicLists").hidden = value !== "publicLists";
    document
      .querySelectorAll(".viewerTabs button")
      .forEach(
        (x) => (x.className = "pill " + (x === b ? "solid" : "outline")),
      );
  }
});
