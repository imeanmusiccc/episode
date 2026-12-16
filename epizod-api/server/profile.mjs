const respond = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      Vary: "Cookie",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
      "Referrer-Policy": "no-referrer",
    },
  });

async function identityFor(request, env) {
  const localOwner = await sessionOwner(request, env);
  const platform = request.headers.get("oai-authenticated-user-id");
  // A prior explicit import connects the two libraries. Never merge by email alone.
  const link =
    !localOwner && platform
      ? await env.DB.prepare("SELECT owner FROM ep_imports WHERE platform_id=?")
          .bind(platform)
          .first()
      : null;
  const identity = localOwner || link?.owner || platform;
  const provider = localOwner?.startsWith("nick:")
    ? "nick"
    : localOwner
      ? "email"
      : "chatgpt";
  return { identity, provider, platform };
}
export async function profileApi(request, env) {
  const { identity, provider, platform } = await identityFor(request, env);
  if (!identity) return respond({ authenticated: false }, 401);
  const read = () =>
    env.DB.prepare(
      "SELECT public_id, revision, library, publication FROM profiles WHERE owner = ?",
    )
      .bind(identity)
      .first();
  if (request.method === "GET") {
    let row = await read();
    if (!row && provider === "chatgpt") {
      let display =
        request.headers.get("oai-authenticated-user-full-name") || "";
      if (
        request.headers.get("oai-authenticated-user-full-name-encoding") ===
        "percent-encoded-utf-8"
      ) {
        try {
          display = decodeURIComponent(display);
        } catch {
          display = "";
        }
      }
      const initial = blankProfile(
        display.trim().slice(0, 32) || "Мой профиль",
      );
      await env.DB.prepare(
        "INSERT INTO profiles(owner,library) VALUES(?,?) ON CONFLICT(owner) DO NOTHING",
      )
        .bind(identity, JSON.stringify(initial))
        .run();
      row = await read();
    }
    return respond({
      authenticated: true,
      provider,
      platformActive: Boolean(platform),
      owner: identity,
      publicId: row?.public_id || null,
      revision: row?.revision || 0,
      library: row ? JSON.parse(row.library) : null,
    });
  }
  if (request.method !== "PUT") return respond({ error: "method" }, 405);
  const origin = request.headers.get("Origin");
  if (
    (origin && origin !== new URL(request.url).origin) ||
    !request.headers.get("Content-Type")?.startsWith("application/json")
  )
    return respond({ error: "origin" }, 403);
  const raw = await request.text();
  if (raw.length > 1500000) return respond({ error: "size" }, 413);
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    return respond({ error: "format" }, 400);
  }
  const { revision, library } = input || {};
  if (input?.owner !== identity)
    return respond({ error: "account_changed" }, 409);
  if (
    !Number.isSafeInteger(revision) ||
    revision < 0 ||
    !library ||
    typeof library.name !== "string" ||
    !library.name.trim() ||
    library.name.length > 32 ||
    !["seen", "likes", "later", "lists"].every((k) =>
      Array.isArray(library[k]),
    ) ||
    !["rate", "rev", "watched"].every(
      (k) =>
        library[k] &&
        typeof library[k] === "object" &&
        !Array.isArray(library[k]),
    )
  )
    return respond({ error: "profile" }, 400);
  const limited = await quota(env, "profile", identity, 360);
  if (limited) return limited;
  const serialized = JSON.stringify(library);
  const visible = publication(
      library,
      JSON.parse((await read())?.publication || "null"),
    ),
    publicId = randomHex(16);
  const change =
    revision === 0
      ? env.DB.prepare(
          "INSERT INTO profiles(owner, library,public_id,publication,published_at) VALUES(?,?,?,?,?) ON CONFLICT(owner) DO NOTHING",
        ).bind(
          identity,
          serialized,
          visible ? publicId : null,
          visible,
          Date.now(),
        )
      : env.DB.prepare(
          "UPDATE profiles SET library = ?,public_id=CASE WHEN ?=1 THEN coalesce(public_id,?) ELSE NULL END,publication=?,published_at=CASE WHEN publication IS ? THEN published_at ELSE ? END, revision = revision + 1 WHERE owner = ? AND revision = ?",
        ).bind(
          serialized,
          visible ? 1 : 0,
          publicId,
          visible,
          visible,
          Date.now(),
          identity,
          revision,
        );
  const result = await change.run();
  return result.meta.changes
    ? respond({
        revision: revision + 1,
        publicId: visible ? (await read())?.public_id : null,
      })
    : respond({ error: "conflict" }, 409);
}

async function avatarApi(request, env) {
  const q = new URL(request.url).searchParams;
  if (!env.BUCKET) return respond({}, 503);
  const reading = request.method === "GET" || request.method === "HEAD";
  const id = q.get("id"),
    version = q.get("v");
  let owner;
  if (reading && id) {
    if (!/^[a-f0-9]{32}$/.test(id) || !/^[a-f0-9]{32}$/.test(version))
      return respond({}, 404);
    const row = await env.DB.prepare(
      "SELECT owner FROM profiles WHERE public_id=? AND json_extract(publication,'$.avatar')=?",
    )
      .bind(id, version)
      .first();
    if (!row) return respond({}, 404);
    owner = row.owner;
  } else {
    owner = (await identityFor(request, env)).identity;
    if (!owner) return respond({}, 401);
  }
  const key = "faces/" + (await digest(owner)) + ".jpg";
  if (reading) {
    const object = await env.BUCKET.get(key);
    if (!object || version !== object.customMetadata?.version)
      return respond({}, 404);
    return new Response(request.method === "HEAD" ? null : object.body, {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Cross-Origin-Resource-Policy": "same-origin",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  }
  if (request.method !== "POST") return respond({}, 405);
  const limited = await quota(env, "photo", owner, 20);
  if (limited) return limited;
  const data = await request.json();
  if (data.remove === true) {
    await env.BUCKET.delete(key);
    return respond({ avatar: "" });
  }
  const raw = data.jpeg;
  if (
    typeof raw !== "string" ||
    raw.length > 115000 ||
    !/^[a-zA-Z0-9+/]+=*$/.test(raw)
  )
    return respond({}, 400);
  const bytes = decodeAsset(raw);
  if (
    bytes[0] !== 255 ||
    bytes[1] !== 216 ||
    bytes.at(-2) !== 255 ||
    bytes.at(-1) !== 217
  )
    return respond({}, 400);
  // Only accept the 288px baseline/progressive thumbnail produced by our canvas.
  let frame = false;
  for (let offset = 2; offset + 9 < bytes.length && bytes[offset] === 255;) {
    const code = bytes[offset + 1],
      len = bytes[offset + 2] * 256 + bytes[offset + 3];
    if (len < 2 || offset + len + 2 > bytes.length) break;
    if ([192, 194].includes(code)) {
      frame =
        bytes[offset + 5] * 256 + bytes[offset + 6] === 288 &&
        bytes[offset + 7] * 256 + bytes[offset + 8] === 288;
      break;
    }
    if (code === 218) break;
    offset += 2 + len;
  }
  if (!frame) return respond({}, 400);
  const avatar = randomHex(16);
  await env.BUCKET.put(key, bytes, {
    customMetadata: { version: avatar },
    httpMetadata: { contentType: "image/jpeg" },
  });
  return respond({ avatar });
}
