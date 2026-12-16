// Interactions refer only to opaque public ids. Resolve visibility on each read.
const publicIdFormat = /^[0-9a-f]{32}$/;
const itemFormat = /^(tt\d{1,12}|[0-9a-f]{32})$/;
async function socialApi(request, env) {
  const db = env.DB;
  const { identity } = await identityFor(request, env);
  const me = identity
    ? (
        await db
          .prepare(
            "SELECT public_id FROM profiles WHERE owner=? AND publication IS NOT NULL",
          )
          .bind(identity)
          .first()
      )?.public_id || ""
    : "";
  const write = request.method === "POST";
  const q = new URL(request.url).searchParams;
  if (!write && request.method !== "GET") return respond({}, 405);
  let input = {};
  if (write) {
    if (!identity) return respond({ error: "login" }, 401);
    if (!me) return respond({ error: "visibility" }, 403);
    if (
      (request.headers.get("Origin") &&
        request.headers.get("Origin") !== new URL(request.url).origin) ||
      !request.headers.get("Content-Type")?.startsWith("application/json")
    )
      return respond({}, 403);
    const body = await request.text();
    if (body.length > 10000) return respond({}, 413);
    try {
      input = JSON.parse(body);
    } catch {
      return respond({}, 400);
    }
    if (!input || typeof input !== "object") return respond({}, 400);
  }
  if (write) {
    const kind = input.action;
    if (["comment", "follow", "heart"].includes(kind)) {
      const limited = await quota(
        env,
        kind,
        identity,
        kind === "comment" ? 30 : kind === "follow" ? 60 : 150,
      );
      if (limited) return limited;
    }
  }
  const action = write ? input.action : q.get("action"),
    author = write ? input.author : q.get("author"),
    item = write ? input.item : q.get("item");
  const offset = Math.min(100000, Math.max(parseInt(q.get("offset")) || 0, 0));
  const visible = async (id) =>
    await db
      .prepare(
        "SELECT publication FROM profiles WHERE public_id=? AND publication IS NOT NULL",
      )
      .bind(id)
      .first();
  const page = (rows) =>
    respond({ entries: rows.slice(0, 20), more: rows.length > 20 });
  if (!write && action === "feed") {
    const mode = q.get("mode") || "new";
    if (mode === "alerts") {
      if (!me) return page([]);
      // Join against the live publication, so removed content and hidden profiles disappear.
      const events = await db
        .prepare(
          `WITH events AS (
   SELECT viewer AS actor, target, 'follow' AS kind, NULL AS item, created, viewer AS event FROM ep_follow WHERE target=?
   UNION ALL SELECT actor,author,'heart',item,created,actor FROM ep_hearts WHERE author=?
   UNION ALL SELECT actor,author,'comment',item,created,id FROM ep_discussion WHERE author=?
   )
   SELECT e.actor AS id, json_extract(actor.publication,'$.name') AS name, e.kind, e.item, e.created AS time,
   (SELECT json_extract(l.value,'$.name') FROM json_each(own.publication,'$.lists') l WHERE json_extract(l.value,'$.key')=e.item) AS listName
   FROM events e JOIN profiles actor ON actor.public_id=e.actor JOIN profiles own ON own.public_id=e.target
   WHERE e.actor<>e.target AND actor.publication IS NOT NULL AND own.publication IS NOT NULL AND
   (e.item IS NULL OR json_extract(own.publication,'$.reviews.'||e.item) IS NOT NULL OR listName IS NOT NULL)
   ORDER BY time DESC, event, e.item LIMIT 21 OFFSET ?`,
        )
        .bind(me, me, me, offset)
        .all();
      return page(events.results);
    }
    const requestedType = q.get("kind") || mode;
    const types = { reviews: "review", lists: "list", ratings: "rating" };
    const kind = Object.hasOwn(types, requestedType)
      ? types[requestedType]
      : null;
    const conditions = [];
    if (mode === "liked") conditions.push("liked=1 AND kind!='rating'");
    if (kind) conditions.push("kind=?");
    const filter =
      mode === "following"
        ? " AND EXISTS (SELECT 1 FROM ep_follow f WHERE f.viewer=? AND f.target=p.public_id)"
        : mode === "own"
          ? " AND p.public_id=?"
          : " AND p.public_id<>?";
    const result = await db
      .prepare(
        `WITH pool AS (
 SELECT public_id AS author,publication,published_at FROM profiles p WHERE public_id IS NOT NULL AND publication IS NOT NULL ${filter}
 ), posts AS (
 SELECT author,publication,j.key AS item,'review' AS kind,j.value AS data,coalesce(json_extract(j.value,'$.at'),published_at) AS time FROM pool JOIN json_each(publication,'$.reviews') j
 UNION ALL
 SELECT author,publication,json_extract(j.value,'$.key'),'list',j.value,coalesce(json_extract(j.value,'$.at'),published_at) FROM pool JOIN json_each(publication,'$.lists') j
 UNION ALL
 SELECT author,publication,j.key,'rating',NULL,json_extract(publication,'$.ratedAt.'||j.key) FROM pool JOIN json_each(publication,'$.ratings') j WHERE instr(j.key,'_')=0 AND json_extract(publication,'$.reviews.'||j.key) IS NULL AND json_extract(publication,'$.ratedAt.'||j.key) IS NOT NULL
 ), activity AS (
 SELECT author AS id,item,kind,time,data,json_extract(publication,'$.name') AS name,json_extract(publication,'$.ratings.'||item) AS score,json_extract(publication,'$.titles.'||item) AS title,
 (SELECT count(*) FROM ep_hearts h JOIN profiles a ON a.public_id=h.actor WHERE h.author=t.author AND h.item=t.item) AS hearts,
 (SELECT count(*) FROM ep_discussion d JOIN profiles a ON a.public_id=d.actor WHERE d.author=t.author AND d.item=t.item) AS comments,
 EXISTS(SELECT 1 FROM ep_hearts h WHERE h.author=t.author AND h.item=t.item AND h.actor=?) AS liked FROM posts t)
 SELECT * FROM activity ${conditions.length ? "WHERE " + conditions.join(" AND ") : ""} ORDER BY ${mode === "popular" ? "hearts DESC,comments DESC," : ""}time DESC,id,item LIMIT 21 OFFSET ?`,
      )
      .bind(me, me, ...(kind ? [kind] : []), offset)
      .all();
    return page(
      result.results.map(({ data, ...e }) => {
        const d = data ? JSON.parse(data) : null;
        if (e.kind === "list")
          e.list = {
            key: d.key,
            name: d.name,
            description: d.description,
            items: d.items,
          };
        if (e.kind === "review") e.review = { t: d.t, hide: d.hide };
        return e;
      }),
    );
  }
  if (typeof author !== "string" || !publicIdFormat.test(author))
    return respond({}, 400);
  const row = await visible(author);
  if (!row) return respond({}, 404);
  const authorInfo = JSON.parse(row.publication);
  if (action === "follow" && write) {
    if (author === me || typeof input.on !== "boolean") return respond({}, 400);
    if (input.on)
      await db
        .prepare(
          "INSERT OR IGNORE INTO ep_follow(viewer,target,created) VALUES(?,?,?)",
        )
        .bind(me, author, Date.now())
        .run();
    else
      await db
        .prepare("DELETE FROM ep_follow WHERE viewer=? AND target=?")
        .bind(me, author)
        .run();
  }
  if ((action === "follow" && write) || (action === "stats" && !write)) {
    const stats = await db
      .prepare(
        `SELECT
 (SELECT count(*) FROM ep_follow f JOIN profiles p ON p.public_id=f.viewer WHERE f.target=?) AS followers,
 (SELECT count(*) FROM ep_follow f JOIN profiles p ON p.public_id=f.target WHERE f.viewer=?) AS following,
 EXISTS(SELECT 1 FROM ep_follow WHERE viewer=? AND target=?) AS subscribed`,
      )
      .bind(author, author, me, author)
      .first();
    return respond(stats);
  }
  if (!write && ["followers", "following"].includes(action)) {
    const cols =
      action === "followers" ? ["viewer", "target"] : ["target", "viewer"];
    const rows = await db
      .prepare(
        `SELECT p.public_id AS id,json_extract(p.publication,'$.name') AS name FROM ep_follow f JOIN profiles p ON p.public_id=f.${cols[0]} WHERE f.${cols[1]}=? AND p.publication IS NOT NULL ORDER BY f.created DESC,id LIMIT 21 OFFSET ?`,
      )
      .bind(author, offset)
      .all();
    return page(rows.results);
  }
  if (typeof item !== "string" || !itemFormat.test(item))
    return respond({}, 400);
  const review = authorInfo.reviews[item],
    list = authorInfo.lists?.find((l) => l.key === item);
  if (!review && !list) return respond({}, 404);
  if (write) {
    if (action === "heart" && typeof input.on === "boolean") {
      if (input.on)
        await db
          .prepare(
            "INSERT OR IGNORE INTO ep_hearts(actor,author,item,created) VALUES(?,?,?,?)",
          )
          .bind(me, author, item, Date.now())
          .run();
      else
        await db
          .prepare(
            "DELETE FROM ep_hearts WHERE actor=? AND author=? AND item=?",
          )
          .bind(me, author, item)
          .run();
    } else if (action === "comment") {
      const msg = typeof input.text === "string" ? input.text.trim() : "";
      if (!msg || msg.length > 1200) return respond({}, 400);
      const now = Date.now();
      const ok = await db
        .prepare(
          "INSERT INTO ep_discussion(id,actor,author,item,body,spoiler,created) SELECT ?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM ep_discussion WHERE actor=? AND created>?)<10",
        )
        .bind(
          randomHex(16),
          me,
          author,
          item,
          msg,
          input.spoiler ? 1 : 0,
          now,
          me,
          now - 60000,
        )
        .run();
      if (!ok.meta.changes) return respond({}, 429);
    } else if (
      action === "remove" &&
      publicIdFormat.test(input.comment || "")
    ) {
      const ok = await db
        .prepare(
          "DELETE FROM ep_discussion WHERE id=? AND author=? AND item=? AND (author=? OR actor=?)",
        )
        .bind(input.comment, author, item, me, me)
        .run();
      if (!ok.meta.changes) return respond({}, 403);
    } else return respond({}, 400);
  } else if (action !== "thread") return respond({}, 400);
  const stats = await db
    .prepare(
      `SELECT count(*) AS hearts,coalesce(max(h.actor=?),0) AS liked FROM ep_hearts h JOIN profiles p ON p.public_id=h.actor WHERE h.author=? AND h.item=?`,
    )
    .bind(me, author, item)
    .first();
  const rows = await db
    .prepare(
      `SELECT d.actor AS id,json_extract(p.publication,'$.name') AS name,d.id AS comment,d.created AS time,d.body AS t,d.spoiler AS hide FROM ep_discussion d JOIN profiles p ON p.public_id=d.actor WHERE d.author=? AND d.item=? ORDER BY d.created DESC,d.id LIMIT 21 OFFSET ?`,
    )
    .bind(author, item, offset)
    .all();
  return respond({
    ...stats,
    id: author,
    name: authorInfo.name,
    item,
    title: authorInfo.titles[item] || "",
    score: authorInfo.ratings[item] || 0,
    review: review ? { t: review.t, hide: review.hide } : null,
    list: list
      ? {
          key: item,
          name: list.name,
          items: list.items,
          description: list.description,
        }
      : null,
    entries: rows.results.slice(0, 20),
    more: rows.results.length > 20,
  });
}
