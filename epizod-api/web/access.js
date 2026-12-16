const $ = (q) => document.querySelector(q);
const args = new URLSearchParams(location.search);
const atRoot = location.pathname === "/" || location.pathname === "/index.html";
const signup = atRoot || location.pathname === "/register",
  recover = !signup && args.has("recover"),
  token = location.pathname === "/register" ? location.hash.slice(1) : "",
  finish = !!token,
  begin = signup && !finish && args.get("email") === "1";
const signedIn = document.body.hasAttribute("data-signed-in");
// URL fragments never reach the worker. Preserve direct links to public
// profiles, series and lists when an anonymous viewer opens the root.
if (atRoot && location.hash) {
  document.body.hidden = true;
  location.replace("/?guest=1" + location.hash);
}
const form = $("form"),
  statusText = $("#status"),
  submit = form.querySelector("button[type=submit]"),
  field = (k) => form.elements.namedItem(k);
const identityLabel = $("#identity span"),
  userInput = field("user");
function showField(name, id, show) {
  $(id).hidden = !show;
  field(name).disabled = !show;
  field(name).required = show;
}
showField("user", "#identity", !finish);
showField("password", "#pass", !begin);
showField("display", "#name", finish);
showField("code", "#recovery", recover);
$("#import").hidden = !finish;
$("#discoverable").hidden = !signup || finish || begin;
$("nav").hidden = finish || recover;
$('nav a[href="' + (signup ? "/register" : "/login") + '"]').setAttribute(
  "aria-current",
  "page",
);
$("#alternate").hidden = finish || recover;
$("#forgot").hidden = signup || recover;
$("h1").textContent = finish
  ? "Заверши регистрацию"
  : begin
    ? "Регистрация по почте"
    : recover
      ? "Новый пароль"
      : signup
        ? "Создать аккаунт"
        : "С возвращением";
document.title = $("h1").textContent + " · Эпизод";
$("#intro").textContent = begin
  ? "Пришлём ссылку для подтверждения адреса."
  : recover
    ? "Введи ник и код, который сохранил при регистрации."
    : finish
      ? "Осталось выбрать имя и пароль."
      : signup
        ? "После регистрации выберешь сериалы, которые уже смотрел."
        : "";
if ((signup && !begin) || recover) {
  field("password").autocomplete = "new-password";
  field("password").minLength = 15;
  field("password").title = "Используй уникальный пароль длиной от 15 символов";
  field("password").placeholder = "Не меньше 15 символов";
  $("#pass>span").textContent = recover ? "Новый пароль · от 15 символов" : "Пароль · от 15 символов";
}
if ((signup && !begin) || recover) {
  userInput.maxLength = 24;
  userInput.minLength = 3;
  userInput.pattern = "[a-zA-Zа-яА-ЯёЁ0-9_]{3,24}";
  userInput.placeholder = "От 3 до 24 символов";
  userInput.title = "От 3 до 24 букв, цифр или знаков подчёркивания";
} else if (begin) {
  identityLabel.textContent = "Электронная почта";
  userInput.type = "email";
  userInput.placeholder = "you@example.com";
} else {
  identityLabel.textContent = "Ник или почта";
  userInput.placeholder = "Твой ник или адрес почты";
  userInput.value = sessionStorage.getItem("ep:lastNick") || "";
}
if (recover || begin) {
  $("#mail").hidden = false;
  $("#mail").href = recover ? "/login" : "/register";
  $("#mail").textContent = recover
    ? "Вернуться ко входу"
    : "Регистрация по нику";
}
submit.textContent = begin
  ? "Получить ссылку"
  : recover
    ? "Сменить пароль"
    : signup
      ? "Создать аккаунт"
      : "Войти";
