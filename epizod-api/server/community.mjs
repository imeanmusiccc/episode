// Only this allowlist can leave the personal library. Never expose the owner key.
function publication(library, prev = null) {
  const options = library.community;
  if (options?.visible !== true) return null;
  const name =
    typeof options.alias === "string" ? options.alias.trim().slice(0, 32) : "";
  if (!name) return null;
  const ratedAt = {},
    titles = {},
    ratings = {},
    reviews = {};
  const add = (id) => {
    titles[id] =
      typeof library.extra?.[id]?.n === "string"
        ? library.extra[id].n.slice(0, 120)
        : "";
  };
  if (options.ratings === true)
    for (const [key, value] of Object.entries(library.rate)) {
      if (
        !/^tt\d{1,12}(_\d{1,5}_(s|\d{1,6}))?$/.test(key) ||
        !Number.isInteger(value) ||
        value < 1 ||
        value > 10
      )
        continue;
      ratings[key] = value;
      if (!key.includes("_"))
        ratedAt[key] =
          prev?.ratings?.[key] === value
            ? prev.ratedAt?.[key] || Date.now()
            : Date.now();
      add(key.split("_")[0]);
    }
  for (const [id, r] of Object.entries(library.rev)) {
    if (
      !/^tt\d{1,12}$/.test(id) ||
      r?.published !== true ||
      typeof r.t !== "string" ||
      !r.t.trim()
    )
      continue;
    reviews[id] = {
      t: r.t.slice(0, 4000),
      at:
        prev?.reviews?.[id]?.t === r.t && prev.reviews[id].hide === !!r.hide
          ? prev.reviews[id].at || Date.now()
          : Date.now(),
      hide: !!r.hide,
      search: r.t.slice(0, 4000).toLowerCase().replaceAll("ё", "е"),
    };
    add(id);
  }
  // Only an explicit per-list choice publishes titles. Never serialize the raw list.
  const lists = [];
  for (const entry of library.lists) {
    if (
      entry?.published !== true ||
      typeof entry.name !== "string" ||
      !entry.name.trim() ||
      !Array.isArray(entry.items) ||
      !/^[a-f0-9]{32}$/.test(entry.publicKey || "")
    )
      continue;
    const items = [
      ...new Set(
        entry.items.filter(
          (i) => typeof i === "string" && /^tt\d{1,12}$/.test(i),
        ),
      ),
    ];
    if (!items.length) continue;
    const name = entry.name.trim().slice(0, 60),
      description =
        typeof entry.description === "string"
          ? entry.description.slice(0, 350)
          : "";
    items.forEach(add);
    const old = prev?.lists?.find((l) => l.key === entry.publicKey);
    lists.push({
      at:
        old &&
        old.name === name &&
        old.description === description &&
        JSON.stringify(old.items) === JSON.stringify(items)
          ? old.at || Date.now()
          : Date.now(),
      key: entry.publicKey,
      name,
      description,
      items,
      search: (name + " " + description).toLowerCase().replaceAll("ё", "е"),
    });
  }
  const favorite =
    options.shareFavorites === true && Array.isArray(library.topFour)
      ? [
          ...new Set(
            library.topFour.filter(
              (i) => typeof i === "string" && /^tt\d{1,12}$/.test(i),
            ),
          ),
        ].slice(0, 4)
      : [];
  favorite.forEach(add);
  return JSON.stringify({
    ratedAt,
    ...(options.showPhoto === true && /^[a-f0-9]{32}$/.test(library.avatar) ? {avatar:library.avatar} : {}),
    favorite,
    bio:
      typeof options.bio === "string" ? options.bio.trim().slice(0, 240) : "",
    lists,
    name,
    search: name.toLowerCase(),
    ratings,
    reviews,
    titles,
  });
}
async function communityApi(request, env) {
  if (request.method !== "GET") return respond({}, 405);
  const q = new URL(request.url).searchParams;
  const id = q.get("id"),
    show = q.get("show");
  if (id) {
    if (!/^[a-f0-9]{32}$/.test(id)) return respond({}, 404);
    const row = await env.DB.prepare(
      "SELECT publication FROM profiles WHERE public_id=? AND publication IS NOT NULL",
    )
      .bind(id)
      .first();
    if (!row) return respond({}, 404);
    const {
      name,
      ratings,
      reviews,
      titles,
      lists = [],
      avatar,
      favorite = [],
      bio = "",
    } = JSON.parse(row.publication);
    for (const review of Object.values(reviews)) delete review.search;
    return respond({
      id,
      avatar,
      favorite,
      bio,
      name,
      ratings,
      reviews,
      titles,
      lists: lists.map(({ key, name, description, items }) => ({
        key,
        name,
        description,
        items,
      })),
    });
  }
  const offset = Math.min(1000000, Math.max(0, parseInt(q.get("offset")) || 0));
  const search = (q.get("q") || "").trim().toLowerCase().slice(0, 32);
  if (show && !/^tt\d{1,12}$/.test(show)) return respond({}, 400);
  const base = "publication IS NOT NULL AND public_id IS NOT NULL";
  if (q.has("scope")) {
    const lists = q.get("scope") === "lists";
    if (!lists && q.get("scope") !== "reviews") return respond({}, 400);
    const query = (q.get("q") || "")
      .trim()
      .toLowerCase()
      .slice(0, 100)
      .replaceAll("ё", "е");
    const shows = JSON.stringify(
      (q.get("shows") || "")
        .split(",")
        .filter((i) => /^tt\d{1,12}$/.test(i))
        .slice(0, 100),
    );
    const condition = lists
      ? "instr(json_extract(j.value,'$.search'),?)>0 OR EXISTS (SELECT 1 FROM json_each(j.value,'$.items') i WHERE i.value IN (SELECT value FROM json_each(?)))"
      : "instr(json_extract(j.value,'$.search'),?)>0 OR j.key IN (SELECT value FROM json_each(?))";
    const source = lists ? "$.lists" : "$.reviews";
    const { results } = await env.DB.prepare(
      `SELECT public_id AS id,json_extract(publication,'$.name') AS name,j.key AS itemId,j.value AS value,json_extract(publication,'$.titles.'||j.key) AS title FROM profiles JOIN json_each(publication,'${source}') j WHERE ${base} AND (instr(replace(json_extract(publication,'$.search'),'ё','е'),?)>0 OR ${condition}) ORDER BY published_at DESC,public_id,j.key LIMIT 21 OFFSET ?`,
    )
      .bind(query, query, shows, offset)
      .all();
    const entries = results
      .slice(0, 20)
      .map(({ id, name, itemId, value, title }) => {
        const v = JSON.parse(value);
        return lists
          ? {
              id,
              name,
              list: {
                key: v.key,
                name: v.name,
                description: v.description,
                items: v.items,
              },
            }
          : {
              id,
              name,
              show: itemId,
              title: title || "",
              review: { t: v.t, hide: v.hide },
            };
      });
    return respond({ entries, more: results.length > 20 });
  }
  const score = "json_extract(publication,'$.ratings." + show + "')";
  const review = "json_extract(publication,'$.reviews." + show + "')";
  const where = show
    ? base + " AND (" + score + " IS NOT NULL OR " + review + " IS NOT NULL)"
    : base +
      " AND instr(replace(json_extract(publication,'$.search'),'ё','е'),replace(?,'ё','е'))>0";
  const fields = show
    ? score + " AS score," + review + " AS review"
    : "(SELECT count(*) FROM json_each(publication,'$.ratings')) AS scores,(SELECT count(*) FROM json_each(publication,'$.reviews')) AS texts";
  let stats = null;
  if (show) {
    const buckets = await env.DB.prepare(
      "SELECT " +
        score +
        " AS rating, count(*) AS amount FROM profiles WHERE " +
        base +
        " AND " +
        score +
        " IS NOT NULL GROUP BY rating",
    ).all();
    const counts = Array(10).fill(0);
    for (const row of buckets.results) counts[row.rating - 1] = row.amount;
    const votes = counts.reduce((sum, n) => sum + n, 0);
    const points = counts.reduce((sum, n, i) => sum + n * (i + 1), 0);
    stats = {
      votes,
      average: votes ? Math.round((points * 10) / votes) / 10 : null,
      counts,
    };
    if (q.has("summary")) return respond({ stats });
  }
  const query = env.DB.prepare(
    "SELECT public_id AS id,json_extract(publication,'$.name') AS name,json_extract(publication,'$.avatar') AS avatar," +
      fields +
      " FROM profiles WHERE " +
      where +
      " ORDER BY " +
      (show ? review + " IS NOT NULL DESC," : "") +
      "published_at DESC,public_id LIMIT 21 OFFSET ?",
  );
  const { results } = await query
    .bind(...(show ? [offset] : [search, offset]))
    .all();
  return respond({
    people: results
      .slice(0, 20)
      .map((p) => (p.review ? { ...p, review: publicReview(p.review) } : p)),
    more: results.length > 20,
    stats,
  });
}

function publicReview(value) {
  const { t, hide } = JSON.parse(value);
  return { t, hide };
}
