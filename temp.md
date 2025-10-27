**Note:** Due to model limitations, the response may not account for all data in the uploaded file(s). For better results, consider using fewer or smaller file(s) with essential excerpts. [Learn more](https://you.com/support/what-are-the-context-window-limits)

You’ve replicated most of the pizzaz pattern, but two key differences are causing your error:

- Your build script does not produce the required HTML wrappers that the FastMCP server expects to load (verizon-plans.html, verizon-stores.html, etc.). Pizzaz’s build-all.mts generates those .html files inside assets/, and the Python server reads them as the widget “templates.” If the HTML doesn’t exist, you get the FileNotFoundError you’re seeing. 

- Your “serve” step should host the assets directory at http://localhost:4444 so the generated HTML can load the JS/CSS correctly, just like the examples. The examples use serve -s ./assets -p 4444 with CORS enabled. 

What to change and why

1) Replace build-all.mts so it generates …/assets/<name>.html files (exactly like pizzaz)
- In the examples, the build step:
  - Bundles each widget to JS/CSS
  - Renames to versioned names
  - Writes both <name>-<hash>.html and a convenience <name>.html referencing the JS/CSS
This is why the Python servers can do _load_widget_html("pizzaz") and find pizzaz.html. Do the same for verizon-plans, verizon-stores, verizon-phones, verizon-coverage. 

Drop-in build-all.mts (no Tailwind, minimal dependencies)
- This version:
  - Uses fast-glob to discover src/**/index.{tsx,jsx}
  - Builds each entry with Vite
  - Renames outputs with a short hash
  - Writes <name>.html and <name>-<hash>.html into assets/
  - Defaults BASE_URL to http://localhost:4444 so your static server can serve bundles

Replace your verizon_app/build-all.mts with this:

