// import { build } from 'vite';
// import { fileURLToPath } from 'url';
// import { dirname, resolve } from 'path';

// // Fix for ES modules - get __dirname equivalent
// const __filename = fileURLToPath(import.meta.url);
// const __dirname = dirname(__filename);

// const widgets = [
//   'verizon-plans',
//   'verizon-stores',
//   'verizon-phones',
//   'verizon-coverage',
// ];

// async function buildAll() {
//   console.log('Building all Verizon widgets...');
  
//   for (const widget of widgets) {
//     console.log(`Building ${widget}...`);
//     await build({
//       build: {
//         outDir: 'assets',
//         emptyOutDir: false,
//         rollupOptions: {
//           input: resolve(__dirname, `src/${widget}/index.tsx`),
//           output: {
//             entryFileNames: `${widget}-[hash].js`,
//             assetFileNames: `${widget}-[hash].[ext]`,
//           },
//         },
//       },
//     });
//   }
  
//   console.log('✅ Build complete! All widgets built successfully.');
// }

// buildAll().catch((error) => {
//   console.error('❌ Build failed:', error);
//   process.exit(1);
// });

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
for (const name of builtNames) {
  const hashedJs = `${name}-${h}.js`;
  const hashedCss = `${name}-${h}.css`;
  const hashedHtmlPath = path.join(outDir, `${name}-${h}.html`);
  const liveHtmlPath = path.join(outDir, `${name}.html`);

  const jsFile = path.join(outDir, hashedJs);
  if (!fs.existsSync(jsFile)) {
    console.warn(`Missing bundle for ${name}, expected ${jsFile}`);
    continue;
  }

  const rawJs = fs.readFileSync(jsFile, { encoding: "utf8" });
  const safeJs = rawJs.replace(/<\/script>/g, "<\\/script>");

  let safeCss = "";
  const cssFile = path.join(outDir, hashedCss);
  if (fs.existsSync(cssFile)) {
    const rawCss = fs.readFileSync(cssFile, { encoding: "utf8" });
    safeCss = rawCss.replace(/<\/style>/g, "<\\/style>");
  }

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  ${safeCss ? `<style>${safeCss}</style>` : ""}
</head>
<body>
  <div id="${name}-root"></div>
  <script type="module">${safeJs}</script>
</body>
</html>
`;

  fs.writeFileSync(hashedHtmlPath, html, { encoding: "utf8" });
  fs.writeFileSync(liveHtmlPath, html, { encoding: "utf8" });
  console.log(liveHtmlPath);
}