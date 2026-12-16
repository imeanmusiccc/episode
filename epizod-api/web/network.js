async function social(params, post = false) {
  const response = await fetch(
    "/api/social" + (post ? "" : "?" + new URLSearchParams(params)),
    {
      cache: "no-store",
      signal: AbortSignal.timeout(14000),
      ...(post
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(params),
          }
        : {}),
    },
  );
  if (!response.ok) throw Object.assign(Error(), { status: response.status });
  return response.json();
}
function threadLink(id, item, label = "Обсудить") {
  return (
    '<a class="discussionLink" href="#thread/' +
    id +
    "/" +
    item +
    '">' +
    icon("chat") +
    label +
    "</a>"
  );
}
function publicGate() {
  if (cloud.publicId && U.community?.visible) return true;
  if (!cloud.authenticated)
    open(
      '<h2>Войди в Эпизод</h2><p class="pad">Чтобы подписываться и обсуждать сериалы, нужен профиль.</p><div class="actions pad"><a class="pill solid" href="/register">Регистрация</a><a class="pill outline" href="/login">Войти</a></div>',
    );
  else setupVisibility();
  return false;
}
function relationship(id) {
  return '<div class="relations" data-rel="' + id + '"></div>';
}
async function loadRelation(id, node, stats = null) {
  if (!node) return;
  try {
    const rel = stats || (await social({ action: "stats", author: id }));
    if (!node.isConnected) return;
    node.innerHTML =
      btn(
        "relations:following:" + id,
        "<strong>" + rel.following + "</strong> Подписки",
        "statLink",
      ) +
      btn(
        "relations:followers:" + id,
        "<strong>" + rel.followers + "</strong> Подписчики",
        "statLink",
      ) +
      (id !== cloud.publicId
        ? btn(
            "follow:" + id + ":" + (rel.subscribed ? 0 : 1),
            rel.subscribed ? "Отписаться" : "Подписаться",
            "pill " + (rel.subscribed ? "outline" : "solid"),
          )
        : "");
  } catch {
    node.innerHTML = btn("retryRel:" + id, "Загрузить подписки", "text");
  }
}
async function listConnections(action, id, offset = 0) {
  if (!offset)
    open(
      "<h2>" +
        (action === "followers" ? "Подписчики" : "Подписки") +
        '</h2><div class="contacts pad"></div>',
    );
  const node = D.querySelector(".contacts");
  if (!node) return;
  node.querySelector(".loadConnections")?.remove();
  try {
    const r = await social({ action, author: id, offset });
    node.insertAdjacentHTML(
      "beforeend",
      r.entries.map((p) => personLink(p)).join("") ||
        '<p class="sub">Список пока пуст</p>',
    );
    if (r.more)
      node.insertAdjacentHTML(
        "beforeend",
        btn(
          "relations:" + action + ":" + id + ":" + (offset + 20),
          "Показать ещё",
          "pill outline loadConnections",
        ),
      );
  } catch {
    node.insertAdjacentHTML(
      "beforeend",
      btn(
        "relations:" + action + ":" + id + ":" + offset,
        "Повторить",
        "text loadConnections",
      ),
    );
  }
}
const feedModes = {
  new: "Свежее",
  following: "Подписки",
  popular: "Популярное",
  liked: "Понравилось",
};
const postTypes = { reviews: "Рецензии", lists: "Подборки", ratings: "Оценки" };
function feedOptions() {
  const [, raw, type] = location.hash.split("/");
  if (Object.hasOwn(postTypes, raw)) return { mode: "new", kind: raw };
  const mode = Object.hasOwn(feedModes, raw) ? raw : "new";
  return {
    mode,
    kind:
      Object.hasOwn(postTypes, type) &&
      !(type === "ratings" && mode === "liked")
        ? type
        : "",
  };
}
function feedPath(mode, kind) {
  return (
    "#feed/" +
    mode +
    (kind && !(mode === "liked" && kind === "ratings") ? "/" + kind : "")
  );
}
function heartAction(r) {
  return btn(
    "react:" + r.id + ":" + r.item + ":" + (r.liked ? 0 : 1),
    icon("heart") + "<span>" + r.hearts + "</span>",
    "reaction " + (r.liked ? "isActive" : ""),
    r.liked ? "Убрать лайк" : "Нравится",
  );
}
function feedPost(e) {
  const labels = { review: "Рецензия", list: "Подборка", rating: "Оценка" };
  publicTitles({ [e.item]: e.title });
  const a = db[e.item];
  return (
    '<article class="feedPost">' +
    personLink(e, labels[e.kind] + " · " + niceDate(e.time)) +
    (e.list
      ? listPreview(e.list, listUrl(e.id, e.list), e.name)
      : '<div class="postBody">' +
        (a
          ? btn(
              "detail:" + e.item,
              '<img alt="' + fmt(a) + '" src="' + img(e.item) + '">',
              "postImg",
            )
          : "") +
        "<div>" +
        (a
          ? btn("detail:" + e.item, fmt(a), "postTitle")
          : "<strong>" + esc(e.title || e.item) + "</strong>") +
        stars(e.score) +
        (e.review ? sharedText(e.review) : "") +
        "</div></div>") +
    (e.kind === "rating"
      ? ""
      : '<div class="postActions">' +
        heartAction(e) +
        threadLink(
          e.id,
          e.item,
          e.comments ? "Комментарии · " + e.comments : "Обсудить",
        ) +
        "</div>") +
    "</article>"
  );
}
function alertEntry(e) {
  const what =
    e.kind === "follow"
      ? "Новая подписка"
      : e.kind === "heart"
        ? "Новый лайк"
        : "Новый комментарий";
  const target = e.listName || titleOf(db[e.item]) || (e.item ? "Рецензия" : "");
  return (
    '<article class="feedPost alertItem">' +
    personLink(e, what + " · " + niceDate(e.time)) +
    (target ? threadLink(cloud.publicId, e.item, esc(target)) : "") +
    "</article>"
  );
}
function emptyFeed(mode, kind = "") {
  const gated =
    ["following", "liked", "alerts"].includes(mode) && !cloud.publicId;
  const states = {
    following: [
      "Пока нет обновлений",
      "Здесь соберутся публикации зрителей, на которых ты подпишешься.",
      '<a href="#search/users" class="pill solid">Найти зрителя</a>',
    ],
    liked: [
      "Пока нет лайков",
      "Нажми на сердце под чужой рецензией или подборкой, чтобы вернуться к ней позже.",
      '<a class="pill solid" href="#feed">К публикациям</a>',
    ],
    alerts: [
      "Пока всё тихо",
      "Здесь появятся новые подписки, лайки и комментарии к твоим публикациям.",
      '<a class="pill solid" href="#feed">К ленте</a>',
    ],
  };
  const gateText =
    mode === "following"
      ? "Подписки"
      : mode === "liked"
        ? "Понравившиеся публикации"
        : "Уведомления";
  const [title, desc, action] = gated
    ? [
        gateText,
        cloud.authenticated
          ? "Чтобы общаться с другими зрителями, открой профиль. Ты сам выбираешь, какие данные будут видны."
          : "Войди в аккаунт, чтобы подписываться на зрителей и обсуждать сериалы.",
        visitorActions(),
      ]
    : kind
      ? [
          "Публикаций этого типа пока нет",
          "Посмотри другие обновления или смени фильтр.",
          '<a class="pill solid" href="' +
            feedPath(mode, "") +
            '">Все публикации</a>',
        ]
      : states[mode] || [
          "Здесь пока тихо",
          "Когда зрители поделятся рецензиями, оценками или подборками, ты увидишь их здесь.",
          btn("chooseReview", icon("pen") + "Написать рецензию", "pill solid"),
        ];
  return (
    '<div class="quietFeed"><div class="conversationArt" aria-hidden="true">' +
    icon(mode === "alerts" ? "bell" : mode === "liked" ? "heart" : "feed") +
    icon("spark") +
    "</div><h2>" +
    title +
    "</h2><p>" +
    desc +
    '</p><div class="actions">' +
    action +
    "</div></div>"
  );
}
async function populateFeed(mode, offset = 0) {
  const node = $("#feedBody");
  if (!node) return;
  const kind = mode === "alerts" ? "" : feedOptions().kind;
  node.querySelector(".nextPosts")?.remove();
  node.querySelector(".retryPosts")?.remove();
  try {
    if (cloud.authenticated && mode !== "following" && !offset)
      await flushCommunity();
    const data = await social({ action: "feed", mode, kind, offset });
    if (!node.isConnected) return;
    if (!offset) node.innerHTML = "";
    node.insertAdjacentHTML(
      "beforeend",
      data.entries.map(mode === "alerts" ? alertEntry : feedPost).join(""),
    );
    if (!data.entries.length && !offset) node.innerHTML = emptyFeed(mode, kind);
    if (data.more)
      node.insertAdjacentHTML(
        "beforeend",
        btn(
          "nextPosts:" + mode + ":" + (offset + 20),
          "Показать ещё",
          "pill outline nextPosts",
        ),
      );
  } catch {
    if (!offset) node.innerHTML = "";
    node.insertAdjacentHTML(
      "beforeend",
      btn(
        "nextPosts:" + mode + ":" + offset,
        "Повторить загрузку",
        "pill outline nextPosts",
      ),
    );
  }
}
function feedPage() {
  const { mode, kind } = feedOptions();
  const choices =
    mode === "liked"
      ? { reviews: postTypes.reviews, lists: postTypes.lists }
      : postTypes;
  M.innerHTML =
    '<section class="feedPage"><div class="head sectionHead"><h1>Лента</h1><a class="pill outline" href="#search/users">' +
    icon("search") +
    "Найти зрителя</a></div>" +
    '<div class="feedFilters">' +
    sectionLinks(
      Object.entries(feedModes).map(([m, title]) => [
        m,
        title,
        feedPath(m, kind),
      ]),
      mode,
      "Публикации зрителей",
    ) +
    select("postType", "Все публикации", choices, kind) +
    '</div><div id="feedBody" aria-live="polite"><p class="sub">Загружаем публикации…</p></div></section>';
  populateFeed(mode);
}
function notificationsPage() {
  M.innerHTML =
    '<section class="feedPage"><a class="text backToProfile" href="#profile">' +
    icon("prev") +
    'Мой профиль</a><h1>Уведомления</h1><div id="feedBody" aria-live="polite"><p class="sub">Загружаем уведомления…</p></div></section>';
  populateFeed("alerts");
}
document.addEventListener("change", (e) => {
  if (e.target.id === "postType")
    location.hash = feedPath(feedOptions().mode, e.target.value);
});
function commentsMarkup(data, offset = 0) {
  return (
    data.entries
      .map(
        (r) =>
          '<article class="comment">' +
          personLink(r, niceDate(r.time)) +
          sharedText(r) +
          ([data.id, r.id].includes(cloud.publicId)
            ? btn("removeComment:" + r.comment, "Удалить", "text removeComment")
            : "") +
          "</article>",
      )
      .join("") +
    (data.more
      ? btn(
          "nextComments:" + (offset + 20),
          "Ещё комментарии",
          "pill outline nextComments",
        )
      : "")
  );
}
async function threadPage(data = null) {
  const [, author, item] = location.hash.split("/");
  M.innerHTML =
    '<section class="threadPage"><div class="head"><a class="text" href="#feed">Лента</a>' +
    btn("shareviewer", "Скопировать ссылку", "pill outline") +
    '</div><div id="thread"><p class="sub">Загружаем обсуждение…</p></div></section>';
  const node = $("#thread");
  try {
    const r = data || (await social({ action: "thread", author, item }));
    if (!node.isConnected) return;
    publicTitles({ [item]: r.title });
    const a = db[item];
    node.innerHTML =
      '<div class="feedPost">' +
      personLink(r, r.review ? "Рецензия" : "Подборка") +
      (r.list
        ? listPreview(r.list, listUrl(r.id, r.list), r.name)
        : '<div class="postBody">' +
          (a
            ? btn(
                "detail:" + item,
                '<img src="' + img(item) + '" alt="' + fmt(a) + '">',
                "postImg",
              )
            : "") +
          "<div>" +
          (a
            ? btn("detail:" + item, fmt(a), "postTitle")
            : "<strong>" + esc(r.title || item) + "</strong>") +
          stars(r.score) +
          sharedText(r.review) +
          "</div></div>") +
      '<div class="postActions">' +
      heartAction(r) +
      '</div></div><h2 class="pad">Комментарии</h2>' +
      (cloud.publicId
        ? '<form id="commentForm"><textarea name="body" placeholder="Напиши комментарий" aria-label="Комментарий" maxlength="1200" required></textarea><div class="row wrap"><label class="tickLabel"><input type="checkbox" name="spoiler">Есть спойлеры</label><button class="pill solid" type="submit">Отправить</button></div><p class="sub" role="status">Будет видно всем под именем ' +
          esc(U.community?.alias) +
          "</p></form>"
        : '<div class="actions pad">' + visitorActions() + "</div>") +
      '<div id="comments">' +
      (commentsMarkup(r) || '<p class="sub pad">Комментариев пока нет.</p>') +
      "</div>";
  } catch {
    node.innerHTML = empty(
      "Обсуждение недоступно",
      "Возможно, автор скрыл публикацию.",
      "go:feed",
      "К ленте",
    );
  }
}
document.addEventListener("submit", async (e) => {
  if (e.target.id !== "commentForm") return;
  e.preventDefault();
  const form = e.target,
    field = form.elements.body,
    submit = form.querySelector("button");
  if (!field.value.trim()) {
    field.focus();
    return;
  }
  if (submit.disabled) return;
  const [, author, item] = location.hash.split("/");
  submit.disabled = true;
  try {
    const data = await social(
      {
        action: "comment",
        author,
        item,
        text: field.value,
        spoiler: form.elements.spoiler.checked,
      },
      true,
    );
    if (form.isConnected) threadPage(data);
  } catch (err) {
    form.querySelector("[role=status]").textContent =
      err.status === 429
        ? "Слишком много комментариев. Подожди минуту."
        : "Не удалось отправить. Текст сохранён в поле.";
    submit.disabled = false;
  }
});
document.addEventListener("click", async (e) => {
  const link = e.target.closest("a");
  if (
    link &&
    ["/login", "/register"].includes(link.getAttribute("href")) &&
    location.hash
  )
    sessionStorage.setItem("ep:next", location.hash);
  const b = e.target.closest("button[data-a]");
  if (!b) return;
  const [action, id, k, n] = b.dataset.a.split(":");
  try {
    if (action === "retryRel") loadRelation(id, b.closest(".relations"));
    if (action === "follow" && publicGate()) {
      b.disabled = true;
      const node = b.closest(".relations");
      const s = await social(
        { action: "follow", author: id, on: k === "1" },
        true,
      );
      loadRelation(id, node, s);
    }
    if (action === "relations") listConnections(id, k, +n || 0);
    if (action === "chooseReview") showSelector("readmine");
    if (action === "nextPosts") populateFeed(id, +k);
    if (action === "react" && publicGate()) {
      b.disabled = true;
      const r = await social(
        { action: "heart", author: id, item: k, on: n === "1" },
        true,
      );
      b.outerHTML = heartAction(r);
    }
    if (action === "nextComments" || action === "removeComment") {
      const [, author, item] = location.hash.split("/");
      if (action === "removeComment") {
        const confirmBtn = Object.assign(document.createElement("button"), {
          className: "text removeComment",
          textContent: "Подтвердить удаление",
        });
        b.replaceWith(confirmBtn);
        confirmBtn.onclick = async () => {
          try {
            confirmBtn.disabled = true;
            const data = await social(
              { action: "remove", author, item, comment: id },
              true,
            );
            if (confirmBtn.isConnected)
              $("#comments").innerHTML =
                commentsMarkup(data) ||
                '<p class="sub pad">Комментариев пока нет.</p>';
          } catch {
            confirmBtn.disabled = false;
            note("Не удалось удалить комментарий");
          }
        };
      } else {
        b.disabled = true;
        const r = await social({ action: "thread", author, item, offset: id });
        b.insertAdjacentHTML("afterend", commentsMarkup(r, +id));
        b.remove();
      }
    }
    if (action === "newCode" || action === "changePass")
      securityDialog(action === "newCode");
  } catch {
    b.disabled = false;
    if (D.open) b.textContent = "Повторить";
    else note("Не удалось сохранить. Повтори попытку.");
  }
});

