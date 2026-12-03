// Built from the saved moves (Code/stand.moves.js): this page calls tearStandingAndPour, draws and measures.
// Compare its report before and after a change.   node render.mjs stand.demos.js <folder>   BOARDS_ARGS="bag"
import * as THREE from "three";
import { V, MM, mean, cl } from "../../../Code/act.kit.js";
import { handMoves, SIZE } from "../../../Code/hand.moves.js";
import { standMoves } from "../../../Code/stand.moves.js";
import { depthInBody } from "../../../Code/body.rules.js";
import { T, report, kit, prop, draw, view, tilt, table, run } from "./act.stage.js";

const { worst, handsVsBody } = kit;
const hands = handMoves(kit), { band, handDeep } = hands;
const stand8 = standMoves(kit, hands, prop);
const both = (a, b) => [a, b];

function bag() {
  tilt(0.5);
  const move = stand8.tearStandingAndPour();
  const { N, set, W, inSet, c0, solid, point, half, handPoint, foldNow, worldFold, grip, turned, strandAt, strands, lenOf, field, palmAt, lieAt, END, TEAR, TIP0 } = move;
  const { height: BH, width: BW, length: LEN, strand: SR, count: COUNT } = move.inputs, tableTop = move.surface;
  table(set, tableTop, 0.31, 0.56, 0.28);
  Object.entries(move.notes).forEach(([k, v]) => (report["bag: " + k] = v));
  [0, 1].forEach((i) => (report[`bag: ${i ? "left" : "right"} grip found, hand inside the closed bag (mm)`] = MM(turned[i].deep)));
  /** every strand walked end to end: where it goes from inside the bag to outside must be the torn mouth at the top */
  let exits = 0, bad = 0, badMost = 0, frameF = 0;
  const filmCheck = (P, where) => where.forEach((s, n) => {
    const pts = Array.from({ length: 161 }, (_, k) => s.p.clone().addScaledVector(s.d, (k / 160 - 0.5) * lenOf[n]).sub(P.c).applyQuaternion(P.qi));
    const ins = pts.map((l) => { const u = l.z / BW + 0.5, v = l.y / BH + 0.5; return u >= 0 && u <= 1 && v >= 0 && v <= 1 && Math.abs(l.x) <= half(Math.sign(l.x) || 1, u, v); });
    for (let k = 1; k < pts.length; k++) if (ins[k] !== ins[k - 1]) {
      const m = pts[k].clone().add(pts[k - 1]).multiplyScalar(0.5); exits++;
      const short = BH / 2 - 0.012 - m.y;                     // how far below the mouth the crossing is
      if (short > 0) { bad++; badMost = Math.max(badMost, short); (report["bag: frames with a strand through the film"] ||= []).includes(frameF) || report["bag: frames with a strand through the film"].push(frameF); }
    }
  });
  // the close view looks straight down into his palm: fingers up the picture
  const downInto = () => {
    const up = V().setFromMatrixColumn(END.r.frames[0].H, 1).normalize(), out = V().setFromMatrixColumn(END.r.frames[0].H, 2).normalize();
    up.addScaledVector(out, -up.dot(out)).normalize(); const right = up.clone().cross(out);
    T.scene.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, out).transpose()); T.scene.updateMatrixWorld(true);
  };
  return { N, ms: 75, async frame(f) {
    const { r, shape, p, where, givenMost } = move.apply(f), P = { p, shape };
    report["bag: film gives under his fingers, most (mm)"] = MM(givenMost);
    // hands against the film
    const inside = (i) => MM(Math.min(0.03, handDeep(i, r.frames[i], P.shape[i], solid(P.p))));
    const when = f <= TEAR ? "while opening" : f < TIP0 ? "while changing grip" : "while pouring";
    worst(`bag: right hand inside the bag ${when} (mm)`, inside(0));
    worst(`bag: left hand inside the bag ${when} (mm)`, inside(1));
    if (f <= TEAR) [0, 1].forEach((i) => { for (const [part, name, a, b] of [[1, "index", 0.8, 1], [5, "thumb", 0.043, 0.06]]) worst(`bag: ${i ? "left" : "right"} ${name} tip centre from the pinched fold (mm, tip radius 16)`, MM(handPoint(r.frames[i], band(i, P.shape[i], part, a, b).divideScalar(SIZE)).distanceTo(worldFold(foldNow(i, f))))); });
    [0, 1].forEach((i) => { worst(`bag: ${i ? "left" : "right"} hand place miss (mm)`, MM(r.miss[i])); });
    worst("bag: elbow from straight outward, most (degrees, rule: under 90)", Math.round(Math.max(...T.checkArms())));
    { const a = T.handPoints(0), b = T.handPoints(1); let m = 9; for (let i = 0; i < a.length; i += 3) for (let j = 0; j < b.length; j += 3) m = Math.min(m, a[i].distanceTo(b[j])); worst("bag: nearest the two hands come (mm, surface points)", MM(m), Math.min); }
    handsVsBody(r.j, "bag");
    { let m = 0, low = 9; for (const s of [-1, 1]) for (let u = 0; u <= 1; u += 0.125) for (let v = 0; v <= 1; v += 0.05) { const p = point(s, u, v).applyQuaternion(P.p.q).add(P.p.c); m = Math.max(m, depthInBody(r.j, T.sizes, [W(p.clone())])); low = Math.min(low, p.y - tableTop); } worst("bag: bag inside his body (mm)", MM(m)); worst("bag: bag below the table top, most (mm)", MM(Math.max(0, -low))); }
    frameF = f; filmCheck(P.p, where);
    report["bag: strand passes through the bag surface, counted over all frames"] = exits;
    report["bag: of those, below the torn mouth (through the film)"] = bad;
    report["bag: worst of those, below the mouth (mm)"] = MM(badMost);
    // strands against the hand (the film is checked above)
    where.forEach((s, n) => {
      if (s.phase === 0) return;
      worst("bag: a strand inside the right hand or arm, any frame (mm)", MM(field.depth(s.p, s.d, lenOf[n])));
    });
    { let m = 0; for (const s of where) for (let k = -0.5; k <= 0.5; k += 0.05) { const q = W(s.p.clone().addScaledVector(s.d, k * LEN)); m = Math.max(m, depthInBody(r.j, T.sizes, [q])); } worst("bag: a strand inside his body (mm)", MM(m)); }
    if (f === N - 1) {
      let deep = 0, near = 0, moved = 0, overlap = 0;
      const seg = where.map((s, n) => Array.from({ length: 41 }, (_, k) => s.p.clone().addScaledVector(s.d, (k / 40 - 0.5) * lenOf[n])));
      const before = strands.map((_, n) => strandAt(n, f - 3));
      where.forEach((s, n) => { deep = Math.max(deep, field.depth(s.p, s.d, lenOf[n])); moved += before[n].p.distanceTo(s.p) > 0.0005 ? 1 : 0; });
      // two strands: closest approach of their two lines (a strand is 3.2 mm thick)
      for (let i = 0; i < COUNT; i++) for (let j = i + 1; j < COUNT; j++) { const l = new THREE.Line3(seg[j][0], seg[j][40]); let m = 9; for (let k = 0; k <= 40; k++) m = Math.min(m, seg[i][k].distanceTo(l.closestPointToPoint(seg[i][k], true, V()))); if (m < 2 * SR) overlap = Math.max(overlap, 2 * SR - m); }
      report["bag: at the end, deepest strand into the hand (mm)"] = MM(deep);
      report["bag: at the end, two strands into each other, most (mm)"] = MM(overlap);
      report["bag: strands still moving at the end"] = moved;
      const mid = mean(where.map((s) => s.p.clone()));
      report["bag: bundle centre from its aimed spot, level (mm)"] = MM(Math.hypot(mid.x - lieAt.x, mid.z - lieAt.z));
      report["bag: bundle height over palm centre, lowest and highest strand centre (mm)"] = [MM(Math.min(...where.map((s) => s.p.y)) - palmAt.y), MM(Math.max(...where.map((s) => s.p.y)) - palmAt.y)];
    }
    const whole = draw({ ...view(V(-0.02, 0.76, 0.06), 340), bare: new Set([250]) });
    const hide = () => { const m = T.meshes.filter((x) => /^(skin|ear|hair|collar|lift|strap|ring|buckle|button|zip|cross|stitch)/.test(x.userData.name) && x.visible); m.forEach((x) => (x.visible = false)); return () => m.forEach((x) => (x.visible = true)); };
    let close;
    if (f < TIP0 - 4) {                     // the opening, close on the bag's top
      tilt(0.6); close = draw({ ...view(W(c0.clone().add(V(0, BH / 2 - 0.07, 0))), 1500, 520, 600, 2), bare: new Set([250]) });
    } else {
      downInto(); const back = hide();
      close = draw({ ...view(W(palmAt.clone()), 1650, 520, 600, 2), bare: new Set([250]) }); back();
    }
    tilt(0.5);
    return both(whole, close);
  } };
}

await run({ bag });
