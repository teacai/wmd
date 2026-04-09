#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
BUILD="$DIR/build"
SRC="$DIR/src"

rm -rf "$BUILD"
mkdir -p "$BUILD"

export SRC BUILD

echo "Bundling JS..."
node --input-type=module <<'SCRIPT'
import { readFileSync, writeFileSync } from "fs";

const SRC = process.env.SRC;
const BUILD = process.env.BUILD;

// Module load order (respects import dependencies)
const modules = [
  "i18n.js",
  "formula.js",
  "validator.js",
  "chart.js",
  "parser.js",
  "renderer.js",
  "wmd.js",
];

let bundle = "(function(global){\n'use strict';\n\n";

for (const file of modules) {
  let code = readFileSync(`${SRC}/${file}`, "utf8");

  // Strip import statements
  code = code.replace(/^import\s+\{[^}]*\}\s+from\s+['"][^'"]+['"];?\s*$/gm, "");
  code = code.replace(/^import\s+\w+\s+from\s+['"][^'"]+['"];?\s*$/gm, "");

  // Strip export keywords (export const, export function, export class, export default)
  code = code.replace(/^export default /gm, "");
  code = code.replace(/^export\s+(const|let|var|function|class|async\s+function)\s/gm, "$1 ");
  code = code.replace(/^export\s*\{[^}]*\};?\s*$/gm, "");

  bundle += `// ── ${file} ${"─".repeat(60 - file.length)}\n\n${code.trim()}\n\n`;
}

// Expose WMD globally
bundle += `\nif(typeof module!=='undefined'&&module.exports){module.exports=WMD}else{global.WMD=WMD}\n`;
bundle += `})(typeof globalThis!=='undefined'?globalThis:typeof window!=='undefined'?window:this);\n`;

writeFileSync(`${BUILD}/wmd.js`, bundle);

// ── Minify ──────────────────────────────────────────────────────────
// Simple but effective minification using only Node.js:
// - Strip comments (block and line)
// - Collapse whitespace
// - Strip leading/trailing whitespace per line
// - Remove empty lines

function minifyJS(src) {
  let out = src;
  // Remove block comments (but not inside strings — good enough for our code)
  out = out.replace(/\/\*[\s\S]*?\*\//g, "");
  // Remove line comments (only when preceded by whitespace or start of line)
  out = out.replace(/(^|[\s;{}()])\/\/(?!['"]).*/gm, "$1");
  // Collapse multiple newlines
  out = out.replace(/\n{2,}/g, "\n");
  // Trim each line
  out = out.split("\n").map(l => l.trim()).filter(Boolean).join("\n");
  return out;
}

const minified = minifyJS(bundle);
writeFileSync(`${BUILD}/wmd.min.js`, minified);

const fullSize = Buffer.byteLength(bundle);
const minSize = Buffer.byteLength(minified);
console.log(`  wmd.js     ${(fullSize / 1024).toFixed(1)}KB`);
console.log(`  wmd.min.js ${(minSize / 1024).toFixed(1)}KB (${((1 - minSize / fullSize) * 100).toFixed(0)}% smaller)`);
SCRIPT

echo "Bundling CSS..."
node --input-type=module <<'SCRIPT'
import { readFileSync, writeFileSync } from "fs";

const SRC = process.env.SRC;
const BUILD = process.env.BUILD;

const css = readFileSync(`${SRC}/styles.css`, "utf8");
writeFileSync(`${BUILD}/wmd.css`, css);

// Minify CSS
function minifyCSS(src) {
  let out = src;
  // Remove comments
  out = out.replace(/\/\*[\s\S]*?\*\//g, "");
  // Remove newlines and collapse whitespace
  out = out.replace(/\s*\n\s*/g, "");
  // Collapse spaces around { } : ; ,
  out = out.replace(/\s*([{}:;,])\s*/g, "$1");
  // Remove trailing semicolons before }
  out = out.replace(/;}/g, "}");
  // Collapse remaining whitespace runs
  out = out.replace(/\s{2,}/g, " ");
  return out.trim();
}

const minified = minifyCSS(css);
writeFileSync(`${BUILD}/wmd.min.css`, minified);

const fullSize = Buffer.byteLength(css);
const minSize = Buffer.byteLength(minified);
console.log(`  wmd.css     ${(fullSize / 1024).toFixed(1)}KB`);
console.log(`  wmd.min.css ${(minSize / 1024).toFixed(1)}KB (${((1 - minSize / fullSize) * 100).toFixed(0)}% smaller)`);
SCRIPT

echo ""
echo "Build complete: $BUILD/"
ls -lh "$BUILD/"
