let introPicks = new Set(),
  introRatings = {},
  introFilter = false;
function picker() {
  introPicks = new Set(U.seen.filter((id) => db[id]));
  introRatings = {};
  introFilter = false;
  open(`<div class="taste">
    <div class="tastehead">
      <h2>Что ты уже смотрел?</h2>
      <p>Выбери просмотренные сериалы. Оценки по желанию.</p>
      ${guestCopy && cloud.authenticated ? '<button class="text" data-a="importGuest">Перенести мои гостевые оценки и списки</button>' : ""}
      <div class="tastecontrols"><input type="search" class="field" id="pquery" placeholder="Найти сериал" aria-label="Поиск по сериалам">${btn("intro-filter", "Выбранные", "pill outline")}</div>
    </div>
    <div class="tastegrid" id="choices"></div>
    <div class="tastefoot">${btn("intro-skip", "Позже", "text")}<span id="tastecount" aria-live="polite"></span>${btn("intro-apply", "Готово", "pill solid apply")}</div>
  </div>`);
  choices();
}
function updateTotal() {
  $("#tastecount").textContent = "Выбрано · " + introPicks.size;
  $(".apply").disabled = !introPicks.size && !U.seen.length;
}
function tasteItem(id) {
  return `<button class="tasteposter" data-a="intro-toggle:${id}" aria-pressed="${introPicks.has(id)}" aria-label="${fmt(db[id])}">
    ${posterTag(id, true)}<span class="tick">${introPicks.has(id) ? icon("check") : "+"}</span>
    <b>${fmt(db[id])}</b></button>${tasteScore(id)}`;
}
function tasteScore(id) {
  const show = db[id],
    selected = introPicks.has(id),
    score = introRatings[id] ?? U.rate[id] ?? 0;
  const options = Array.from(
    { length: 10 },
    (_, i) =>
      '<option value="' +
      (i + 1) +
      '" ' +
      (score === i + 1 ? "selected" : "") +
      ">" +
      String((i + 1) / 2).replace(".", ",") +
      " ★ · " +
      (i + 1) +
      "/10</option>",
  ).join("");
  return `${selected ? '<select class="quickscore" data-intro-score="' + id + '" aria-label="Оценка сериала ' + fmt(show) + '"><option value="0">Без оценки</option>' + options + "</select>" : "<small>" + esc(show.y) + " · " + type(show) + "</small>"}`;
}
let tasteLimit = 60;
function choices(more = false) {
  if (!more) tasteLimit = 60;
  const query = $("#pquery").value.trim();
  const known = ids([
    30, 31, 12, 34, 11, 0, 35, 3, 33, 14, 9, 17, 2, 8, 1, 19, 4, 10, 5, 39,
  ]);
  const list = introFilter
    ? [...introPicks]
    : [...new Set([...known, ...items().map((a) => a.i)])];
  const matches = pickerResults(list, query);
  $("#choices").innerHTML =
    matches
      .slice(0, tasteLimit)
      .map((id) => "<article>" + tasteItem(id) + "</article>")
      .join("") ||
    '<p class="sub">' +
      (introFilter && !introPicks.size
        ? "Выбери сериал на вкладке «Все»."
        : "Попробуй другое название.") +
      "</p>";
  if (matches.length > tasteLimit)
    $("#choices").insertAdjacentHTML(
      "beforeend",
      btn("intro-more", "Показать ещё", "pill outline tasteMore"),
    );
  updateTotal();
}
function finishTaste() {
  for (const id of U.seen) if (!introPicks.has(id)) U.watched[id] = [];
  U.seen = [...introPicks];
  U.later = U.later.filter((v) => !introPicks.has(v));
  for (const id of introPicks) {
    U.watched[id] = allEp(db[id]);
    if (introRatings[id] > 0) U.rate[id] = introRatings[id];
    if (introRatings[id] === 0) delete U.rate[id];
  }
  U.introSeen = true;
  save();
  D.close();
  draw();
  note("Выбор сохранён");
  if (page === "home")
    $("#rec")
      ?.closest("section")
      ?.scrollIntoView({ block: "start", behavior: "smooth" });
}
document.addEventListener("change", (event) => {
  if (event.target.dataset.introScore)
    introRatings[event.target.dataset.introScore] = Number(event.target.value);
});
document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-a]");
  if (!button) return;
  const [action, id] = button.dataset.a.split(":");
  if (action === "intro-more") {
    tasteLimit += 60;
    choices(true);
    return;
  }
  if (action === "importGuest") {
    importGuest();
    U.seen.forEach((i) => introPicks.add(i));
    button.remove();
    choices();
    return;
  }
  if (action === "intro-toggle") {
    if (introPicks.has(id)) introPicks.delete(id);
    else introPicks.add(id);
    if (introFilter) choices();
    else {
      const selected = introPicks.has(id);
      button.setAttribute("aria-pressed", String(selected));
      button.querySelector(".tick").innerHTML = selected ? icon("check") : "+";
      button.nextElementSibling.outerHTML = tasteScore(id);
      updateTotal();
    }
  } else if (action === "intro-filter") {
    introFilter = !introFilter;
    button.textContent = introFilter ? "Все" : "Выбранные";
    button.classList.toggle("active", introFilter);
    $("#pquery").value = "";
    choices();
    D.scrollTop = 0;
  } else if (action === "intro-apply") finishTaste();
  else if (action === "intro-skip") {
    U.introSeen = true;
    save();
    D.close();
  } else if (action === "sync") syncLibrary();
  else if (action === "logout") logout();
});
