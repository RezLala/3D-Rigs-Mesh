// PREVIEW STAGE for the action demos: the character, props, the two panel drawing, and the frame loop. Films do not need this.
//   BOARDS_ARGS="walk"  (add ",still=0:6" for single frames, ",nodraw" to measure every frame without drawing)
import * as THREE from "three";
import { makeAlkemade } from "./alkemade.rig.js";
import { flat, marker } from "./teller3d.js";
import { V, actKit } from "../../../Code/act.kit.js";

export const ARGS = (window.ARGS || "cup").split(",");
export const ONLY = ARGS.find((a) => a.startsWith("still="))?.slice(6).split(":").map(Number);
export const NODRAW = ARGS.includes("nodraw");
const VERTS = ARGS.includes("verts");   // adds one number made from every vertex posed, to prove a rig has not moved
let vsum = 0x811c9dc5;
export function vertexHash(t) { for (const m of t.meshes) { const a = new Uint32Array(Float32Array.from(m.geometry.attributes.position.array).buffer); for (let i = 0; i < a.length; i++) vsum = Math.imul(vsum ^ a[i], 16777619) >>> 0; } }
export const T = makeAlkemade({});
export const report = {};
export const kit = actKit(T, report);

let PID = 150;
export function prop(geo, colour, parent) {
  const m = new THREE.Mesh(geo); m.frustumCulled = false;
  m.userData = { flat: flat(colour), mark: marker(PID++), name: "prop" };
  (parent || T.scene).add(m); return m;
}
export const box = (w, h, d, colour, at, parent) => { const m = prop(new THREE.BoxGeometry(w, h, d), colour, parent); if (at) m.position.set(...at); return m; };
export const sdBox = (p, c, w, h, d) => { const x = Math.abs(p.x - c.x) - w / 2, y = Math.abs(p.y - c.y) - h / 2, z = Math.abs(p.z - c.z) - d / 2; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0); };
export function draw(view, label) {
  const c = document.createElement("canvas"); c.width = view.w; c.height = view.h; const g = c.getContext("2d");
  if (VERTS) vertexHash(T);
  if (NODRAW) return c;
  g.fillStyle = "#ffdfc4"; g.fillRect(0, 0, view.w, view.h);
  const extra = []; T.scene.traverse((m) => { if (m.isMesh && m.userData.name === "prop" && m.visible) extra.push(m); });
  g.drawImage(T.draw(view, extra), 0, 0);
  if (label) { g.font = "bold 20px Arial"; g.textAlign = "center"; const w = g.measureText(label).width + 22; g.fillStyle = "#fff"; g.fillRect((view.w - w) / 2, view.h - 38, w, 30); g.fillStyle = "#2b1a26"; g.fillText(label, view.w / 2, view.h - 16); }
  return c;
}
const save = async (file, c) => fetch("/save/" + file, { method: "POST", body: await new Promise((r) => c.toBlob(r, "image/jpeg", 0.95)) });
export const tilt = (rad) => { T.scene.rotation.set(rad, 0, 0); T.scene.updateMatrixWorld(true); };
/** where a world point shows once the scene is turned toward the camera */
export const seen = (p) => p.clone().applyQuaternion(T.scene.quaternion);
export const view = (centre, ppm, w = 520, h = 600, scale = 1.5) => { const c = seen(centre); return { w, h, cx: c.x, cy: c.y, ppm, scale }; };
export function table(set, top, z, w = 0.52, d = 0.26) {
  box(w, 0.024, d, "#8f6b5c", [0, top - 0.012, z], set);
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) box(0.03, top - 0.024, 0.03, "#7a5a4d", [x, (top - 0.024) / 2, z + d / 2 - 0.03], set);
  return (p) => sdBox(p, V(0, top - 0.012, z), w, 0.024, d);
}
/** runs the act named in BOARDS_ARGS and posts its frames and report */
export async function run(ACTS) {
  const ACT = ACTS[ARGS[0]]();
  const list = ONLY || Array.from({ length: ACT.N }, (_, f) => f);
  for (const f of list) {
    const panels = await ACT.frame(f);
    if (NODRAW) continue;
    const c = document.createElement("canvas"); c.width = panels.reduce((a, p) => a + p.width, 0); c.height = panels[0].height;
    const g = c.getContext("2d"); let x = 0;
    for (const p of panels) { g.drawImage(p, x, 0); if (x) { g.fillStyle = "#fff"; g.fillRect(x - 2, 0, 4, c.height); } x += p.width; }
    await save(`${ARGS[0]}.${String(f).padStart(3, "0")}.jpg`, c);
  }
  report["frame ms"] = ACT.ms;
  if (VERTS) report["vertex hash"] = vsum;
  await fetch(`/save/${ARGS[0]}.report.json`, { method: "POST", body: JSON.stringify(report, null, 1) });
  await fetch("/done", { method: "POST" });
}
