import handler from "vinext/server/fetch-handler";
export default {
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext) {
    const result = await handler.fetch(request, env, ctx);
    const path = new URL(request.url).pathname;
    if (
      path === "/" ||
      path.startsWith("/admin") ||
      path.startsWith("/qr") ||
      path.startsWith("/api/")
    ) {
      const response = new Response(result.body, result);
      response.headers.set("Cache-Control", "private, no-store, max-age=0");
      response.headers.set("Referrer-Policy", "no-referrer");
      response.headers.set("X-Robots-Tag", "noindex, noarchive, nosnippet");
      response.headers.set("X-Content-Type-Options", "nosniff");
      if (path.startsWith("/admin"))
        response.headers.set(
          "Content-Security-Policy",
          "frame-ancestors 'self'; object-src 'none'; base-uri 'self'",
        );
      return response;
    }
    return result;
  },
};
