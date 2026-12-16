// Fixed TVmaze endpoints. Search runs only when a viewer requests it.
function catalogRecord(s, details = false) {
  const i = s?.externals?.imdb;
  if (!/^tt\d{1,12}$/.test(i) || !Number.isSafeInteger(s.id) || !s.name)
    return null;
  const runtime = s.averageRuntime || s.runtime;
  const a = {
    i,
    tv: s.id,
    n: String(s.name).slice(0, 200),
    o: String(s.name).slice(0, 200),
    s: true,
    y: parseInt(s.premiered) || "",
    r: "",
    m: runtime ? runtime + " мин" : "",
    c: [],
    g: (s.genres || []).map((g) => (g === "Science-Fiction" ? "Sci-Fi" : g)),
    d: String(s.summary || "")
      .replace(/<[^>]+>/g, "")
      .replaceAll("&amp;", "&")
      .replaceAll("&#39;", "'")
      .slice(0, 900),
    e: {},
    u: "https://www.tvmaze.com/shows/" + s.id,
  };
  const poster = s.image?.original || s.image?.medium;
  if (/^https:\/\/static\.tvmaze\.com\/uploads\/images\/[\w/.-]+$/.test(poster))
    a.cover = poster;
  if (details) {
    const today = new Date().toISOString().slice(0, 10);
    const { episodes = [], cast = [], crew = [] } = s._embedded || {};
    for (const ep of episodes) {
      if (
        !Number.isInteger(ep.season) ||
        !Number.isInteger(ep.number) ||
        ep.season < 1 ||
        ep.number < 1 ||
        ep.airdate > today
      )
        continue;
      (a.e[ep.season] ??= []).push([
        ep.number,
        String(ep.name || "").slice(0, 170),
        Number(ep.rating?.average) || 0,
      ]);
    }
    const people = {};
    function person(p, role) {
      if (!role || !Number.isSafeInteger(p?.id) || !p.name) return;
      const photo =
        p.image?.medium?.match(/medium_portrait\/(\d+\/\d+\.\w+)$/)?.[1] || "";
      const data = (people[p.id] ??= [String(p.name).slice(0, 120), photo, []]);
      if (!data[2].includes(role)) data[2].push(role);
    }
    for (const c of cast.slice(0, 36)) {
      if (c.person?.name) a.c.push(c.person.name);
      person(c.person, "act:" + String(c.character?.name || "").slice(0, 120));
    }
    const roles = {
      "Executive Producer": "producer",
      Creator: "create",
      Director: "direct",
      Writer: "write",
      Composer: "music",
      "Director of Photography": "camera",
    };
    for (const c of crew.slice(0, 65))
      if (Object.hasOwn(roles, c.type)) person(c.person, roles[c.type]);
    a.people = people;
    a.ready = true;
  }
  return a;
}
async function tvCatalog(request) {
  if (request.method !== "GET") return respond({}, 405);
  const q = new URL(request.url).searchParams,
    term = (q.get("q") || "").trim(),
    page = q.get("page"),
    imdb = q.get("imdb"),
    id = q.get("id");
  const read = async (path) => {
    const r = await fetch("https://api.tvmaze.com/" + path, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(9000),
      cf: { cacheTtl: 21600, cacheEverything: true },
    });
    if (!r.ok) throw Object.assign(Error(), { status: r.status });
    return r.json();
  };
  try {
    let rows,
      details = false;
    if (term.length >= 2 && term.length <= 100)
      rows = (await read("search/shows?q=" + encodeURIComponent(term))).map(
        (r) => r.show,
      );
    else if (/^\d{1,3}$/.test(page || ""))
      rows = await read("shows?page=" + page);
    else if (/^tt\d{1,12}$/.test(imdb || "") || /^\d{1,8}$/.test(id || "")) {
      const tv = imdb ? (await read("lookup/shows?imdb=" + imdb)).id : id;
      if (!/^\d{1,8}$/.test(String(tv))) return respond({}, 404);
      rows = [
        await read(
          "shows/" + tv + "?embed[]=episodes&embed[]=cast&embed[]=crew",
        ),
      ];
      details = true;
    } else return respond({}, 400);
    const results = rows.map((s) => catalogRecord(s, details)).filter(Boolean);
    // Only the provider's public synopsis goes to translation. Never send viewer text.
    if (details && q.get("translate") === "ru" && results[0]?.d) {
      try {
        const r = await fetch(
          "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=ru&dt=t&q=" +
            encodeURIComponent(results[0].d),
          {
            signal: AbortSignal.timeout(3200),
            cf: { cacheTtl: 604800, cacheEverything: true },
          },
        );
        if (r.ok) {
          const ru = (await r.json())[0]
            .map((row) => row[0])
            .join("")
            .slice(0, 1800);
          if (/[а-яё]{2}/i.test(ru)) results[0].dRu = ru;
        }
      } catch {
        /* Episode data is independent of synopsis availability. */
      }
    }
    return Response.json(
      { results },
      { headers: { "Cache-Control": "public,max-age=3600" } },
    );
  } catch (e) {
    return respond({}, [404, 429].includes(e.status) ? e.status : 503);
  }
}
