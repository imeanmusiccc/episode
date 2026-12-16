const encoding = new TextEncoder();
const hex = (data) =>
  Array.from(new Uint8Array(data), (value) =>
    value.toString(16).padStart(2, "0"),
  ).join("");
const randomHex = (length) =>
  hex(crypto.getRandomValues(new Uint8Array(length)));
const digest = async (text) =>
  hex(await crypto.subtle.digest("SHA-256", encoding.encode(text)));
const cookieName = "__Host-ep-session";
const duration = 60 * 60 * 24 * 7;
const sessionCookie = (value, age) =>
  cookieName +
  "=" +
  value +
  "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" +
  age;

async function deriveVerifier(password, salt, iterations) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoding.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return hex(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        salt: encoding.encode(salt),
        iterations,
      },
      key,
      256,
    ),
  );
}
// Stored v2 records identify the exact work factor. Only a verified legacy
// password can be upgraded. The MAC key lives solely in the hosting secrets.
let workFactor = 600000;
function passwordAllowed(password) {
  if (typeof password !== "string" || password.length > 256) return false;
  const normalized = password.normalize("NFKC").trim().toLowerCase();
  return (
    [...password].length >= 15 &&
    !!normalized &&
    !/^(.{1,5})\1+$/su.test(normalized) &&
    !/^(?:1234567890?1234567890?|password1234567890?|qwertyuiopasdfghjkl|пароль1234567890?)$/.test(
      normalized,
    )
  );
}
async function protectVerifier(env, salt, rounds, raw) {
  if (!env.EP_PASSWORD_KEY || env.EP_PASSWORD_KEY.length < 32)
    throw Error("Password protection is not configured");
  const key = await crypto.subtle.importKey(
    "raw",
    encoding.encode(env.EP_PASSWORD_KEY),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const label = "v2$" + rounds + "$";
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    encoding.encode(label + salt + "$" + raw),
  );
  return label + hex(mac);
}
async function newVerifier(env, password, salt) {
  let rounds = workFactor,
    raw;
  try {
    raw = await deriveVerifier(password, salt, rounds);
  } catch (error) {
    // Some Workers enforce a hard limit on PBKDF2. Never reinterpret
    // an existing record, or retry arbitrary failures with a lower cost.
    if (
      rounds !== 600000 ||
      !/iteration/i.test(error.message) ||
      !/(100[,_ ]?000|limit|maximum|not supported)/i.test(error.message)
    )
      throw error;
    rounds = workFactor = 100000;
    raw = await deriveVerifier(password, salt, rounds);
  }
  return protectVerifier(env, salt, rounds, raw);
}
async function verifyPassword(env, password, row) {
  const salt = row?.salt || "d0d5e0dbe9660ded3abbcc20ba498a14";
  const stored = row?.verifier || "";
  const record = /^v2\$(100000|600000)\$[0-9a-f]{64}$/.exec(stored);
  let candidate;
  if (record) {
    const rounds = Number(record[1]);
    candidate = await protectVerifier(
      env,
      salt,
      rounds,
      await deriveVerifier(password, salt, rounds),
    );
  } else if (/^[0-9a-f]{64}$/.test(stored)) {
    candidate = await deriveVerifier(password, salt, 100000);
  } else {
    await newVerifier(env, password, salt);
    return false;
  }
  let diff = stored.length ^ candidate.length;
  for (let i = 0; i < candidate.length; i++)
    diff |= candidate.charCodeAt(i) ^ stored.charCodeAt(i);
  return diff === 0;
}

// Every bucket uses the same expiry window as mail. No identity, IP address,
// submitted text, secret or session identifier is sent to the event log.
async function quota(env, group, subject, max) {
  const slot = Math.floor(Date.now() / 900000);
  const bucket = slot + "." + (await digest(group + "/" + subject));
  const row = await env.DB.prepare(
    "INSERT INTO ep_auth_limits(bucket,count) VALUES(?,1) ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count",
  )
    .bind(bucket)
    .first();
  if (row.count === max + 1)
    console.warn(JSON.stringify({ event: "epizod_rate_limit", group }));
  if (row.count <= max) return null;
  const res = respond({ error: "slow" }, 429);
  res.headers.set(
    "Retry-After",
    String(900 - (Math.floor(Date.now() / 1000) % 900)),
  );
  return res;
}
function sourceKey(request) {
  return (
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("oai-authenticated-user-id") ||
    "shared"
  );
}

