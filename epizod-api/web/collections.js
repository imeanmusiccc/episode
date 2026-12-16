function listProgress(ids) {
  const n = ids.filter((i) => U.seen.includes(i)).length;
  return ids.length
    ? '<div class="listProgress"><small>Просмотрено ' +
        n +
        " из " +
        ids.length +
        '</small><progress max="' +
        ids.length +
        '" value="' +
        n +
        '"></progress><span>' +
        Math.round((100 * n) / ids.length) +
        "%</span></div>"
    : "";
}
const editorial = [
  {
    title: "Город с секретом",
    sub: "Здесь тайна живёт по соседству.",
    cover: "tt0098936",
    entries: [
      [
        "tt0098936",
        "Твин Пикс. Убийство Лоры Палмер связывает людей, которые при свете дня едва здороваются.",
      ],
      [
        "tt5753856",
        "Винден. Исчезновение подростка вскрывает общую историю четырёх семей.",
      ],
      [
        "tt4574334",
        "Хоукинс. За фасадом тихого городка скрываются лаборатория и проход в другой мир.",
      ],
    ],
  },
  {
    title: "Смешно на работе",
    sub: "От офиса в Скрэнтоне до раздевалки в Ричмонде.",
    cover: "tt0386676",
    entries: [
      [
        "tt0386676",
        "Бумажная компания в Скрэнтоне, где главный источник неловкости — собственный босс.",
      ],
      [
        "tt11815682",
        "В «Хитростях» комик и её сценаристка строят рабочие отношения из взаимных подколов.",
      ],
      [
        "tt10986410",
        "У Теда Лассо рабочее место — футбольный клуб, а раздевалка заменяет переговорную.",
      ],
    ],
  },
  {
    title: "Семья у власти",
    sub: "Когда фамилия определяет, кому достанется трон, компания или криминальная империя.",
    cover: "tt0141842",
    entries: [
      [
        "tt7660850",
        "Логан Рой держит детей рядом, обещая каждому будущее во главе семейной компании.",
      ],
      [
        "tt0141842",
        "Тони Сопрано разрывается между родными и людьми, которых тоже называет семьёй.",
      ],
      [
        "tt11198330",
        "Внутри дома Таргариенов спор о наследовании превращается в гражданскую войну.",
      ],
      ["tt0944947", "Соперничество знатных домов определяет судьбу Вестероса."],
    ],
  },
  {
    title: "После катастрофы",
    sub: "Как жить дальше, если прежний мир исчез за один день?",
    cover: "tt0411008",
    entries: [
      [
        "tt0411008",
        "В Lost пассажиры разбившегося самолёта пытаются выжить на острове и договориться друг с другом.",
      ],
      [
        "tt10574236",
        "В «Станции одиннадцать» странствующая труппа сохраняет театр после пандемии.",
      ],
      [
        "tt3581920",
        "В «Одних из нас» дорога через разрушенную страну постепенно сближает двух незнакомцев.",
      ],
      [
        "tt2699128",
        "В «Оставленных» три года спустя после исчезновения миллионов людей ответы всё ещё нужны живым.",
      ],
    ],
  },
  {
    title: "Человек против системы",
    sub: "Корпорации, режимы и цена личного решения.",
    cover: "tt11280740",
    entries: [
      [
        "tt11280740",
        "Сотрудники Lumon пытаются понять, на что согласились их вторые личности.",
      ],
      [
        "tt4158110",
        "Эллиот использует свои технические навыки против корпорации, контролирующей его жизнь.",
      ],
      [
        "tt9253284",
        "Кассиан Андор шаг за шагом приходит к сопротивлению Империи.",
      ],
    ],
  },
  {
    title: "Улики и одержимость",
    sub: "Следователи, которые уносят дело с собой домой.",
    cover: "tt2356777",
    entries: [
      [
        "tt2356777",
        "Расследования в «Настоящем детективе» годами не отпускают тех, кто их ведёт.",
      ],
      [
        "tt1475582",
        "Шерлок ищет в деталях закономерность, даже когда его близкие хотят забыть о деле.",
      ],
      [
        "tt0306414",
        "Балтиморская группа собирает дело по крупицам, споря с начальством о каждом шаге.",
      ],
    ],
  },
  {
    title: "Друзья вместо семьи",
    sub: "Когда самые близкие живут за стеной или встречаются с тобой в одном баре.",
    cover: "tt0108778",
    entries: [
      [
        "tt0108778",
        "На диване Central Perk хватает места и чтобы пережить развод, и чтобы отпраздновать первый гонорар.",
      ],
      [
        "tt0460649",
        "В баре «Макларенс» каждый большой выбор Теда успевают обсудить сразу четверо друзей.",
      ],
      [
        "tt13623580",
        "Четверо подростков мечтают уехать из Оклахомы и вместе переживают потерю друга.",
      ],
    ],
  },
  {
    title: "Не выноси сор из избы",
    sub: "Семейные тайны, о которых вечно забывают предупредить гостей.",
    cover: "tt14452776",
    entries: [
      [
        "tt14452776",
        "За семейным столом Берзатто все говорят одновременно. На кухне ресторана Карми приходится учиться слышать других.",
      ],
      [
        "tt5687612",
        "Две сестры пытаются сохранить лицо на семейных ужинах, где каждый знает, как задеть другого.",
      ],
      [
        "tt13406094",
        "На отдыхе семьи проводят вместе полные сутки. Прятать раздражение за улыбками становится всё сложнее.",
      ],
    ],
  },
  {
    title: "У преступления есть цена",
    sub: "Три героя, которые раз за разом находят оправдание следующему шагу.",
    cover: "tt0903747",
    entries: [
      [
        "tt0903747",
        "Уолтер Уайт начинает с желания обеспечить семью. С каждым сезоном ему труднее объяснить, зачем он продолжает.",
      ],
      [
        "tt3032476",
        "Джимми Макгилл умеет убедить почти любого человека. Особенно самого себя.",
      ],
      [
        "tt0773262",
        "Декстер сверяет каждый поступок с кодексом отца, пока правила не начинают противоречить друг другу.",
      ],
    ],
  },
];
let editingIndex = -1,
  draftItems = [],
  listView = -1,
  tonightPool = [],
  lastTonight = "";
