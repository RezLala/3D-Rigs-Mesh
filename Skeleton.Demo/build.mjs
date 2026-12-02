// Builds Skeleton.Moving.html, one file with three.js inside, so it opens by double click.
// In this folder: npm install three esbuild, then node build.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";
const here = fileURLToPath(new URL(".", import.meta.url));
const js = esbuild.buildSync({ entryPoints: [here + "skeleton.js"], bundle: true, minify: true, format: "iife", write: false }).outputFiles[0].text;
const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Moving skeleton, three.js</title>
<style>html,body{margin:0;height:100%;background:#3b2f47;color:#f6ecd8;font:14px/1.4 system-ui,sans-serif}body{display:flex;flex-direction:column}
#view{flex:1;min-height:0;position:relative;overflow:hidden}canvas{position:absolute;inset:0;display:block;touch-action:none}#read{position:absolute;left:12px;top:10px;white-space:pre;pointer-events:none;font-variant-numeric:tabular-nums;font-size:12px}
footer{padding:8px 12px 12px;background:#2e2439}#moves,#row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:6px}
button{background:#f6ecd8;color:#2e2439;border:0;border-radius:8px;padding:6px 12px;font:inherit;cursor:pointer}button.on{background:#f0a35e}label{display:flex;gap:6px;align-items:center}</style>
<div id="view"><div id="read"></div></div>
<footer><div id="note"></div><div id="moves"></div><div id="row"><button id="pause">Pause</button><label>Speed <input id="speed" type="range" min="0.2" max="2" step="0.1" value="1"></label><label><input id="slices" type="checkbox"> Show twist slices</label><span>Drag to turn, scroll to zoom</span></div></footer>
<script>${js.replace(/<\/script/g, "<\\/script")}</script>`;
writeFileSync(here + "Skeleton.Moving.html", html);
console.log("built", Math.round(html.length / 1024), "KB");
