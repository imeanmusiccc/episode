function photoImage(version, id = "") {
  if (!/^[a-f0-9]{32}$/.test(version)) return icon("face");
  return (
    '<img alt="" class="profilePhoto" src="/api/avatar?v=' +
    version +
    (id ? "&amp;id=" + esc(id) : "") +
    '">'
  );
}
function avatarControl(big = false) {
  const image =
    U.avatar && cloud.authenticated ? photoImage(U.avatar) : icon("face");
  if (big && !cloud.authenticated)
    return '<div class="identityBadge">' + image + "</div>";
  return btn(
    big ? "photoEdit" : "go:profile",
    image + (big ? '<span class="photoPlus">' + icon("plus") + "</span>" : ""),
    big
      ? "identityBadge changePhoto"
      : "navAvatar" + (activeSection(page) === "profile" ? " selected" : ""),
    big ? "Изменить фото" : "Профиль",
  );
}
function editPhoto() {
  if (!cloud.authenticated) return;
  open(
    '<h2>Фото профиля</h2><section class="photoStudio"><div id="cropFace">' +
      (U.avatar ? photoImage(U.avatar) : icon("face")) +
      '</div><input hidden type="file" id="photoFile" accept="image/jpeg,image/png,image/webp,image/avif"><label hidden id="zoomLine">Масштаб<input id="zoomPhoto" type="range" min="1" max="3" value="1" step=".01"></label><button class="pill outline" id="choosePhoto">Выбрать фото</button>' +
      (cloud.publicId
        ? '<label class="inlineChoice"><input type="checkbox" id="photoPublic" ' +
          (U.community?.showPhoto ? "checked" : "") +
          "> Показывать всем в профиле</label>"
        : '<p class="sub">Сейчас фото видно только тебе.</p>') +
      '<p class="sub" role="status"></p><div class="actions"><button class="pill solid" id="storePhoto">Сохранить</button>' +
      (U.avatar
        ? '<button class="text" id="deletePhoto">Удалить фото</button>'
        : "") +
      "</div></section>",
  );
  const input = $("#photoFile"),
    crop = $("#cropFace"),
    zoom = $("#zoomPhoto"),
    savePhoto = $("#storePhoto"),
    status = D.querySelector("[role=status]"),
    remove = $("#deletePhoto"),
    choose = $("#choosePhoto"),
    visible = $("#photoPublic");
  let source,
    canvas,
    drag,
    x = 0,
    y = 0;
  savePhoto.disabled = !U.avatar;
  function paint() {
    const size = Math.min(source.width, source.height) / Number(zoom.value);
    x = Math.min(
      (source.width - size) / 2,
      Math.max(x, (size - source.width) / 2),
    );
    y = Math.min(
      (source.height - size) / 2,
      Math.max(y, (size - source.height) / 2),
    );
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#1d1922";
    ctx.fillRect(0, 0, 288, 288);
    ctx.drawImage(
      source,
      (source.width - size) / 2 + x,
      (source.height - size) / 2 + y,
      size,
      size,
      0,
      0,
      288,
      288,
    );
  }
  zoom.oninput = paint;
  choose.onclick = () => input.click();
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    if (
      file.size > 15 * 1024 * 1024 ||
      !/^image\/(jpeg|png|webp|avif)$/.test(file.type)
    ) {
      status.textContent = "Выбери JPG, PNG, WebP или AVIF до 15 МБ.";
      return;
    }
    savePhoto.disabled = true;
    try {
      const img = await createImageBitmap(file);
      if (!crop.isConnected || !D.open) {
        img.close();
        return;
      }
      source?.close();
      source = img;
      canvas = document.createElement("canvas");
      canvas.width = canvas.height = 288;
      crop.replaceChildren(canvas);
      zoom.value = 1;
      x = y = 0;
      paint();
      $("#zoomLine").hidden = false;
      status.textContent = "Перетащи фото, чтобы выбрать область.";
      canvas.onpointerdown = (e) => {
        canvas.setPointerCapture(e.pointerId);
        drag = [e.clientX, e.clientY, x, y];
      };
      canvas.onpointermove = (e) => {
        if (!drag) return;
        const ratio =
          Math.min(source.width, source.height) /
          Number(zoom.value) /
          canvas.clientWidth;
        x = drag[2] - (e.clientX - drag[0]) * ratio;
        y = drag[3] - (e.clientY - drag[1]) * ratio;
        paint();
      };
      canvas.onlostpointercapture = () => (drag = null);
    } catch {
      status.textContent = "Не удалось прочитать фото. Попробуй другое.";
    }
    savePhoto.disabled = !canvas && !U.avatar;
  };
  D.addEventListener("close", () => source?.close(), { once: true });
  async function apply(deleting) {
    status.textContent = "Сохраняем…";
    const buttons = D.querySelectorAll(".photoStudio button");
    buttons.forEach((b) => (b.disabled = true));
    try {
      if (canvas || deleting) {
        const body = deleting
          ? { remove: true }
          : { jpeg: canvas.toDataURL("image/jpeg", 0.85).split(",")[1] };
        const response = await fetch("/api/avatar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!response.ok) throw Error();
        U.avatar = (await response.json()).avatar;
      }
      if (U.community) U.community.showPhoto = !!U.avatar && !!visible?.checked;
      save();
      await flushCommunity();
      if (!communitySynced()) throw Error();
      if (crop.isConnected) D.close();
      draw();
      note(deleting ? "Фото удалено" : "Фото сохранено");
    } catch {
      status.textContent = "Не удалось сохранить фото. Попробуй ещё раз.";
      buttons.forEach((b) => (b.disabled = false));
    }
  }
  savePhoto.onclick = () => apply(false);
  if (remove) remove.onclick = () => apply(true);
}
document.addEventListener("click", (event) => {
  const action = event.target.closest("[data-a]")?.dataset.a;
  if (action === "photoEdit") editPhoto();
});
function languageControl() {
  return (
    '<div class="settingsRow languageRow"><b>Язык сайта</b><div class="langOptions">' +
    ["ru", "en"]
      .map(
        (id, i) =>
          '<button lang="' +
          id +
          '" data-lang="' +
          id +
          '" aria-pressed="' +
          (document.documentElement.lang === id) +
          '">' +
          (i ? "English" : "RU") +
          "</button>",
      )
      .join("") +
    "</div></div>"
  );
}
document.addEventListener("click", async (e) => {
  const language = e.target.closest("[data-lang]")?.dataset.lang;
  if (
    !["ru", "en"].includes(language) ||
    document.documentElement.lang === language
  )
    return;
  if (cloud.revision) {
    await flushCommunity();
    if (!communitySynced()) {
      note("Не удалось сохранить изменения. Повтори позже.");
      return;
    }
  }
  document.cookie =
    "ep_language=" + language + "; Path=/; Max-Age=31536000; SameSite=Lax";
  if (!cloud.authenticated) location.replace("/?guest=1" + location.hash);
  else location.reload();
});
function searchControl() {
  return (
    '<div class="lookup shellSearch">' +
    icon("search") +
    '<input autocomplete="off" type="search" enterkeyhint="search" id="search" aria-label="Поиск по Эпизоду" maxlength="100" placeholder="Поиск" value="' +
    esc(page === "find" ? discovery.term : "") +
    '">' +
    btn("erase", icon("x"), "circle", "Очистить запрос") +
    "</div>" +
    btn("exitSearch", "Закрыть", "text searchExit")
  );
}
// Expand the focused input in place. Replacing it would drop the mobile keyboard.
document.addEventListener("focusin", (event) => {
  if (event.target.id !== "search" || page === "find") return;
  Object.assign(discovery, {
    term: event.target.value,
    tab: "all",
    role: "any",
    limit: 24,
  });
  const from = location.pathname + location.search + location.hash;
  history.pushState({ from }, "", searchUrl());
  page = "find";
  document.body.dataset.page = page;
  document
    .querySelectorAll("header [aria-current]")
    .forEach((n) => n.removeAttribute("aria-current"));
  A.hidden = true;
  resetFilters();
  findPage();
  footer();
  window.scrollTo(0, 0);
});
function endSearch() {
  if (history.state?.from) history.back();
  else go("home");
}
document.addEventListener("click", (e) => {
  if (e.target.closest('[data-a="exitSearch"]')) endSearch();
});
let liveTimer;
const searchedTerms = new Set();
function scheduleSearch(term, request) {
  clearTimeout(liveTimer);
  if (
    term.length < 2 ||
    term.includes("@") ||
    /https?:|www\./i.test(term) ||
    !["series", "all"].includes(discovery.tab) ||
    searchedTerms.has(term)
  )
    return;
  liveTimer = setTimeout(async () => {
    try {
      const records = await tvLoad({ q: term });
      if (page !== "find" || discovery.request !== request) return;
      searchedTerms.add(term);
      const more = records.some((a) => !db[a.i] || db[a.i].placeholder);
      records.forEach(addSeries);
      if (more) renderSearch();
    } catch {
      /* Local results and manual retry remain available. */
    }
  }, 400);
}
function titleOf(a) {
  return (isEnglish() && a?.o) || a?.n || "";
}
function descriptionFor(a) {
  const [ru, en] = plotPairs[a.i] || [];
  const russian = /[а-яё]{2}/i.test(a.d || "");
  if (isEnglish())
    return esc(en || (!russian && a.d) || "Synopsis unavailable.");
  return esc(
    ru ||
      a.dRu ||
      (russian && a.d) ||
      (needsDetails(a) ? "" : "Русское описание пока недоступно."),
  );
}
function runtimeText(a) {
  return isEnglish() && parseInt(a.m) ? parseInt(a.m) + " min" : a.m;
}
// Saved TVmaze records from older versions may already contain all the episodes
// but only an English overview. Refresh just the plot, never the saved progress.
const plotRequests = new Set();
async function localizeSavedTitle(a) {
  if (
    isEnglish() ||
    !a.tv ||
    !a.ready ||
    plotPairs[a.i]?.[0] ||
    a.dRu ||
    plotRequests.has(a.i)
  )
    return;
  plotRequests.add(a.i);
  try {
    const rows = await tvLoad({ id: a.tv, translate: "ru" });
    const record = rows.find((row) => row.i === a.i);
    if (!record?.dRu) return;
    a.dRu = record.dRu;
    if (D.open && current === a.i && showTab === "overview") {
      const synopsis = D.querySelector(".synopsis p");
      if (synopsis) synopsis.innerHTML = descriptionFor(a);
    }
  } catch {
    /* Keep the rest of the saved series accessible offline. */
  } finally {
    plotRequests.delete(a.i);
  }
}
