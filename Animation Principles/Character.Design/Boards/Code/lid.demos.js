// Built from the saved moves (Code/lid.moves.js): this page calls pullLidAndPour, draws and measures.
// Compare its report before and after a change.   node render.mjs lid.demos.js <folder>   BOARDS_ARGS="pasta"
import * as THREE from "three";
import { V, MM, mean } from "../../../Code/act.kit.js";
import { handMoves } from "../../../Code/hand.moves.js";
import { lidMoves } from "../../../Code/lid.moves.js";
import { depthInBody } from "../../../Code/body.rules.js";
import { T, report, kit, prop, draw, view, tilt, table, run } from "./act.stage.js";

const { worst, handsVsBody } = kit;
const hands = handMoves(kit), { handDeep } = hands;
const lid7 = lidMoves(kit, hands, prop);
const both = (a, b) => [a, b];

function pasta() {
  tilt(0.5);
  const move = lid7.pullLidAndPour();
  const { N, set, W, inSet, strandAt, strands, lenOf, held, tube, field, palmAt, lieAt, END, FALL0 } = move;
  const { radius: R, height: H, length: LEN, strand: SR, count: COUNT, surface } = move.inputs;
  table(set, surface, 0.31, 0.56, 0.28);
  Object.entries(move.notes).forEach(([k, v]) => (report["pasta: " + k] = v));
  const downInto = () => {
    const up = V().setFromMatrixColumn(END.r.frames[0].H, 1).normalize(), out = V().setFromMatrixColumn(END.r.frames[0].H, 2).normalize();
    up.addScaledVector(out, -up.dot(out)).normalize(); const right = up.clone().cross(out);
    T.scene.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, out).transpose()); T.scene.updateMatrixWorld(true);
  };
  return { N, ms: 70, async frame(f) {
    const { r, shape, p, where } = move.apply(f), P = { p, shape };
    worst("pasta: left hand inside packet (mm)", MM(handDeep(1, r.frames[1], held.shape, tube(P.p))));
    held.gaps.forEach((x, k) => worst(`pasta: left ${["index", "middle", "ring", "little", "thumb"][k]} distance from packet (mm)`, MM(x)));
    worst("pasta: right hand inside packet (mm)", MM(handDeep(0, r.frames[0], P.shape, tube(P.p))));
    [0, 1].forEach((i) => worst(`pasta: ${i ? "left" : "right"} hand place miss (mm)`, MM(r.miss[i])));
    worst("pasta: elbow from straight outward, most (degrees, rule: under 90)", Math.round(Math.max(...T.checkArms())));
    { const a = T.handPoints(0), b = T.handPoints(1); let m = 9; for (let i = 0; i < a.length; i += 3) for (let j = 0; j < b.length; j += 3) m = Math.min(m, a[i].distanceTo(b[j])); worst("pasta: nearest the two hands come (mm, surface points)", MM(m), Math.min); }
    handsVsBody(r.j, "pasta");
    // strands against the sleeve wall and rim, and (once the hand is still) against the hand
    where.forEach((s, n) => {
      if (s.phase === 0) return;
      let wall = 0;
      for (let k = -0.5; k <= 0.501; k += 0.025) { const q = s.p.clone().addScaledVector(s.d, k * lenOf[n]).sub(P.p.c), y = q.dot(P.p.axis), rad = q.addScaledVector(P.p.axis, -y).length(); if (y < H / 2 && y > -H / 2 && rad > R - SR && rad < R + SR) wall = Math.max(wall, Math.min(rad - (R - SR), R + SR - rad)); }
      worst("pasta: a strand through the packet wall, most (mm)", MM(wall));
      if (wall > 0.001) report["pasta: frames with a strand in the wall"] = [...new Set([...(report["pasta: frames with a strand in the wall"] || []), f])];
      worst("pasta: a strand inside the right hand or arm, any frame (mm)", MM(field.depth(s.p, s.d, lenOf[n])));
    });
    { let m = 0; for (const s of where) for (let k = -0.5; k <= 0.5; k += 0.05) { const q = W(s.p.clone().addScaledVector(s.d, k * LEN)); m = Math.max(m, depthInBody(r.j, T.sizes, [q])); } worst("pasta: a strand inside his body (mm)", MM(m)); }
    if (f === N - 1) {
      let deep = 0, near = 0, moved = 0, overlap = 0;
      const seg = where.map((s, n) => Array.from({ length: 41 }, (_, k) => s.p.clone().addScaledVector(s.d, (k / 40 - 0.5) * lenOf[n])));
      const before = strands.map((_, n) => strandAt(n, f - 3));
      where.forEach((s, n) => { deep = Math.max(deep, field.depth(s.p, s.d, lenOf[n])); moved += before[n].p.distanceTo(s.p) > 0.0005 ? 1 : 0; });
      // two strands: closest approach of their two lines (a strand is 3.2 mm thick)
      for (let i = 0; i < COUNT; i++) for (let j = i + 1; j < COUNT; j++) { const l = new THREE.Line3(seg[j][0], seg[j][40]); let m = 9; for (let k = 0; k <= 40; k++) m = Math.min(m, seg[i][k].distanceTo(l.closestPointToPoint(seg[i][k], true, V()))); if (m < 2 * SR) overlap = Math.max(overlap, 2 * SR - m); }
      report["pasta: at the end, deepest strand into the hand (mm)"] = MM(deep);
      report["pasta: at the end, two strands into each other, most (mm)"] = MM(overlap);
      report["pasta: strands still moving at the end"] = moved;
      const mid = mean(where.map((s) => s.p.clone()));
      report["pasta: bundle centre from its aimed spot, level (mm)"] = MM(Math.hypot(mid.x - lieAt.x, mid.z - lieAt.z));
      report["pasta: bundle height over palm centre, lowest and highest strand centre (mm)"] = [MM(Math.min(...where.map((s) => s.p.y)) - palmAt.y), MM(Math.max(...where.map((s) => s.p.y)) - palmAt.y)];
    }
    const whole = draw({ ...view(V(-0.02, 0.76, 0.06), 340), bare: new Set([250]) });
    downInto();
    const above = T.meshes.filter((m) => /^(skin|ear|hair|collar|lift|strap|ring|buckle|button|zip|cross|stitch)/.test(m.userData.name));   // his head and harness are above the palm
    above.forEach((m) => (m.visible = false));
    const close = draw({ ...view(W(palmAt.clone()), 1750, 520, 600, 2), bare: new Set([250]) });
    above.forEach((m) => (m.visible = true)); tilt(0.5);
    return both(whole, close);
  } };
}

await run({ pasta });
