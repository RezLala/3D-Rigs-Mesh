// Measures an action page in Node: no browser, nothing drawn, no render slot. Writes <act>.report.json.
//   node measure.mjs action2.demos.js <out folder> walk [run up down ...]     one report each
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const [page, out, ...acts] = process.argv.slice(2);
if (!acts.length) { console.error("node measure.mjs <page.js> <out folder> <act> [act ...]"); process.exit(1); }
if (acts.length > 1) {
  // a page builds one character once, so each act gets its own process
  for (const act of acts) execFileSync(process.execPath, [fileURLToPath(import.meta.url), page, out, act], { stdio: "inherit" });
} else {
  await import("./short4.node.mjs");
  window.ARGS = acts[0] + ",nodraw";
  globalThis.fetch = async (url, o) => {
    if (String(url).startsWith("/save/") && url.endsWith(".json")) { fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, path.basename(url)), o.body); console.log("measured", path.basename(url)); }
    return {};
  };
  await import(pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)), page)).href);
}
