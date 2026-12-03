// Built from the saved move (Code/flaps.moves.js): this page builds the box, calls openFlaps, draws and measures.
// Compare its report before and after a change.   node render.mjs flaps.demos.js <folder>   BOARDS_ARGS="box"
import * as THREE from "three";
import { V, D, turnY, MM } from "../../../Code/act.kit.js";
import { handMoves } from "../../../Code/hand.moves.js";
import { flapMoves } from "../../../Code/flaps.moves.js";
import { T, report, kit, prop, box, sdBox, draw, view, tilt, table, run } from "./act.stage.js";

const { worst, clearances, handsVsBody } = kit;
const hands = handMoves(kit), { handDeep, handCloud } = hands;
const flaps5 = flapMoves(kit, hands);
const both = (a, b) => [a, b];

function parcel() {
  tilt(0.72);
  const YAW = 14, W = turnY(YAW), inSet = (p) => turnY(-YAW)(p);
  const TOP = 0.655, BW = 0.28, BH = 0.095, BD = 0.18, Z = 0.29, TH = 0.007, WALL = 0.008, SEAM = 0.006, REST = 6;
  const set = new THREE.Group(); set.rotation.y = YAW * D; T.scene.add(set);
  const tableTop = TOP - BH, tableSd = table(set, tableTop, 0.3);
  box(BW, WALL, BD, "#a9784a", [0, tableTop + WALL / 2, Z], set);
  for (const s of [-1, 1]) { box(WALL, BH, BD, "#d8a869", [s * (BW / 2 - WALL / 2), tableTop + BH / 2, Z], set); box(BW - 2 * WALL, BH, WALL, "#d8a869", [0, tableTop + BH / 2, Z + s * (BD / 2 - WALL / 2)], set); }
  const ball = prop(new THREE.SphereGeometry(0.027, 32, 20), "#d9534f", set); ball.position.set(0, tableTop + 0.036, Z);
  const FLAPW = BW / 2 - SEAM / 2, FD = BD - 2 * WALL - 0.002;
  // two plain flaps, each hinged on its side wall. s: -1 his right, +1 his left
  const flaps = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * BW / 2, TOP + TH / 2, Z); set.add(g); box(FLAPW, TH, FD, "#e6bd82", [-s * FLAPW / 2, 0, 0], g); return g; });
  const setFlap = (i, a) => (flaps[i].rotation.z = (i ? -1 : 1) * a * D);          // a: degrees up and out; below 0 it is pushed down into the box
  const boxSd = (p) => { const l = inSet(p); let d = tableSd(l); for (const s of [-1, 1]) d = Math.min(d, sdBox(l, V(s * (BW / 2 - WALL / 2), tableTop + BH / 2, Z), WALL, BH, BD), sdBox(l, V(0, tableTop + BH / 2, Z + s * (BD / 2 - WALL / 2)), BW - 2 * WALL, BH, WALL)); return d; };
  const move = flaps5.openFlaps({ yaw: YAW, top: TOP, width: BW, depth: BD, z: Z, thickness: TH, wall: WALL, seam: SEAM, rest: REST, setFlap });
  const { N, hooks, flapSd } = move, PULL = move.inputs.pull;
  hooks.forEach((h, i) => (report[`box: ${i ? "left" : "right"} hook found, deepest in its flap (mm)`] = MM(h.deep)));
  return { N, ms: 90, async frame(f) {
    const { r, acts, angle } = move.apply(f);
    [0, 1].forEach((i) => {
      const side = i ? "left" : "right";
      for (const k of [0, 1]) { const d = MM(handDeep(i, r.frames[i], acts[i].shape, flapSd(k, angle[k]))); worst(`box: ${side} hand inside a flap (mm)`, d); if (d > 3) report[`box: ${side} frames in a flap`] = `${report[`box: ${side} frames in a flap`] || ""} ${f}:${d}`; }
      worst(`box: ${side} hand inside box walls or table (mm)`, MM(handDeep(i, r.frames[i], acts[i].shape, boxSd)));
      if (acts[i].flap !== null && acts[i].flap <= PULL && acts[i].shape === hooks[i].shape) { let m = Infinity; for (const p of handCloud(i, r.frames[i], acts[i].shape)) m = Math.min(m, flapSd(i, angle[i])(p)); worst(`box: ${side} fingers gap to the flap while pulling, most (mm)`, MM(Math.max(0, m))); }
      worst(`box: ${side} hand place miss (mm)`, MM(r.miss[i]));
    });
    worst("box: left flap pushed down, most (degrees)", Math.round(-Math.min(0, angle[1])), Math.max);
    clearances(r.j, [["box or table", boxSd]], "box"); handsVsBody(r.j, "box");
    return both(draw(view(V(0.01, 0.76, 0.06), 340)), draw(view(W(V(0, TOP + 0.01, Z)), 1050, 520, 600, 2)));
  } };
}

await run({ box: parcel });
