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
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (path.startsWith("/art/") || path.startsWith("/thumbs/"))
      return posterAsset(request, env, path);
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
    let body = request.method === "HEAD" ? null : decodeAsset(assets[key]);
    if (body && showAccess && signedIn) {
      body = new TextDecoder()
        .decode(body)
        .replace("<body>", "<body data-signed-in>");
    }
    return new Response(body, {
      headers: {
        "Content-Type": types[extension] || "application/octet-stream",
        "Cache-Control": ["webp", "png", "ttf"].includes(extension)
          ? "public, max-age=86400"
          : ["css", "js"].includes(extension) && url.searchParams.has("v")
            ? "public, max-age=86400"
            : "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  },
};
