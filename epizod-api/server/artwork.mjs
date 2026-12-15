// Fixed catalog keys only. Keep the same URL on hosts with and without a
// static asset binding and never forward visitor headers to an image source.
async function posterAsset(request, env, path) {
  if (!["GET", "HEAD"].includes(request.method))
    return new Response(null, { status: 405 });
  const match = /^\/(art|thumbs)\/(tt\d+)-[a-f0-9]{8}\.(?:webp|jpg|png)$/.exec(
    path,
  );
  const art = match && artwork[match[2]];
  if (
    !art ||
    path !==
      (match[1] === "art"
        ? "/art/" + art[0]
        : "/thumbs/" + art[0].split(".")[0] + ".webp")
  )
    return new Response(null, { status: 404 });
  const headers = {
    "Cache-Control": "public,max-age=2592000,immutable",
    "X-Content-Type-Options": "nosniff",
  };
  const imageResponse = (r) => {
    const type = r.headers.get("Content-Type");
    if (!r.ok || !/^image\/(?:webp|jpeg|png|avif)/.test(type || ""))
      return null;
    return new Response(request.method === "HEAD" ? null : r.body, {
      headers: { ...headers, "Content-Type": type },
    });
  };
  if (env.ASSETS?.fetch) {
    try {
      const staticResponse = imageResponse(await env.ASSETS.fetch(request));
      if (staticResponse) return staticResponse;
    } catch {}
  }
  const origin = art[1]
    ? "https://static.tvmaze.com/uploads/images/original_untouched/" + art[1]
    : "https://images.metahub.space/poster/large/" + match[2] + "/img";
  try {
    const fallback = imageResponse(
      await fetch(origin, {
        signal: AbortSignal.timeout(6000),
        cf: { cacheTtl: 2592000, cacheEverything: true },
      }),
    );
    if (fallback) return fallback;
  } catch {}
  return new Response(null, {
    status: 503,
    headers: { "Cache-Control": "no-store" },
  });
}