function useDestination(clear = true) {
  const returnHash = sessionStorage.getItem("ep:next") || "";
  if (clear) sessionStorage.removeItem("ep:next");
  return /^#(viewer|person|list|selection|show|search|catalog|sets|mine|mine-list|diary|profile|feed|thread)(\/|$)/.test(
    returnHash,
  )
    ? returnHash
    : "";
}
if (signedIn && !finish && !recover) {
  $("#resume").hidden = false;
  $("#resume a").href = "/" + useDestination(false);
  $(".guest").hidden = true;
}
async function resolveAccess() {
  const status = await fetch("/api/mail/status", { cache: "no-store" })
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null);
  const mail = !!status?.enabled;
  if (mail && signup && !finish && !begin) $("#mail").hidden = false;
  if (begin && !mail) {
    location.replace("/register");
    return;
  }
  if (!signup && !recover && mail)
    userInput.addEventListener(
      "input",
      () =>
        ($("#forgot").href = userInput.value.includes("@")
          ? "/forgot"
          : "/login?recover=1"),
    );
}
if (!atRoot || !location.hash) resolveAccess();
$(".eye").onclick = () => {
  const password = field("password"),
    visible = password.type === "password";
  password.type = visible ? "text" : "password";
  $(".eye").setAttribute(
    "aria-label",
    visible ? "Скрыть пароль" : "Показать пароль",
  );
  $(".eye").setAttribute("aria-pressed", String(visible));
};
function recoveryScreen(code) {
  $("#panel").hidden = true;
  $("#backup").hidden = false;
  document.querySelector(".guest").hidden = true;
  const text = code.match(/.{4}/g).join("-");
  $("output").textContent = text;
  $("#copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      $("#copy").textContent = "Код скопирован";
    } catch {
      const range = document.createRange();
      range.selectNodeContents($("output"));
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      $("#copy").textContent = "Скопируй выделенный текст";
    }
  };
  if (recover) {
    $("#backup h1").textContent = "Пароль изменён";
    $("#backup p").textContent =
      "Сохрани новый резервный код. Прежний код больше не действует.";
    $("#done").textContent = "Перейти ко входу";
    $("#done").href = "/login";
  } else $("#done").href = "/?welcome=1" + useDestination();
  $("#copy").focus();
}
form.onsubmit = async (e) => {
  e.preventDefault();
  if (submit.disabled || !form.reportValidity()) return;
  const id = userInput.value.trim();
  const nick = !begin && !finish && !id.includes("@");
  const path = begin
    ? "/api/mail/signup"
    : recover
      ? "/api/auth/recover"
      : signup
        ? "/api/auth/register"
        : "/api/auth/login";
  const original = submit.textContent;
  submit.disabled = true;
  submit.textContent = "Подожди…";
  statusText.textContent = "";
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        method: nick ? "nick" : "email",
        handle: nick ? id : "",
        email: nick ? "" : id,
        name: field("display").value,
        token,
        code: field("code").value,
        password: field("password").value,
        discoverable: nick && signup && field("discoverable").checked,
        importPrevious: finish && field("transfer").checked,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      statusText.textContent =
        {
          400:
            data.error === "password"
              ? "Придумай пароль от 15 символов. Избегай повторов и простых последовательностей."
              : "Проверь поля формы. Для ника подойдут буквы, цифры и знак _.",
          401: recover
            ? "Ник или резервный код не подошли."
            : "Проверь ник или почту и пароль.",
          403: "Запроси новую ссылку на почту.",
          409: nick
            ? "Ник занят. Выбери другой или перейди ко входу."
            : "Аккаунт уже существует. Попробуй войти.",
          410: "Ссылка истекла. Запроси новую.",
          429: "Слишком много попыток. Попробуй через 15 минут.",
        }[res.status] || "Не удалось сохранить данные. Попробуй ещё раз.";
      return;
    }
    if (begin) {
      statusText.textContent =
        "Проверь почту. Если адрес свободен, письмо придёт в течение нескольких минут.";
      return;
    }
    field("password").value = "";
    field("code").value = "";
    if (recover) {
      sessionStorage.setItem("ep:lastNick", id);
      recoveryScreen(data.code);
      return;
    }
    const check = await fetch("/api/profile", { cache: "no-store" });
    if (!check.ok && data.code) {
      recoveryScreen(data.code);
      $("#backup p").textContent =
        "Аккаунт создан. Сохрани этот одноразовый код для восстановления пароля. Чтобы войти, разреши cookie в браузере.";
      $("#done").href = "/login";
      $("#done").textContent = "Перейти ко входу";
      return;
    }
    if (!check.ok) {
      statusText.textContent =
        "Сеанс не сохранился. Разреши cookie и войди в аккаунт.";
      return;
    }
    if (data.code) {
      recoveryScreen(data.code);
      return;
    }
    location.replace("/?welcome=1" + useDestination());
  } catch {
    statusText.textContent =
      "Не удалось подключиться. Проверь интернет и повтори попытку.";
  } finally {
    submit.disabled = false;
    submit.textContent = original;
  }
};
document.querySelector("#entryLanguage")?.addEventListener("click",()=>{
 const lang=document.documentElement.lang==="en"?"ru":"en";
 document.cookie="ep_language="+lang+"; Path=/; Max-Age=31536000; SameSite=Lax";
 location.reload();
});