async function changeAccess(request, env, action, input) {
  const owner = await sessionOwner(request, env);
  const rotate = action === "rotate";
  if (!owner || (rotate && !owner.startsWith("nick:"))) return respond({}, 401);
  const blocked = await quota(env, "security", owner, 8);
  if (blocked) return blocked;
  if (
    typeof input?.password !== "string" ||
    !input.password ||
    input.password.length > 256
  )
    return respond({ error: "credentials" }, 401);
  const row = await env.DB.prepare(
    "SELECT salt,verifier FROM ep_accounts WHERE id=?",
  )
    .bind(owner)
    .first();
  if (!(await verifyPassword(env, input.password, row)))
    return respond({ error: "credentials" }, 401);
  if (
    !rotate &&
    (!passwordAllowed(input.nextPassword) ||
      input.nextPassword === input.password)
  )
    return respond({ error: "password" }, 400);

  const salt = randomHex(16),
    code = owner.startsWith("nick:") ? randomHex(16) : null;
  const verifier = await newVerifier(
    env,
    rotate ? input.password : input.nextPassword,
    salt,
  );
  const sessionDigest = await digest(tokenFrom(request)),
    nextToken = randomHex(32);
  const result = await env.DB.batch([
    env.DB.prepare(
      "UPDATE ep_accounts SET salt=?,verifier=?,recovery_digest=coalesce(?,recovery_digest),reset_digest=NULL,reset_until=NULL WHERE id=? AND verifier=? AND EXISTS (SELECT 1 FROM ep_sessions WHERE digest=? AND owner=? AND expires>?)",
    ).bind(
      salt,
      verifier,
      code ? await digest(code) : null,
      owner,
      row.verifier,
      sessionDigest,
      owner,
      Date.now(),
    ),
    env.DB.prepare(
      "DELETE FROM ep_sessions WHERE owner=? AND digest<>? AND EXISTS(SELECT 1 FROM ep_accounts WHERE id=? AND salt=?)",
    ).bind(owner, sessionDigest, owner, salt),
    env.DB.prepare(
      "UPDATE ep_sessions SET digest=?,expires=? WHERE owner=? AND digest=? AND EXISTS(SELECT 1 FROM ep_accounts WHERE id=? AND salt=?)",
    ).bind(
      await digest(nextToken),
      Date.now() + duration * 1000,
      owner,
      sessionDigest,
      owner,
      salt,
    ),
  ]);
  if (!result[0].meta.changes) return respond({ error: "session" }, 409);
  const response = respond({ ok: true, code });
  response.headers.set("Set-Cookie", sessionCookie(nextToken, duration));
  return response;
}

