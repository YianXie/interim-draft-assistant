// Vite builds the page into dist/ (npm run build) and serves it while working on it (npm run dev).
// Beside the bundle it writes the /docs page, drawn once to plain HTML, the solver's wasm file and the sample files.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { defineConfig, runnerImport } from "vite";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { zipSync } from "fflate";
import { SLOTS, PAST_SLOTS } from "./src/import.ts";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// Every file served next to the page, by its path in dist/. The invented school and last year's invented files are for
// the Use sample data button; the fit file is for its download link on /docs (Use sample data never adds it); the same
// files as two zips are for the Download sample data link on each tab. The .xlsx files are already compressed, so the
// zips store them as they are.
async function extraFiles() {
  const read = async (path: string) => new Uint8Array(await readFile(here(path)));
  const out = new Map([["highs.wasm", await read("node_modules/highs/build/highs.wasm")]]);
  for (const name of SLOTS) out.set(`sample/${name}`, await read(`fixtures/school/${name}`));
  for (const name of PAST_SLOTS) out.set(`sample/${name}`, await read(`fixtures/past/${name}`));
  out.set("sample/fit.xlsx", await read("fixtures/fit/fit.xlsx"));
  const zip = (names: string[]) => zipSync(Object.fromEntries(names.map((n) => [n, [out.get(`sample/${n}`)!, { level: 0 } as const]])));
  out.set("sample/sample-this-year.zip", zip(SLOTS));
  out.set("sample/sample-last-year.zip", zip(PAST_SLOTS));
  return out;
}
const TYPES: Record<string, string> = { ".wasm": "application/wasm", ".zip": "application/zip", ".html": "text/html; charset=utf-8" };
const typeOf = (path: string) => TYPES[path.slice(path.lastIndexOf("."))] || "application/octet-stream";

// The documentation page: src/docs drawn to plain HTML, so /docs runs no script.
const DOCS = "/src/docs/page.tsx";
const drawDocs = async () => (await runnerImport<{ docsPage: () => string }>(DOCS, { configFile: false, logLevel: "warn" })).module.docsPage();

function files(): Plugin {
  return {
    name: "interim:files",
    async generateBundle() {
      for (const [fileName, source] of await extraFiles()) this.emitFile({ type: "asset", fileName, source });
      this.emitFile({ type: "asset", fileName: "docs/index.html", source: await drawDocs() });
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        try {
          const path = decodeURIComponent(new URL(req.url!, "http://x").pathname);
          if (path === "/docs" || path === "/docs/") {
            const { docsPage } = await server.ssrLoadModule(DOCS);
            res.setHeader("Content-Type", typeOf(".html")).end(docsPage());
            return;
          }
          const body = (await extraFiles()).get(path.slice(1));
          if (!body) { next(); return; }
          res.setHeader("Content-Type", typeOf(path)).end(body);
        } catch (err) {
          next(err);
        }
      });
    },
  };
}

// While working on the page, the React plugin puts an inline script in it for hot reload, which the page's policy
// refuses. src/main.tsx imports the same code as a module instead, so the inline copy is taken out.
function noInlineScript(): Plugin {
  return {
    name: "interim:no-inline-script",
    apply: "serve",
    transformIndexHtml: {
      order: "post",
      handler: (html: string) => html.replace(/<script type="module">\s*import \{ injectIntoGlobalHook \}[\s\S]*?<\/script>\s*/, ""),
    },
  };
}

export default defineConfig({
  plugins: [react(), noInlineScript(), files()],
  // The solver's CommonJS build, as before. Its node: requires only run under Node.
  resolve: { alias: { highs: here("node_modules/highs/build/highs.js") } },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    // One script, dist/app.js, as index.html has always loaded: there are no other chunks to preload.
    modulePreload: { polyfill: false },
    // Loaded from this laptop only, so its size is no concern.
    chunkSizeWarningLimit: 4096,
    rolldownOptions: { output: { entryFileNames: "app.js" } },
  },
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
});
