// Check page for Code/lift.moves.js and Code/finger.moves.js. Acts "cup" and "fingers".
//   node render.mjs lift.demos.js <folder>   BOARDS_ARGS="cup" | "fingers"
import * as THREE from "three";
import { V, TAU } from "../../../Code/act.kit.js";
import { handMoves, SIZE } from "../../../Code/hand.moves.js";
import { liftMoves } from "../../../Code/lift.moves.js";
import { fingerMoves, NAMES, HOLD_UP } from "../../../Code/finger.moves.js";
import { depthInBody } from "../../../Code/body.rules.js";
import { T, report, kit, prop, draw, view, run } from "./act.stage.js";

const { worst, handsVsBody } = kit;
const hands = handMoves(kit);
const mm = (x) => +(x * 1000).toFixed(1);

function cup() {
  const seq = liftMoves(kit, hands).liftAndTip(), { radius: R, height: H, taper, loop } = seq.inputs;
  const g = new THREE.Group(); T.scene.add(g);
  prop(new THREE.CylinderGeometry(R, R * taper, H, 40), "#d9534f", g);
  const top = prop(new THREE.CylinderGeometry(R * 0.84, R * 0.84, 0.002, 32), "#5a3524", g); top.position.y = H / 2 + 0.0008;
  const handle = prop(new THREE.TorusGeometry(loop.radius, loop.tube, 12, 28, Math.PI), "#d9534f", g); handle.rotation.z = -Math.PI / 2; handle.position.set(R - 0.001, 0, 0);
  return { N: seq.N, ms: seq.ms, async frame(f) {
    const a = seq.apply(f);
    g.position.copy(a.object.centre); g.quaternion.copy(a.object.quaternion);
    worst("cup: hand inside cup (mm)", mm(a.deep));
    a.grip.gaps.forEach((x, k) => worst(`cup: ${[...NAMES, "thumb"][k]} distance from cup (mm)`, mm(x)));
    worst("cup: grip point miss (mm)", mm(a.r.miss[0]));
    let m = 0; for (const p of a.object.points()) m = Math.max(m, depthInBody(a.r.j, T.sizes, [p])); worst("cup: cup inside head or body (mm)", mm(m));
    handsVsBody(a.r.j, "cup");
    return [draw(view(V(0, 0.775, 0), 340)), draw(view(a.object.centre, 1900, 520, 600, 2.2))];
  } };
}

function fingers() {
  const seq = fingerMoves(kit, hands).workFingers();
  seq.apart.forEach((d, k) => (report[`fingers: thumb tip to ${NAMES[k]} tip, centres apart (mm, 31 = touching)`] = mm(d)));
  report["fingers: frames"] = seq.N;
  report["fingers: key frames"] = seq.list.map((x, i) => (x.key ? i : -1)).filter((i) => i >= 0).join(" ");
  return { N: seq.N, ms: seq.ms, async frame(f) {
    const out = [];
    for (const [palm, side] of [[V(...HOLD_UP.palm), false], [V(...HOLD_UP.side), true]]) {
      const a = seq.apply(f, palm), which = side ? "side" : "palm";
      worst(`fingers: hand place miss, ${which} view (mm)`, mm(a.r.miss[0]));
      worst(`fingers: hand lean from upright, ${which} view (degrees)`, Math.round(a.lean));
      const c = V(0, 0.075, 0).multiplyScalar(SIZE).applyMatrix4(a.r.frames[0].H);
      out.push(draw(view(c, 2000, 520, 600, 2.4), side ? `${a.label} (from the side)` : `${a.label} (palm)`));
    }
    return out;
  } };
}

await run({ cup, fingers });