function tokenFrom(request) {
  return (request.headers.get("Cookie") || "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1);
}
async function sessionOwner(request, env) {
  const token = tokenFrom(request);
  if (!/^[a-f0-9]{64}$/.test(token || "")) return null;
  const row = await env.DB.prepare(
    "SELECT owner FROM ep_sessions WHERE digest=? AND expires>?",
  )
    .bind(await digest(token), Date.now())
    .first();
  return row?.owner || null;
}
function blankProfile(name) {
  return {
    name,
    likes: [],
    seen: [],
    later: [],
    lists: [],
    watched: {},
    rev: {},
    rate: {},
    extra: {},
    introSeen: false,
  };
}
async function authApi(request, env, action) {
  if (request.method !== "POST") return respond({ error: "method" }, 405);
  const origin = request.headers.get("Origin");
  if (
    (origin && origin !== new URL(request.url).origin) ||
    !request.headers.get("Content-Type")?.startsWith("application/json")
  )
    return respond({ error: "origin" }, 403);
  if (action === "logout") {
    const token = tokenFrom(request);
    if (token)
      await env.DB.prepare("DELETE FROM ep_sessions WHERE digest=?")
        .bind(await digest(token))
        .run();
    const response = respond({ ok: true });
    response.headers.set("Set-Cookie", sessionCookie("", 0));
    return response;
  }
  if (!["register", "login", "recover", "rotate", "password"].includes(action))
    return respond({ error: "route" }, 404);
  const raw = await request.text();
  if (raw.length > 4096) return respond({ error: "format" }, 400);
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    return respond({ error: "format" }, 400);
  }
  if (action === "rotate" || action === "password")
    return changeAccess(request, env, action, input);
  const slot = Math.floor(Date.now() / 900000);
  const ip = sourceKey(request);
  const ipLimit = await quota(
    env,
    "auth-source",
    ip,
    ip === "shared" ? 160 : 60,
  );
  if (ipLimit) return ipLimit;
  const nick = input?.method === "nick";
  if (action === "recover" && !nick) return respond({}, 400);
  const handle = String(input?.handle || "")
    .trim()
    .normalize("NFC");
  if (nick && !/^[a-zа-яё0-9_]{3,24}$/iu.test(handle))
    return respond({ error: "handle" }, 400);
  let signupHash, signup;
  if (!nick && action === "register") {
    if (!/^[a-f0-9]{64}$/.test(input?.token || ""))
      return respond({ error: "confirm_email" }, 403);
    signupHash = await digest(input.token);
    signup = await env.DB.prepare(
      "SELECT email FROM ep_pending_signup WHERE digest=? AND expires>?",
    )
      .bind(signupHash, Date.now())
      .first();
    if (!signup) return respond({ error: "expired" }, 410);
  }
  // Username keys have no @, so they cannot collide with email logins.
  const email = nick
      ? "nick:" + handle.toLowerCase()
      : signup?.email ||
        String(input?.email || "")
          .trim()
          .toLowerCase(),
    name = nick ? handle : String(input?.name || "").trim(),
    password = input?.password;
  if (
    (!nick && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) ||
    email.length > 254 ||
    typeof password !== "string" ||
    password.length > 256
  )
    return respond({ error: "format" }, 400);
  if (action !== "login") {
    if (!name || name.length > 32) return respond({ error: "format" }, 400);
    if (!passwordAllowed(password)) return respond({ error: "password" }, 400);
  }
  if (action === "register") {
    const limit = await quota(
      env,
      "registration",
      ip,
      ip === "shared" ? 50 : 12,
    );
    if (limit) return limit;
  }
  const limited = await quota(env, action, email, action === "login" ? 10 : 6);
  if (limited) return limited;
  if (action === "recover") {
    const code = String(input.code || "")
      .replace(/[-\s]/g, "")
      .toLowerCase();
    if (!/^[a-f0-9]{32}$/.test(code)) return respond({ error: "code" }, 401);
    const oldHash = await digest(code),
      row = await env.DB.prepare(
        "SELECT id FROM ep_accounts WHERE email=? AND recovery_digest=?",
      )
        .bind(email, oldHash)
        .first();
    if (!row) return respond({ error: "code" }, 401);
    const salt = randomHex(16),
      verifier = await newVerifier(env, password, salt),
      nextCode = randomHex(16);
    const [reset] = await env.DB.batch([
      env.DB.prepare(
        "UPDATE ep_accounts SET salt=?,verifier=?,recovery_digest=? WHERE id=? AND recovery_digest=?",
      ).bind(salt, verifier, await digest(nextCode), row.id, oldHash),
      env.DB.prepare(
        "DELETE FROM ep_sessions WHERE owner=? AND EXISTS (SELECT 1 FROM ep_accounts WHERE id=? AND salt=?)",
      ).bind(row.id, row.id, salt),
    ]);
    if (!reset.meta.changes) return respond({ error: "code" }, 401);
    return respond({ code: nextCode });
  }
  const code = nick && action === "register" ? randomHex(16) : null;
  const token = randomHex(32),
    hashedToken = await digest(token),
    expires = Date.now() + duration * 1000;
  let owner;
  if (action === "register") {
    owner = (nick ? "nick:" : "ep:") + crypto.randomUUID();
    const salt = randomHex(16),
      verifier = await newVerifier(env, password, salt);
    const platform = request.headers.get("oai-authenticated-user-id");
    const old =
      !nick && input.importPrevious && platform
        ? await env.DB.prepare(
            "SELECT library FROM profiles WHERE owner=? AND NOT EXISTS (SELECT 1 FROM ep_imports WHERE platform_id=?)",
          )
            .bind(platform, platform)
            .first()
        : null;
    const library = old
      ? { ...JSON.parse(old.library), name, introSeen: false }
      : blankProfile(name);
    const discoverable = nick && input.discoverable === true;
    if (discoverable)
      library.community = {
        visible: true,
        alias: handle,
        ratings: false,
        shareFavorites: false,
      };
    const statements = [
      env.DB.prepare(
        "INSERT INTO ep_accounts(id,email,salt,verifier,verified,recovery_digest) VALUES(?,?,?,?,?,?)",
      ).bind(
        owner,
        email,
        salt,
        verifier,
        nick ? 0 : 1,
        code ? await digest(code) : null,
      ),
      env.DB.prepare(
        "INSERT INTO profiles(owner,library,public_id,publication,published_at) VALUES(?,?,?,?,?)",
      ).bind(
        owner,
        JSON.stringify(library),
        discoverable ? randomHex(16) : null,
        discoverable ? publication(library) : null,
        Date.now(),
      ),
    ];
    if (!nick)
      statements.push(
        env.DB.prepare("DELETE FROM ep_pending_signup WHERE email=?").bind(
          email,
        ),
      );
    if (old)
      statements.push(
        env.DB.prepare(
          "INSERT INTO ep_imports(platform_id,owner) VALUES(?,?)",
        ).bind(platform, owner),
      );
    statements.push(
      env.DB.prepare(
        "INSERT INTO ep_sessions(digest,owner,expires) VALUES(?,?,?)",
      ).bind(hashedToken, owner, expires),
    );
    try {
      await env.DB.batch(statements);
    } catch (error) {
      if (String(error.message).includes("UNIQUE"))
        return respond({ error: "unavailable" }, 409);
      throw error;
    }
  } else {
    const row = await env.DB.prepare(
      "SELECT id,salt,verifier FROM ep_accounts WHERE email=?",
    )
      .bind(email)
      .first();
    if (!(await verifyPassword(env, password, row)))
      return respond({ error: "credentials" }, 401);
    owner = row.id;
    // Keep recovery and concurrent sign-in atomic. A stale verifier must
    // never grant a new session after a password change.
    let verified = row.verifier;
    const statements = [];
    if (!verified.startsWith("v2$")) {
      const salt = randomHex(16);
      verified = await newVerifier(env, password, salt);
      statements.push(
        env.DB.prepare(
          "UPDATE ep_accounts SET salt=?,verifier=? WHERE id=? AND verifier=?",
        ).bind(salt, verified, owner, row.verifier),
      );
    }
    statements.push(
      env.DB.prepare(
        "INSERT INTO ep_sessions(digest,owner,expires) SELECT ?,id,? FROM ep_accounts WHERE id=? AND verifier=?",
      ).bind(hashedToken, expires, owner, verified),
    );
    const results = await env.DB.batch(statements);
    if (!results[results.length - 1].meta.changes)
      return respond({ error: "credentials" }, 401);
  }
  await env.DB.batch([
    env.DB.prepare("DELETE FROM ep_sessions WHERE expires<?").bind(Date.now()),
    env.DB.prepare("DELETE FROM ep_auth_limits WHERE bucket<?").bind(
      slot + ".",
    ),
  ]);
  const response = respond({ ok: true, code });
  response.headers.set("Set-Cookie", sessionCookie(token, duration));
  return response;
}
