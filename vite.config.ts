import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { securityHeaders } from "./server/security-headers.mjs";
import { apiApp } from "./server/app.mjs";
import { vercelApi } from "./server/vercel-dev.mjs";
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

// One identity shared by the running JS, the worker and the release manifest.
// It changes on every build, including redeploys of the same Git commit.
const buildId = randomUUID();
function releaseBuild(): Plugin {
  let outDir: string;
  return {
    name: "release-build",
    apply: "build",
    configResolved(config) { outDir = resolve(config.root, config.build.outDir); },
    closeBundle() {
      const worker = resolve(outDir, "sw.js");
      const source = readFileSync(worker, "utf8");
      if (!source.includes("__PORTFOLIO_BUILD_ID__")) throw new Error("Missing worker build marker");
      writeFileSync(worker, source.replace("__PORTFOLIO_BUILD_ID__", buildId));
      writeFileSync(resolve(outDir, "release.json"), JSON.stringify({ id: buildId }));
    },
  };
}

/** Preload what the first paint needs but the browser finds late. Each of
 *  these is a hashed import, so it is only discovered once the bundle has
 *  downloaded and run (the portrait) or the CSS has been parsed and text
 *  laid out (the fonts).
 *  - The cover portrait is the home page's Largest Contentful Paint image;
 *    Lighthouse put three quarters of the LCP time in its discovery.
 *  - The latin Inter and Source Serif 4 faces set all body text.
 *  Material Symbols is not preloaded: at 470 KB it would compete with the
 *  portrait, and its icons are decoration that may arrive a beat later. */
const PRELOADS: { name: string; as: "image" | "font"; type: string; priority?: "high" }[] = [
  { name: "portrait.webp", as: "image", type: "image/webp", priority: "high" },
  { name: "inter-normal-latin.woff2", as: "font", type: "font/woff2" },
  { name: "source-serif-4-normal-latin.woff2", as: "font", type: "font/woff2" },
];
function preloadCritical(): Plugin {
  return {
    name: "preload-critical",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(_html, ctx) {
        const assets = Object.values(ctx.bundle ?? {});
        return PRELOADS.map(({ name, as, type, priority }) => {
          const asset = assets.find(
            (file) => file.type === "asset" && (file.names?.includes(name) || file.name === name)
          );
          if (!asset) throw new Error(`preload-critical: ${name} is not in the bundle`);
          return {
            tag: "link",
            attrs: {
              rel: "preload",
              as,
              type,
              href: `/${asset.fileName}`,
              // Fonts are always fetched in CORS mode; a preload without
              // crossorigin is a separate request the font never uses.
              ...(as === "font" ? { crossorigin: "" } : {}),
              ...(priority ? { fetchpriority: priority } : {}),
            },
            injectTo: "head" as const,
          };
        });
      },
    },
  };
}

/** Mount the content API into the dev server so `npm run dev` serves
 *  /api/* on the same port — no separate backend process needed. */
function contentApi(): Plugin {
  return {
    name: "content-api",
    configureServer(server) {
      apiApp.locals.invitationHandler = async (req: unknown, res: unknown, actor: unknown) => {
        const module = await server.ssrLoadModule("/api/inquiries.ts");
        return module.handleInvitations(req, res, actor);
      };
      server.middlewares.use(apiApp);
    },
    configurePreviewServer(server) {
      server.middlewares.use(securityHeaders);
      server.middlewares.use(apiApp);
    },
  };
}

export default defineConfig({
  // Defuse legacy hosting settings too; VITE_* values otherwise become public.
  define: {
    "import.meta.env.VITE_ADMIN_PASSWORD_HASH": "undefined",
    "import.meta.env.VITE_ADMIN_PASSWORD": "undefined",
    "import.meta.env.VITE_BUILD_ID": JSON.stringify(buildId),
  },
  plugins: [
    react(),
    tailwindcss(),
    releaseBuild(),
    preloadCritical(),
    contentApi(),
    // After contentApi, so a route with a local mirror keeps it; only what
    // app.mjs falls through on reaches the real handler. /api/github has no
    // mirror — its logic is identical in dev and production, so dev runs
    // the same file Vercel deploys rather than a copy of it.
    vercelApi({ "/api/embed-check": "/api/embed-check.ts", "/api/github": "/api/github.ts", "/api/spotify": "/api/spotify.ts" }),
  ],
});