import { build, type InlineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import fg from "fast-glob";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";

const entries = fg.sync("src/**/index.{tsx,jsx}");
const outDir = "assets";

// Limit to your Verizon widgets (optional safeguard)
const targets = new Set([
  "verizon-plans",
  "verizon-stores",
  "verizon-phones",
  "verizon-coverage",
]);

function wrapEntryPlugin(virtualId: string, entryFile: string, cssPaths: string[]): Plugin {
  return {
    name: `virtual-entry-wrapper:${entryFile}`,
    resolveId(id) {
      if (id === virtualId) return id;
    },
    load(id) {
      if (id !== virtualId) return null;

      const cssImports = cssPaths.map((css) => `import ${JSON.stringify(css)};`).join("\n");

      return `
${cssImports}
export * from ${JSON.stringify(entryFile)};
import * as __entry from ${JSON.stringify(entryFile)};
export default (__entry.default ?? __entry.App);
import ${JSON.stringify(entryFile)};
`;
    },
  };
}

fs.rmSync(outDir, { recursive: true, force: true });

const builtNames: string[] = [];
for (const file of entries) {
  const name = path.basename(path.dirname(file));
  if (targets.size && !targets.has(name)) continue;

  const entryAbs = path.resolve(file);
  const entryDir = path.dirname(entryAbs);

  const perEntryCss = fg.sync("**/*.{css,pcss,scss,sass}", {
    cwd: entryDir,
    absolute: true,
    dot: false,
    ignore: ["**/*.module.*"],
  });

  const virtualId = `\0virtual-entry:${entryAbs}`;

  const config: InlineConfig = {
    plugins: [
      wrapEntryPlugin(virtualId, entryAbs, perEntryCss),
      react(),
      {
        name: "remove-manual-chunks",
        outputOptions(options) {
          if ("manualChunks" in options) delete (options as any).manualChunks;
          return options;
        },
      },
    ],
    esbuild: {
      jsx: "automatic",
      jsxImportSource: "react",
      target: "es2022",
    },
    build: {
      target: "es2022",
      outDir,
      emptyOutDir: false,
      chunkSizeWarningLimit: 2000,
      minify: "esbuild",
      cssCodeSplit: false,
      rollupOptions: {
        input: virtualId,
        output: {
          format: "es",
          entryFileNames: `${name}.js`,
          inlineDynamicImports: true,
          assetFileNames: (info) =>
            (info.name || "").endsWith(".css") ? `${name}.css` : `[name]-[hash][extname]`,
        },
        preserveEntrySignatures: "allow-extension",
        treeshake: true,
      },
    },
  };

  console.group(`Building ${name} (react)`);
  await build(config);
  console.groupEnd();
  builtNames.push(name);
  console.log(`Built ${name}`);
}

// Short hash to version the outputs
const h = crypto.createHash("sha256").update(Date.now().toString(), "utf8").digest("hex").slice(0, 4);
console.log("new hash:", h);

// Rename the main JS/CSS to include hash
for (const name of builtNames) {
  const jsPath = path.join(outDir, `${name}.js`);
  const cssPath = path.join(outDir, `${name}.css`);

  if (fs.existsSync(jsPath)) {
    fs.renameSync(jsPath, path.join(outDir, `${name}-${h}.js`));
  }
  if (fs.existsSync(cssPath)) {
    fs.renameSync(cssPath, path.join(outDir, `${name}-${h}.css`));
  }
}

// HTML wrappers referencing the hashed files and a stable live alias
const defaultBaseUrl = "http://localhost:4444";
const baseRaw = (process.env.BASE_URL || "").trim();
const baseUrl = (baseRaw.length > 0 ? baseRaw : defaultBaseUrl).replace(/\/+$/, "") || defaultBaseUrl;
console.log(`Using BASE_URL ${baseUrl} for generated HTML`);

for (const name of builtNames) {
  const hashedJs = `${name}-${h}.js`;
  const hashedCss = `${name}-${h}.css`;
  const hashedHtmlPath = path.join(outDir, `${name}-${h}.html`);
  const liveHtmlPath = path.join(outDir, `${name}.html`);
  const cssTag = fs.existsSync(path.join(outDir, hashedCss))
    ? `<link rel="stylesheet" href="${baseUrl}/${hashedCss}">`
    : "";

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  ${cssTag}
</head>
<body>
  <div id="${name}-root"></div>
  <script type="module" src="${baseUrl}/${hashedJs}"></script>
</body>
</html>
`;
  fs.writeFileSync(hashedHtmlPath, html, { encoding: "utf8" });
  fs.writeFileSync(liveHtmlPath, html, { encoding: "utf8" });
  console.log(liveHtmlPath);
}

2) Serve the assets from the assets/ folder on port 4444 (like the examples)
Update your package.json scripts to use a static server for the assets folder:

"scripts": {
  "build": "tsx build-all.mts",
  "serve": "serve -s ./assets -p 4444 --cors"
}

Install the missing dev dependency:
pnpm add -D serve fast-glob

Why: The generated HTML references BASE_URL (default http://localhost:4444). The examples serve the assets directory itself at that root, not the project root, so /verizon-plans.js resolves correctly. [[2]]

3) Build then verify the HTML exists
From verizon_app:

pnpm install
pnpm run build

Verify:
ls -la assets | egrep 'verizon-(plans|stores|phones|coverage)\.html'

You should see:
verizon-plans.html
verizon-stores.html
verizon-phones.html
verizon-coverage.html

If these don’t exist, the Python server will throw the exact FileNotFoundError you hit.

4) Run the static server (in one terminal) and the MCP server (in another)
- Terminal 1 (static assets):
  pnpm run serve
  This serves assets at http://localhost:4444 (required by the HTML your server returns). [[2]]

- Terminal 2 (Python MCP server):
  cd verizon_server_python
  source .venv/bin/activate  # if not already
  pip install -r requirements.txt
  uvicorn verizon_server_python.main:app --port 8000 --reload

5) Optional but recommended: align your React mount IDs and data flow like the examples
- The example widgets mount on an element whose id is <entry-name>-root (e.g., pizzaz-root). Your generated HTML already uses verizon-plans-root, verizon-stores-root, etc., so ensure each index.tsx mounts to that exact id:
  - verizon-plans/index.tsx -> document.getElementById("verizon-plans-root")
  - verizon-stores/index.tsx -> "verizon-stores-root"
  - verizon-phones/index.tsx -> "verizon-phones-root"
  - verizon-coverage/index.tsx -> "verizon-coverage-root"

- If you want to match the Apps SDK contract exactly like pizzaz, consume structuredContent via window.openai instead of custom window.__VERIZON_* variables. The examples rely on the host injecting toolOutput/toolResponseMetadata; your MCP server is already returning structuredContent and the correct openai/outputTemplate metadata. [[2]]

Why this fixes your error

- The FastMCP server’s _load_widget_html("verizon-plans") looks for assets/verizon-plans.html. Your current build never created that file, so the import failed at startup. Generating verizon-*.html in the assets/ folder (and serving that folder on 4444) matches how pizzaz and the solar-system demos work, eliminating the FileNotFoundError. [[2]]

Quick checklist

- After pnpm run build, confirm:
  - assets/verizon-plans.html (and stores/phones/coverage)
  - assets/verizon-plans-<hash>.js (and .css if any)
- Start static server: pnpm run serve (port 4444)
- Start MCP server: uvicorn verizon_server_python.main:app --port 8000
- Call a tool (e.g., get plans) and verify the Apps SDK renders the widget.

Reference: The examples repo documents that pnpm run build produces versioned .html, .js, and .css files in assets/, and the MCP servers read those HTML templates and return them with mime type text/html+skybridge for inline widget rendering. They also host the assets at http://localhost:4444 to be fetchable by the HTML wrapper. [[2]]

If you want, paste your current verizon_server_python/main.py (or push to your repo), and I’ll sanity-check the MIME, template_uri strings, and the assets path (Path(__file__).resolve().parent.parent / "assets") match your tree.