function securityDialog(rotate) {
  const hasCode = cloud.provider === "nick";
  open(
    "<h2>" +
      (rotate ? "Обновить резервный код" : "Сменить пароль") +
      "</h2>" +
      '<p class="pad">Другие сеансы входа по паролю завершатся.' +
      (hasCode ? " Вместо старого резервного кода ты получишь новый." : "") +
      '</p><form id="securityForm" method="post" class="pad">' +
      '<label>Текущий пароль<input class="field pad" type="password" name="password" required autocomplete="current-password" maxlength="256"></label>' +
      (rotate
        ? ""
        : '<label>Новый пароль<input class="field pad" type="password" name="nextPassword" placeholder="Не меньше 15 символов" required minlength="15" maxlength="256" autocomplete="new-password"></label>') +
      '<p role="status" aria-live="polite"></p><button type="submit" class="pill solid pad">' +
      (rotate ? "Получить новый код" : "Сменить пароль") +
      "</button></form>",
  );
  const form = D.querySelector("#securityForm");
  D.addEventListener("close", () => form.reset(), { once: true });
  form.elements.password.focus();
  form.onsubmit = async (event) => {
    event.preventDefault();
    const submit = form.querySelector("button");
    const status = form.querySelector('[role="status"]');
    if (submit.disabled) return;
    submit.disabled = true;
    status.textContent = "Проверяем пароль…";
    try {
      const result = await fetch(
        "/api/auth/" + (rotate ? "rotate" : "password"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(Object.fromEntries(new FormData(form))),
        },
      );
      const data = await result.json();
      if (!result.ok) {
        status.textContent =
          {
            400: "Нужен другой пароль от 15 символов. Избегай простых повторов.",
            401: "Проверь текущий пароль. Если сеанс истёк, войди снова.",
            409: "Сеанс изменился. Войди снова.",
            429: "Много попыток. Попробуй через 15 минут.",
          }[result.status] || "Не удалось сохранить. Повтори попытку.";
        return;
      }
      form.reset();
      open(
        "<h2>" +
          (rotate ? "Новый резервный код" : "Пароль изменён") +
          "</h2>" +
          (data.code
            ? '<p class="pad">Сохрани новый резервный код в менеджере паролей. Старый код больше не действует.</p><input class="field pad" readonly aria-label="Резервный код" value="' +
              esc(data.code.match(/.{4}/g).join("-")) +
              '">'
            : "") +
          '<p class="pad">Другие сеансы входа по паролю завершены.</p>' +
          btn("close", "Готово", "pill solid pad"),
      );
      const codeField = D.querySelector("input");
      if (codeField) {
        codeField.select();
        D.addEventListener(
          "close",
          () => {
            codeField.value = "";
          },
          { once: true },
        );
      }
    } catch {
      status.textContent = "Проверь соединение и попробуй снова.";
    } finally {
      submit.disabled = false;
    }
  };
}
