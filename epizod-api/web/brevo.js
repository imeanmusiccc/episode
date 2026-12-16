document.querySelector("form").onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target,
    b = f.querySelector("button"),
    status = f.querySelector("p");
  b.disabled = true;
  try {
    const r = await fetch("/setup/brevo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sender: f.sender.value, key: f.key.value }),
    });
    const data = await r.json();
    status.textContent = r.ok
      ? "Brevo подключён. Можно проверить письмо со страницы регистрации."
      : data.error === "sender"
        ? "В Brevo не найден активный отправитель с таким адресом."
        : data.error === "key"
          ? "Brevo отклонил API-ключ. Проверь ключ и разрешения."
          : "Не удалось сохранить настройки.";
    if (r.ok) f.reset();
  } catch {
    status.textContent = "Не удалось подключиться.";
  } finally {
    b.disabled = false;
  }
};
