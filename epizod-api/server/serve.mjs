const types = {
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  html: "text/html; charset=utf-8",
  webp: "image/webp",
  png: "image/png",
  svg: "image/svg+xml",
  ttf: "font/ttf",
};
function decodeAsset(text) {
  if (typeof Uint8Array.fromBase64 === "function")
    return Uint8Array.fromBase64(text);
  const bytes = atob(text);
  const buffer = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) buffer[i] = bytes.charCodeAt(i);
  return buffer;
}
const pageHeaders = {
  "Content-Security-Policy": [
    "default-src 'self'",
    "script-src 'self'",
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data: blob: https://static.tvmaze.com https://images.metahub.space",
    "connect-src 'self' https://v3-cinemeta.strem.io",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'none'",
    "frame-src 'none'",
  ].join("; "),
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy":
    "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Opener-Policy": "same-origin",
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const legacyThumb = /^\/img\/(tt\d+)\.webp$/.exec(path)?.[1];
    if (legacyThumb && artwork[legacyThumb])
      return posterAsset(
        request,
        env,
        "/thumbs/" + artwork[legacyThumb][0].split(".")[0] + ".webp",
      );
    if (path.startsWith("/art/") || path.startsWith("/thumbs/"))
      return posterAsset(request, env, path);
    if (!["GET", "HEAD"].includes(request.method)) {
      if (!path.startsWith("/api/") && path !== "/setup/brevo")
        return respond({}, 405);
      const site = request.headers.get("Sec-Fetch-Site");
      const origin = request.headers.get("Origin");
      if (
        (site && site !== "same-origin") ||
        (origin && origin !== url.origin) ||
        request.headers
          .get("Content-Type")
          ?.split(";")[0]
          .trim()
          .toLowerCase() !== "application/json"
      )
        return respond({ error: "origin" }, 403);
      const limit =
        path === "/api/profile"
          ? 6000000
          : path === "/api/avatar"
            ? 120000
            : 40000;
      if (Number(request.headers.get("Content-Length")) > limit)
        return respond({ error: "size" }, 413);
    }
    const root = path === "/" || path === "/index.html";
    const opening =
      root &&
      url.searchParams.get("guest") !== "1" &&
      url.searchParams.get("welcome") !== "1";
    const access = path === "/register" || path === "/login";
    let signedIn = false;
    if (opening || access) {
      // Only check the session here. Loading the sign-up page must not create
      // a ChatGPT profile or reset an existing viewer's session.
      try {
        signedIn = Boolean(
          request.headers.get("oai-authenticated-user-id") ||
          (await sessionOwner(request, env)),
        );
      } catch {
        // Keep the entry form usable while account storage is unavailable.
      }
    }
    const showAccess = access || (opening && !signedIn);
    if (path === "/brevo.html") return new Response(null, { status: 404 });
    if (path === "/setup/brevo") {
      try {
        return await setupBrevo(request, env);
      } catch {
        return respond({ error: "setup" }, 503);
      }
    }
    if (path.startsWith("/api/mail/")) {
      try {
        return await mailApi(request, env, path.split("/").pop());
      } catch {
        return respond({ error: "mail_unavailable" }, 503);
      }
    }
    if (path.startsWith("/api/auth/")) {
      try {
        return await authApi(request, env, path.split("/").pop());
      } catch {
        console.error("epizod_auth_unavailable");
        return respond({ error: "unavailable" }, 503);
      }
    }
    if (path === "/api/series") return tvCatalog(request);
    if (path === "/api/social") {
      try {
        return await socialApi(request, env);
      } catch {
        return respond({ error: "unavailable" }, 503);
      }
    }
    if (path === "/api/community") {
      try {
        return await communityApi(request, env);
      } catch {
        return respond({ error: "unavailable" }, 503);
      }
    }
    if (path === "/api/avatar") {
      try {
        return await avatarApi(request, env);
      } catch {
        return respond({}, 400);
      }
    }
    if (path === "/api/profile") {
      try {
        return await profileApi(request, env);
      } catch {
        return respond({ error: "storage_unavailable" }, 503);
      }
    }
    const key =
      path === "/app.js"
        ? "/epizod.js"
        : showAccess
          ? "/access.html"
          : root
            ? "/index.html"
            : ["/forgot", "/reset", "/verify"].includes(path)
              ? "/mail.html"
              : path;
    if (!Object.hasOwn(assets, key))
      return new Response("Not found", { status: 404 });
    const extension = key.split(".").pop();
    const en = /(?:^|;\s*)ep_language=en(?:;|$)/.test(
      request.headers.get("cookie") || "",
    );
    let body =
      request.method === "HEAD"
        ? null
        : key === "/epizod.js"
          ? (en ? sources.map((s, i) => localized[i] ?? s) : sources).join(
              "\n;\n",
            )
          : decodeAsset((en && englishAssets[key]) || assets[key]);
    if (body && showAccess && signedIn) {
      body = new TextDecoder()
        .decode(body)
        .replace("<body>", "<body data-signed-in>");
    }
    return new Response(body, {
      headers: {
        ...(extension === "html" ? pageHeaders : {}),
        "Content-Type": types[extension] || "application/octet-stream",
        "Cache-Control": ["webp", "png", "ttf"].includes(extension)
          ? "public, max-age=86400"
          : extension === "css" && url.searchParams.has("v")
            ? "public, max-age=86400"
            : "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  },
};
