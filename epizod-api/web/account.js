const guestKey = "epizod.serials";
const cloud = {
  owner: "",
  revision: 0,
  base: null,
  busy: false,
  state: "Проверяем вход…",
  authenticated: false,
};
let saveTimer;

function accountKey() {
  return "epizod.user." + cloud.owner;
}
function librarySnapshot() {
  const snapshot = structuredClone(U);
  // Only keep catalog extensions referenced by the user's library.
  const used = new Set([
    ...U.likes,
    ...U.later,
    ...U.seen,
    ...(U.diary || []).map((x) => x.show),
    ...(U.topFour || []),
    ...U.lists.flatMap((list) => list.items),
    ...Object.keys(U.rev),
    ...Object.keys(U.watched),
    ...Object.keys(U.rate).map((key) => key.split("_")[0]),
  ]);
  snapshot.extra = Object.fromEntries(
    Object.entries(snapshot.extra || {}).filter(([id]) => used.has(id)),
  );
  for (const i of used)
    if (db[i]?.tv || db[i]?.placeholder)
      snapshot.extra[i] = structuredClone(db[i]);
  return snapshot;
}
function persistLibrary() {
  try {
    if (!cloud.owner || !cloud.revision) {
      localStorage.setItem(guestKey, JSON.stringify(librarySnapshot()));
      return;
    }
    const library = librarySnapshot();
    if (JSON.stringify(cloud.base) === JSON.stringify(library) && !cloud.busy) {
      localStorage.removeItem(accountKey());
      setCloudState("Библиотека синхронизирована");
      return;
    }
    localStorage.setItem(
      accountKey(),
      JSON.stringify({ library, base: cloud.base }),
    );
    setCloudState("Сохраняем изменения…");
    clearTimeout(saveTimer);
    saveTimer = setTimeout(syncLibrary, 200);
  } catch {
    setCloudState("Хранилище браузера заполнено");
  }
}
function setCloudState(text) {
  cloud.state = text;
  document
    .querySelectorAll(".sync-status")
    .forEach((el) => (el.textContent = text));
}
async function requestProfile(method = "GET", body) {
  const res = await fetch("/api/profile", {
    method,
    credentials: "same-origin",
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok)
    throw Object.assign(new Error("profile request"), { status: res.status });
  return res.json();
}
function mergeState(base, local, remote) {
  if (JSON.stringify(local) === JSON.stringify(base))
    return structuredClone(remote);
  if (JSON.stringify(remote) === JSON.stringify(base))
    return structuredClone(local);
  // Keep independent entries when the diary changes on two devices between saves.
  if (
    Array.isArray(local) &&
    Array.isArray(remote) &&
    local.concat(remote).length &&
    local
      .concat(remote)
      .every((v) => typeof v?.id === "string" && typeof v?.day === "string")
  ) {
    const byId = (xs) =>
      Object.fromEntries((xs || []).map((entry) => [entry.id, entry]));
    return Object.values(
      mergeState(byId(base), byId(local), byId(remote)),
    ).sort((a, b) => b.at - a.at);
  }
  if (
    Array.isArray(local) &&
    Array.isArray(remote) &&
    local.concat(remote).every((v) => typeof v === "string")
  ) {
    const prior = new Set(base || []);
    return [
      ...new Set([
        ...remote.filter((v) => !prior.has(v) || local.includes(v)),
        ...local.filter((v) => !prior.has(v)),
      ]),
    ];
  }
  if (
    local &&
    remote &&
    typeof local === "object" &&
    typeof remote === "object" &&
    !Array.isArray(local) &&
    !Array.isArray(remote)
  ) {
    const merged = structuredClone(remote);
    for (const key of new Set([
      ...Object.keys(base || {}),
      ...Object.keys(local),
    ])) {
      if (!(key in local)) delete merged[key];
      else if (JSON.stringify(local[key]) !== JSON.stringify(base?.[key]))
        merged[key] = mergeState(base?.[key], local[key], remote[key]);
    }
    return merged;
  }
  return structuredClone(local);
}
function adopt(library) {
  U = Object.assign(
    {
      likes: [],
      seen: [],
      later: [],
      lists: [],
      watched: {},
      rev: {},
      rate: {},
      extra: {},
    },
    structuredClone(library),
  );
  Object.assign(db, U.extra);
  Object.values(U.extra).forEach(tvCredits);
}
async function syncLibrary() {
  if (!cloud.revision || cloud.busy) return;
  const snapshot = librarySnapshot();
  if (JSON.stringify(snapshot) === JSON.stringify(cloud.base)) return;
  cloud.busy = true;
  let retry = false;
  try {
    const result = await requestProfile("PUT", {
      owner: cloud.owner,
      revision: cloud.revision,
      library: snapshot,
    });
    cloud.publicId = result.publicId;
    cloud.revision = result.revision;
    cloud.base = snapshot;
    if (JSON.stringify(snapshot) === JSON.stringify(librarySnapshot())) {
      localStorage.removeItem(accountKey());
      setCloudState("Библиотека синхронизирована");
    } else retry = true;
  } catch (error) {
    if (error.status === 409) {
      try {
        const fresh = await requestProfile();
        if (fresh.owner !== cloud.owner) throw Error("account changed");
        adopt(mergeState(cloud.base, librarySnapshot(), fresh.library));
        cloud.base = fresh.library;
        cloud.publicId = fresh.publicId;
        cloud.revision = fresh.revision;
        retry = true;
        if (!D.open) draw();
      } catch {
        setCloudState("Синхронизация приостановлена");
      }
    } else setCloudState("Изменения на устройстве · повторим синхронизацию");
  } finally {
    cloud.busy = false;
    if (retry) {
      persistLibrary();
      setTimeout(syncLibrary, 250);
    }
  }
}
function accountPanel() {
  if (cloud.revision) {
    if (cloud.provider === "email") queueMicrotask(showMailStatus);
    return (
      '<div class="accountline"><span class="sync-status">' +
      esc(cloud.state) +
      "</span>" +
      btn("sync", "Синхронизировать", "text") +
      (["nick", "email"].includes(cloud.provider)
        ? btn("changePass", "Сменить пароль", "text")
        : "") +
      (cloud.provider === "nick"
        ? btn("newCode", "Резервный код", "text")
        : "") +
      btn("logout", "Выйти", "text") +
      '</div><div class="mailstate"></div>'
    );
  }
  return '<div class="accountline"><a class="pill solid" href="/register">Создать аккаунт</a><a class="text" href="/login">Войти</a></div>';
}
async function logout() {
  await flushCommunity();
  if (localStorage.getItem(accountKey())) {
    note("Дождись сохранения изменений перед выходом");
    return;
  }
  try {
    const response = await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    if (!response.ok) throw Error();
    location.replace(
      cloud.platformActive ? "/signout-with-chatgpt?return_to=%2F" : "/",
    );
  } catch {
    note("Не удалось выйти. Попробуй ещё раз.");
  }
}
let guestCopy = null;
function importGuest() {
  if (!guestCopy) return;
  const guest = guestCopy;
  for (const key of ["seen", "likes", "later"])
    U[key] = [...new Set([...U[key], ...guest[key]])];
  U.watched = { ...structuredClone(guest.watched), ...U.watched };
  U.rate = { ...guest.rate, ...U.rate };
  U.extra = { ...guest.extra, ...U.extra };
  U.rev = {
    ...Object.fromEntries(
      Object.entries(guest.rev).map(([k, r]) => [
        k,
        { t: r.t, hide: r.hide, published: false },
      ]),
    ),
    ...U.rev,
  };
  U.lists.push(
    ...guest.lists.map((l) => ({
      name: l.name,
      description: l.description || "",
      items: [...l.items],
      published: false,
    })),
  );
  U.diary = [
    ...(U.diary || []),
    ...(guest.diary || []).filter((r) => !U.diary?.some((x) => x.id === r.id)),
  ];
  if (!U.topFour?.length) U.topFour = guest.topFour || [];
  guestCopy = null;
  save();
}
async function startPortal() {
  try {
    const session = await requestProfile();
    cloud.provider = session.provider;
    cloud.platformActive = session.platformActive;
    cloud.owner = session.owner;
    cloud.authenticated = session.authenticated;
    cloud.publicId = session.publicId;
    cloud.revision = session.revision;
    if (session.library) {
      if (
        !session.library.introSeen &&
        (U.seen.length ||
          U.later.length ||
          U.likes.length ||
          U.lists.length ||
          Object.keys(U.rev).length ||
          Object.keys(U.rate).length ||
          Object.keys(U.watched).length ||
          U.diary?.length)
      )
        guestCopy = U;
      cloud.base = session.library;
      const pending = JSON.parse(localStorage.getItem(accountKey()) || "null");
      adopt(
        pending
          ? mergeState(pending.base, pending.library, session.library)
          : session.library,
      );
      setCloudState("Библиотека синхронизирована");
      if (pending) persistLibrary();
    } else setCloudState("Можно создать профиль");
  } catch (error) {
    setCloudState(
      error.status === 401
        ? "Гостевой режим"
        : "Сервис профилей временно недоступен",
    );
  }
  if (
    cloud.authenticated &&
    new URLSearchParams(location.search).has("welcome") &&
    !location.hash
  ) {
    const redirect = sessionStorage.getItem("ep:next") || "";
    if (
      /^#(viewer|person|list|selection|show|search|catalog|sets|mine|mine-list|diary|profile|feed|thread)(\/|$)/.test(
        redirect,
      )
    )
      history.replaceState(null, "", "/" + redirect);
    sessionStorage.removeItem("ep:next");
  }
  indexCatalog();
  routeApp(true);
  if (cloud.authenticated && !U.introSeen) picker();
  if (
    !cloud.authenticated &&
    new URLSearchParams(location.search).has("welcome")
  ) {
    open(
      '<h2>Вход не завершён</h2><p class="pad">Попробуй ещё раз в отдельной вкладке браузера.</p><a class="pill solid" target="_top" href="/signin-with-chatgpt?return_to=%2F%3Fwelcome%3D1">Продолжить с ChatGPT</a>',
    );
  }
  if (location.search) history.replaceState(null, "", "/" + location.hash);
  refresh();
}
window.addEventListener("pageshow", (event) => {
  if (event.persisted) location.reload();
});
window.addEventListener("online", syncLibrary);
window.addEventListener("focus", syncLibrary);
setInterval(syncLibrary, 30000);

async function showMailStatus() {
  const target = document.querySelector(".mailstate");
  if (!target) return;
  try {
    const result = await (
      await fetch("/api/mail/status", { cache: "no-store" })
    ).json();
    if (!result.account) return;
    target.textContent =
      result.account.email + (result.account.verified ? " · Подтверждена" : "");
    if (!result.enabled || result.account.verified) return;
    const button = document.createElement("button");
    button.className = "text";
    button.textContent = "Подтвердить почту";
    target.append(button);
    button.onclick = async () => {
      button.disabled = true;
      try {
        const r = await fetch("/api/mail/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: "{}",
        });
        button.textContent = r.ok
          ? "Письмо отправлено"
          : r.status === 429
            ? "Попробуй через 15 минут"
            : "Попробовать ещё раз";
      } catch {
        button.textContent = "Попробовать ещё раз";
      } finally {
        button.disabled = false;
      }
    };
  } catch {}
}