function editorCards(count = editorial.length) {
  return (
    '<div class="collections">' +
    editorial
      .slice(0, count)
      .map((collection, index) =>
        btn(
          "editorial:" + index,
          '<img loading="lazy" src="' +
            esc(img(collection.cover, true)) +
            '" alt=""><span>' +
            collection.entries.length +
            " сериала · От редакции</span><b>" +
            esc(collection.title) +
            "</b>",
          "collection",
        ),
      )
      .join("") +
    "</div>"
  );
}
function userTile(list, index) {
  const covers = list.items
    .filter((id) => db[id])
    .slice(0, 3)
    .map((id) => '<img alt="" loading="lazy" src="' + esc(img(id)) + '">')
    .join("");
  return btn(
    "myset:" + index,
    '<div class="coverstrip">' +
      (covers || '<img class="emptycover" src="/icon.svg" alt="">') +
      "</div><div><small>" +
      list.items.length +
      (list.published && cloud.publicId && list.items.length
        ? " · Видно всем"
        : " · Только мне") +
      "</small><h3>" +
      esc(list.name) +
      "</h3></div>",
    "usertile",
  );
}
function collectionsPage() {
  listView = -1;
  M.innerHTML =
    '<section class="catalogSection">' +
    catalogHeading(
      true,
      '<div class="actions"><a href="#profile/lists" class="pill outline">Мои подборки</a>' +
        btn("compose", icon("plus") + "Создать подборку", "pill solid") +
        "</div>",
    ) +
    '<div class="discoverybar"><div><h3>Одна серия на вечер</h3><p class="sub">Сколько у тебя времени?</p></div><div class="actions">' +
    [30, 45, 65]
      .map((m) => btn("tonight:" + m, "До " + m + " мин", "pill outline"))
      .join("") +
    '</div></div></section><section><div class="head"><h2>Выбор редакции</h2><a href="#search/sets" class="text">Найти подборку ' +
    icon("next") +
    "</a></div>" +
    editorCards() +
    "</section>";
}
function viewEditorial(index) {
  listView = -1;
  const c = editorial[index];
  page = "sets";
  header();
  M.innerHTML =
    "<section>" +
    '<div class="head">' +
    btn("go:sets", icon("prev") + "Все подборки", "text") +
    btn("shareviewer", "Скопировать ссылку", "pill outline") +
    '</div><h1 class="pad">' +
    esc(c.title) +
    "</h1><p>" +
    esc(c.sub) +
    "</p>" +
    listProgress(c.entries.map((e) => e[0])) +
    '<div class="curated pad">' +
    c.entries
      .map(
        ([id, why]) =>
          "<div>" + card(id) + '<p class="reason">' + esc(why) + "</p></div>",
      )
      .join("") +
    "</div></section>";
  scrollTo(0, 0);
}
function viewUser(index) {
  const l = U.lists[index];
  if (!l) {
    go("profile/lists");
    return;
  }
  listView = index;
  page = "personalList";
  header();
  M.innerHTML =
    "<section>" +
    btn("go:profile/lists", icon("prev") + "Мои подборки", "text") +
    '<div class="head pad"><h1>' +
    esc(l.name) +
    "</h1>" +
    '<div class="actions">' +
    (l.published && cloud.publicId && l.items.length
      ? btn("copyset:" + index, "Скопировать ссылку", "pill outline")
      : "") +
    btn("compose:" + index, "Редактировать", "pill outline") +
    btn("delete:" + index, "Удалить", "text") +
    "</div>" +
    "</div><p>" +
    esc(l.description || "") +
    '</p><p class="sub pad">' +
    (l.published && cloud.publicId && l.items.length
      ? "Видно всем"
      : "Только мне" +
        (cloud.authenticated
          ? " · " + btn("visibility", "Настроить видимость", "text")
          : "")) +
    "</p>" +
    (l.published && cloud.publicId && l.items.length
      ? threadLink(cloud.publicId, l.publicKey, "Лайки и комментарии")
      : "") +
    listProgress(l.items) +
    '<div class="grid pad rankedList">' +
    (cards(l.items) ||
      '<p class="sub">Добавь сериалы через редактор подборки.</p>') +
    "</div></section>";
  scrollTo(0, 0);
}
function compose(index) {
  editingIndex = index;
  const list = U.lists[index] || { name: "", items: [], description: "" };
  draftItems = list.items.filter((id) => db[id]).slice();
  open(
    "<h2>" +
      (index < 0 ? "Новая подборка" : "Редактировать подборку") +
      '</h2><form id="collectionform"><label>Название<input class="field" id="setname" maxlength="60" required value="' +
      esc(list.name) +
      '" placeholder="Например, пока город спит"></label><label>Описание<textarea id="setdesc" maxlength="350" placeholder="Что объединяет эти сериалы?">' +
      esc(list.description || "") +
      '</textarea></label><div id="pickedshows"></div><label>Найти сериал<input class="field" id="setsearch" placeholder="Название сериала"></label><div id="setresults"></div><div class="row dialogfoot"><span class="sub" id="draftcount"></span><button class="pill solid">Сохранить подборку</button></div></form>',
  );
  if (U.community?.visible && cloud.authenticated)
    $("#collectionform .dialogfoot").insertAdjacentHTML(
      "beforebegin",
      '<label class="publishSet"><input type="checkbox" id="publishList" ' +
        (list.published ? "checked" : "") +
        "> Показывать всем в профиле и поиске</label>",
    );
  renderDraft();
}
function renderDraft() {
  const node = $("#pickedshows");
  if (!node) return;
  node.innerHTML = draftItems
    .map(
      (id, j) =>
        '<div class="draftrow"><img alt="" src="' +
        esc(img(id)) +
        '"><b>' +
        fmt(db[id]) +
        "</b><div>" +
        (j ? btn("raise:" + id, "Выше", "text", "Поднять выше") : "") +
        btn("draft:" + id, "×", "circle", "Убрать") +
        "</div></div>",
    )
    .join("");
  const q = $("#setsearch").value.trim(),
    matches = items()
      .filter((show) => !draftItems.includes(show.i) && match(show, q))
      .sort((a, b) =>
        q
          ? scoreMatch(titleData(b), cleanText(q), true) -
            scoreMatch(titleData(a), cleanText(q), true)
          : 0,
      )
      .slice(0, q ? 14 : 7);
  $("#setresults").innerHTML =
    matches
      .map((a) =>
        btn(
          "draft:" + a.i,
          "<span>" +
            fmt(a) +
            " <small>" +
            esc(a.y) +
            "</small></span><b>＋</b>",
          "listitem",
        ),
      )
      .join("") || '<p class="sub">Совпадений нет.</p>';
  $("#draftcount").textContent = "Выбрано · " + draftItems.length;
}
function showTonight(minutes, reroll = false) {
  if (!reroll)
    tonightPool = items().filter(
      (a) =>
        !U.seen.includes(a.i) && parseInt(a.m) > 0 && parseInt(a.m) <= minutes,
    );
  const pool = tonightPool.filter(
      (a) => tonightPool.length === 1 || a.i !== lastTonight,
    ),
    a = pool[Math.floor(Math.random() * pool.length)];
  if (!a) {
    open(
      '<h2>Всё уже просмотрено</h2><p class="pad">Попробуй увеличить время серии.</p>',
    );
    return;
  }
  lastTonight = a.i;
  open(
    '<div class="tonight"><img alt="" src="' +
      esc(img(a.i)) +
      '"><div><small>Одна серия на вечер</small><h2>' +
      fmt(a) +
      '</h2><p class="pad">' +
      esc(runtimeText(a)) +
      " · " +
      esc(a.y) +
      "</p><p>" +
      descriptionFor(a) +
      '</p><div class="actions pad">' +
      btn("detail:" + a.i, "О сериале", "pill solid") +
      (pool.length > 1 || tonightPool.length > 1
        ? btn("reroll:" + minutes, "Другой вариант", "pill outline")
        : "") +
      "</div></div></div>",
  );
}
document.addEventListener("input", (e) => {
  if (e.target.id === "setsearch") renderDraft();
});
document.addEventListener("submit", (e) => {
  if (e.target.id !== "collectionform") return;
  e.preventDefault();
  const name = $("#setname").value.trim();
  if (!name) {
    $("#setname").focus();
    return;
  }
  const list = {
    ...U.lists[editingIndex],
    name,
    description: $("#setdesc").value.trim(),
    items: draftItems.slice(),
  };
  if ($("#publishList")) {
    list.published = $("#publishList").checked && list.items.length > 0;
    if (list.published && !list.publicKey)
      list.publicKey = crypto.randomUUID().replaceAll("-", "");
  }
  if (editingIndex < 0) editingIndex = U.lists.push(list) - 1;
  else U.lists[editingIndex] = list;
  save();
  D.close();
  visitCollection("mine-list", editingIndex);
  note("Подборка сохранена");
});
document.addEventListener("click", async (e) => {
  const button = e.target.closest("[data-a]");
  if (!button) return;
  const [action, id] = button.dataset.a.split(":");
  if (action === "copyset") {
    const l = U.lists[Number(id)];
    await flushCommunity();
    if (
      !communitySynced() ||
      !l.published ||
      !cloud.publicId ||
      !l.items.length
    ) {
      note("Публикация ещё не подтверждена");
      return;
    }
    const url = location.origin + "/" + listUrl(cloud.publicId, l);
    try {
      await navigator.clipboard.writeText(url);
      note("Ссылка скопирована");
    } catch {
      open('<input readonly class="field" value="' + esc(url) + '">');
      D.querySelector("input").select();
    }
  }
  if (action === "compose") compose(id === undefined ? -1 : Number(id));
  if (action === "editorial") visitCollection("selection", Number(id));
  if (action === "myset") visitCollection("mine-list", Number(id));
  if (action === "draft") {
    if (draftItems.includes(id))
      draftItems = draftItems.filter((item) => item !== id);
    else draftItems.push(id);
    renderDraft();
  }
  if (action === "raise") {
    const j = draftItems.indexOf(id);
    if (j > 0)
      [draftItems[j - 1], draftItems[j]] = [draftItems[j], draftItems[j - 1]];
    renderDraft();
  }
  if (action === "tonight" || action === "reroll")
    showTonight(Number(id), action === "reroll");
});
