// node Character.Design/Boards/Code/render.mjs <page.js> [out folder]
// Draws a page of ours in headless Chrome and saves what it posts. One picture at a time, one at a time.
// A page saves with:  await fetch("/save/Name.jpg", { method: "POST", body: blob });  and ends with POST /done.
// Another browser: set CMK_BROWSER to its path. Pages need the three.js module at Character Motion Kit/Preview/vendor/three.module.js (not included).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../../.."), library = path.resolve(repo, "..");
const script = path.resolve(here, process.argv[2] || "board2d.js");
const out = path.resolve(process.argv[3] || path.resolve(path.dirname(script), "../Pictures"));
if (!script.startsWith(repo + path.sep) || !fs.existsSync(script)) { console.error("Give a page script inside this repo."); process.exit(1); }
const slot = process.env.RENDER_SLOT || "";   // optional: a script that waits for a free render place
if (fs.existsSync(slot)) await import(pathToFileURL(slot).href);

const browser = process.env.CMK_BROWSER || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const url0 = "/" + path.relative(library, script).split(path.sep).map(encodeURIComponent).join("/");
const index = url0.replace(/[^/]+$/, "index.html");
const html = `<!doctype html><meta charset="utf-8"><title>Boards</title><script>window.ARGS=${JSON.stringify(process.env.BOARDS_ARGS || "")}</script>
<script type="importmap">{"imports":{"three":"/Character%20Motion%20Kit/Preview/vendor/three.module.js"}}</script>
<script>addEventListener("error",e=>fetch("/fail",{method:"POST",body:String(e.message||e.target.src)}),true);
addEventListener("unhandledrejection",e=>fetch("/fail",{method:"POST",body:String(e.reason&&e.reason.stack||e.reason)}));</script>
<script type="module" src="${path.basename(script)}"></script>`;

let finish;
const finished = new Promise((r) => (finish = r));
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  if (req.method === "POST") {
    const body = [];
    req.on("data", (d) => body.push(d));
    req.on("end", () => {
      res.end();
      if (url.startsWith("/save/")) { fs.mkdirSync(out, { recursive: true }); const name = path.basename(url); fs.writeFileSync(path.join(out, name), Buffer.concat(body)); console.log("drawn", name); }
      else finish(url === "/done" ? "" : Buffer.concat(body).toString() || "the page failed");
    });
    return;
  }
  if (url === decodeURIComponent(index)) { res.setHeader("Content-Type", "text/html"); res.end(html); return; }
  const file = path.join(library, url);
  if (!file.startsWith(library + path.sep) || !url.endsWith(".js") || !fs.existsSync(file)) { res.statusCode = 404; res.end(); return; }
  res.setHeader("Content-Type", "text/javascript"); res.end(fs.readFileSync(file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "boards-"));
const child = spawn(browser, ["--headless=new", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-first-run", "--remote-debugging-port=0",
  `--user-data-dir=${profile}`, `http://127.0.0.1:${server.address().port}${index}`], { stdio: "ignore" });
const limit = Number(process.env.BOARDS_TIMEOUT) || 300;   // seconds
const timer = setTimeout(() => finish(`timed out after ${limit} seconds`), limit * 1000);
const error = await finished;
clearTimeout(timer);
await new Promise((r) => { child.once("exit", r); child.kill(); });
server.closeAllConnections(); server.close();
try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* the browser still holds it */ }
if (error) { console.error(error); process.exit(1); }
process.exit(0);
