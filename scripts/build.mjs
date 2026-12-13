// Bundles the demo into docs/ (static files, ready for GitHub Pages).
import { build } from "esbuild";
import { mkdirSync, writeFileSync } from "node:fs";

mkdirSync("docs/assets", { recursive: true });

await build({
  entryPoints: { app: "src/demo/main.tsx" },
  outdir: "docs/assets",
  bundle: true,
  minify: true,
  sourcemap: false,
  format: "esm",
  target: "es2020",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  loader: { ".css": "css" },
  logLevel: "info",
});

// Relative paths so it works under https://user.github.io/repo/
writeFileSync(
  "docs/index.html",
  `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Notification center demo</title>
  <link rel="stylesheet" href="./assets/app.css" />
</head>
<body>
  <div id="root"></div>
  <script type="module" src="./assets/app.js"></script>
</body>
</html>
`,
);
writeFileSync("docs/.nojekyll", "");
console.log("Built docs/");
