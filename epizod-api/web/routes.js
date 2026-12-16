function plural(n, one, few, many) {
  if (document.documentElement?.lang === "en") return n === 1 ? one : many;
  return n % 10 === 1 && n % 100 !== 11
    ? one
    : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
      ? few
      : many;
}
function navigateTo(p) {
  const url = p === "find" ? searchUrl() : p === "home" ? "/" : "#" + p;
  if ((location.hash || "/") !== url) history.pushState(null, "", url);
  routeApp();
}
// Each screen belongs to one primary navigation item.
function activeSection(p) {
  if (["sets", "sharedList", "person"].includes(p)) return "catalog";
  if (p === "diary") return "mine";
  if (p === "personalList") return "profile";
  if (p === "thread") return "feed";
  if (p === "visitor")
    return location.hash === "#viewer/" + cloud.publicId ? "profile" : "feed";
  return p;
}
function canonicalRoute(hash) {
  const redirects = {
    "#people": "#search/users",
    "#feed/alerts": "#profile/alerts",
    "#feed/own": cloud.publicId ? "#viewer/" + cloud.publicId : "#profile",
    "#mine/ratings": "#profile/ratings",
    "#mine/reviews": "#profile/reviews",
    "#mine/lists": "#profile/lists",
    "#mine/diary": "#diary",
  };
  return redirects[hash] || hash;
}
function routeApp(initial = false) {
  $("#toast").replaceChildren();
  const active = canonicalRoute(location.hash);
  if (location.hash !== active) history.replaceState(null, "", active);
  const old = page;
  if (active === "#search" || active.startsWith("#search/")) {
    readSearch();
    page = "find";
  } else if (/^#viewer\/[a-f0-9]{32}$/.test(active)) page = "visitor";
  else if (/^#thread\/[a-f0-9]{32}\/(tt\d{1,12}|[a-f0-9]{32})$/.test(active))
    page = "thread";
  else if (active === "#feed" || active.startsWith("#feed/")) page = "feed";
  else if (/^#person\/[a-z\d]+$/.test(active)) page = "person";
  else if (/^#list\/[a-f0-9]{32}\/[a-f0-9]{32}$/.test(active))
    page = "sharedList";
  else if (/^#selection\/\d+$/.test(active)) page = "sets";
  else if (/^#mine-list\/\d+$/.test(active)) page = "personalList";
  else if (active === "#profile" || active.startsWith("#profile/"))
    page = "profile";
  else if (active === "#mine" || active.startsWith("#mine/")) page = "mine";
  else
    page = ["home", "catalog", "sets", "diary"].includes(active.slice(1))
      ? active.slice(1)
      : "home";
  if ($("#posterView")?.open) $("#posterView").close();
  if (D.open) D.close();
  A.hidden = true;
  resetFilters();
  if (old !== page || page === "mine") libraryTerm = "";
  if (page === "mine") libraryView = libraryTab(active, U, inProgress());
  if (page === "profile") {
    const next = active.split("/")[1] || "overview";
    if (old !== page || next !== profileView) {
      profileTerm = "";
      scoreKind = "all";
      scoreOrder = "name";
    }
    profileView = next;
  }
  draw();
  const linked = active.match(/^#show\/(tt\d{1,12})$/)?.[1];
  if (linked) detail(linked);
  if (!initial) window.scrollTo(0, 0);
}
function showCollectionRoute() {
  const [sub, index] = location.hash.slice(1).split("/");
  if (sub === "selection" && /^\d+$/.test(index) && editorial[+index])
    viewEditorial(+index);
  else if (sub === "mine-list") {
    if (/^\d+$/.test(index) && U.lists[+index]) viewUser(+index);
    else {
      history.replaceState(null, "", "#profile/lists");
      routeApp();
    }
  } else collectionsPage();
}
function visitCollection(sub, n) {
  navigateTo(sub + "/" + n);
}
window.addEventListener("hashchange", () => routeApp());
