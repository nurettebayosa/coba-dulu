import { defineConfig, type Plugin } from "vite";
import type { IncomingMessage, ServerResponse } from "node:http";

// In development, serve /api/* with the same handlers Vercel runs in production.
function devApi(): Plugin {
  return {
    name: "coba-dulu-dev-api",
    configureServer(server) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        const url = req.url || "";
        if (!url.startsWith("/api/")) return next();
        const r = await server.ssrLoadModule("/server/routes.ts");
        const path = url.split("?")[0];
        const m = req.method || "GET";
        const handler =
          path === "/api/tryon" && m === "POST" ? r.tryonStart :
          path.startsWith("/api/tryon/") && m === "GET" ? r.tryonPoll :
          path === "/api/pieces" && m === "POST" ? r.piecesCreate :
          path.startsWith("/api/pieces/") && m === "GET" ? r.piecesGet :
          path.startsWith("/api/photo/") && m === "GET" ? r.photoGet :
          path.startsWith("/api/result/") && m === "GET" ? r.resultGet :
          path === "/api/health" ? r.health : null;
        if (!handler) { res.statusCode = 404; return res.end("Not found"); }
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c as Buffer);
        const headers = new Headers();
        for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
        const request = new Request(`http://${req.headers.host}${url}`, { method: m, headers, body: m === "GET" || m === "HEAD" ? undefined : Buffer.concat(chunks) });
        const out: Response = await handler(request);
        res.statusCode = out.status;
        out.headers.forEach((v, k) => res.setHeader(k, v));
        res.end(Buffer.from(await out.arrayBuffer()));
      });
    },
  };
}

// Preload the fonts the first screen is set in (Latin subsets only), so the headline doesn't
// reflow when they arrive after the first paint.
const FIRST_SCREEN_FONTS = [/bodoni-moda-latin-opsz-normal.*\.woff2$/, /bodoni-moda-latin-opsz-italic.*\.woff2$/, /hanken-grotesk-latin-wght-normal.*\.woff2$/];
function preloadFonts(): Plugin {
  return {
    name: "coba-dulu-preload-fonts",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(_html, ctx) {
        const files = Object.keys(ctx.bundle ?? {}).filter(f => FIRST_SCREEN_FONTS.some(r => r.test(f)));
        return files.map(f => ({ tag: "link", attrs: { rel: "preload", as: "font", type: "font/woff2", href: `/${f}`, crossorigin: "" }, injectTo: "head-prepend" as const }));
      },
    },
  };
}

export default defineConfig({ plugins: [devApi(), preloadFonts()] });
