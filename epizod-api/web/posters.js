function originalPoster(id) {
  const path = artwork[id]?.[1];
  if (path)
    return (
      "https://static.tvmaze.com/uploads/images/original_untouched/" + path
    );
  if (
    !artwork[id] &&
    /^https:\/\/static\.tvmaze\.com\/uploads\/images\/[\w/.-]+$/.test(
      db[id]?.cover,
    )
  )
    return db[id].cover;
  return "https://images.metahub.space/poster/large/" + id + "/img";
}
function posterUrl(id, small = false) {
  const entry = artwork[id];
  return !entry
    ? originalPoster(id)
    : small
      ? "/thumbs/" + entry[0].split(".")[0] + ".webp"
      : "/art/" + entry[0];
}
function posterTag(id, compact = false, lazy = true) {
  const url = posterUrl(id, compact);
  const responsive =
    artwork[id] && compact
      ? ' srcset="' + url + " 1x, " + posterUrl(id) + ' 2x"'
      : "";
  return (
    '<img alt="" decoding="async" ' +
    (lazy ? 'loading="lazy" ' : "") +
    'data-poster="' +
    id +
    '" src="' +
    esc(url) +
    '"' +
    responsive +
    ">"
  );
}
function posterButton(id) {
  return btn(
    "enlarge:" + id,
    posterTag(id, false, false) +
      '<span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="10" r="6.8"/><path d="M15 15l6 6M7 10h6M10 7v6"/></svg></span>',
    "posterButton",
    "Увеличить постер «" + titleOf(db[id]) + "»",
  );
}
function enlargePoster(id) {
  const panel = $("#posterView");
  if (!db[id] || !panel) return;
  panel.innerHTML =
    '<button class="dismissPoster" aria-label="Закрыть постер">' +
    icon("x") +
    '</button><button class="displayPoster" aria-label="Вернуться к сериалу">' +
    posterTag(id, false, false) +
    "</button>";
  const poster = panel.querySelector("img");
  poster.alt = "Постер «" + titleOf(db[id]) + "»";
  panel.setAttribute("aria-label", poster.alt);
  panel.showModal();
  if (artwork[id]?.[1]) {
    const full = new Image();
    full.onload = () => {
      if (
        poster.isConnected &&
        panel.open &&
        full.naturalWidth > artwork[id][2]
      )
        poster.src = full.src;
    };
    full.src = originalPoster(id);
  }
}
document.addEventListener("click", (e) => {
  const action = e.target.closest('button[data-a^="enlarge:"]');
  if (action) {
    enlargePoster(action.dataset.a.split(":")[1]);
    return;
  }
  if (e.target.closest("#posterView")) $("#posterView").close();
});
// A failed request should still leave a readable, usable title on every surface.
document.addEventListener(
  "error",
  (e) => {
    const el = e.target;
    if (el.tagName !== "IMG") return;
    if (el.closest(".portrait")) {
      el.remove();
      return;
    }
    const src = el.currentSrc || el.src;
    const id =
      el.dataset.poster ||
      src.match(/\/(tt\d+)-[a-f0-9]{8}\./)?.[1] ||
      src.match(/poster\/(?:large|medium)\/(tt\d+)\/img/)?.[1] ||
      el.closest(".cardlink")?.dataset.a.split(":")[1];
    if (!id || !/^tt\d+$/.test(id)) {
      if (el.src.startsWith("https://static.tvmaze.com/")) {
        el.src = "/icon.svg";
        el.classList.add("placeholderArt");
      }
      return;
    }
    el.dataset.poster = id;
    el.removeAttribute("srcset");
    const candidates = [
      posterUrl(id),
      originalPoster(id),
      "https://images.metahub.space/poster/large/" + id + "/img",
      ...(artwork[id] ? [posterUrl(id, true)] : []),
      ...(db[id]?.u && !db[id]?.tv ? ["/img/" + id + ".webp"] : []),
    ];
    const attempted = new Set(JSON.parse(el.dataset.attempted || "[]"));
    attempted.add(src);
    const next = candidates.find(
      (url) => !attempted.has(new URL(url, location.href).href),
    );
    if (next) {
      el.dataset.attempted = JSON.stringify([...attempted]);
      el.src = next;
      return;
    }
    const span = document.createElement("span");
    span.className = "fallback";
    span.textContent = titleOf(db[id]) || el.alt || "Эпизод";
    el.replaceWith(span);
  },
  true,
);
