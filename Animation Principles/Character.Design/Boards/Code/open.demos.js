// Built from the saved moves (Code/open.moves.js): this page only builds the scene, calls openPourToss, draws and measures.
// Compare its report before and after a change.
//   node render.mjs open.demos.js <folder>   BOARDS_ARGS="air"   (",nodraw" measures every frame without drawing)
import * as THREE from "three";
import { V, D, MM, mean } from "../../../Code/act.kit.js";
import { handMoves, SIZE } from "../../../Code/hand.moves.js";
import { openMoves } from "../../../Code/open.moves.js";
import { depthInBody } from "../../../Code/body.rules.js";
import { T, report, kit, prop, draw, view, tilt, table, run } from "./act.stage.js";

const { worst, handsVsBody } = kit;
const hands = handMoves(kit);
const { band, handDeep } = hands;
const open = openMoves(kit, hands, prop);

function air() {
  tilt(0.5);
  const act = open.openPourToss();                                  // every input at its default
  const { N, set, W, inSet, standing, solid, handPoint, foldNow, worldFold, grip, turned, point, points, lenOf, field, palmAt, lieAt, info, apply, strandAt } = act;
  const { TEAR, RREL, TIP0, WIND, REL } = info;
  const BH = act.package.height, SR = act.contents.radius, LEN = act.contents.length, COUNT = act.contents.count, tableTop = act.surface.top;
  table(set, tableTop, 0.31, 0.64, 0.28);

  report["air: right and left pinch, tip centres apart (mm, 31 = touching)"] = grip.map((g) => MM(g.apart));
  [0, 1].forEach((i) => { report[`air: ${i ? "left" : "right"} grip found, hand inside the closed bag (mm)`] = MM(turned[i].deep); });
  report["air: palm faces up (1 = flat up)"] = +info.palmUp.y.toFixed(2);
  report["air: bundle slant across the fingers (degrees)"] = Math.round(Math.acos(Math.abs(info.way.dot(V(info.fingers.x, 0, info.fingers.z).normalize()))) / D);
  report["air: strands"] = COUNT; report["air: strand length (cm)"] = +(LEN * 100).toFixed(1);
  report["air: fewest touching points of a laid strand"] = info.contactsLeast; report["air: strands with nothing under them"] = info.steep;
  report["air: all strands down by frame"] = info.allDown;

  /** every strand walked end to end: where it goes from inside the bag to outside must be the torn mouth at the top */
  let exits = 0, bad = 0, badMost = 0, frameF = 0;
  const filmCheck = (P, where) => where.forEach((s, n) => {
    const pts = Array.from({ length: 161 }, (_, k) => s.p.clone().addScaledVector(s.d, (k / 160 - 0.5) * lenOf[n]).sub(P.c).applyQuaternion(P.qi));
    const ins = pts.map((l) => { const u = l.z / act.package.width + 0.5, v = l.y / BH + 0.5; return u >= 0 && u <= 1 && v >= 0 && v <= 1 && Math.abs(l.x) <= act.half(Math.sign(l.x) || 1, u, v); });
    for (let k = 1; k < pts.length; k++) if (ins[k] !== ins[k - 1]) {
      const m = pts[k].clone().add(pts[k - 1]).multiplyScalar(0.5); exits++;
      const short = BH / 2 - 0.012 - m.y;                     // how far below the mouth the crossing is
      if (short > 0) { bad++; badMost = Math.max(badMost, short); (report["air: frames with a strand through the film"] ||= []).includes(frameF) || report["air: frames with a strand through the film"].push(frameF); }
    }
  });
  // the close view looks straight down into his palm: fingers up the picture
  const END = act.poses[info.FALL0 + 1].r;             // the pose the strands were laid on
  const downInto = () => {
    const up = V().setFromMatrixColumn(END.frames[0].H, 1).normalize(), out = V().setFromMatrixColumn(END.frames[0].H, 2).normalize();
    up.addScaledVector(out, -up.dot(out)).normalize(); const right = up.clone().cross(out);
    T.scene.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, out).transpose()); T.scene.updateMatrixWorld(true);
  };
  return { N, ms: 75, async frame(f) {
    const { r, shape, p, where, givenMost } = apply(f);
    report["air: film gives under his fingers, most (mm)"] = MM(givenMost);
    // hands against the film
    const inside = (i) => MM(Math.min(0.03, handDeep(i, r.frames[i], shape[i], solid(p))));
    const when = f <= TEAR ? "while opening" : f < TIP0 ? "while changing hands" : f < REL ? "while pouring" : "after the throw";
    worst(`air: right hand inside the bag ${when} (mm)`, inside(0));
    worst(`air: left hand inside the bag ${when} (mm)`, inside(1));
    if (f > TEAR && f < RREL - 2) worst("air: right fingertips from the fold while it alone holds the bag (mm, tip radius 16)", MM(handPoint(r.frames[0], band(0, shape[0], 1, 0.8, 1).divideScalar(SIZE)).distanceTo(worldFold(foldNow(0, TEAR)))));
    if (f <= TEAR) [0, 1].forEach((i) => { for (const [part, name, a, b] of [[1, "index", 0.8, 1], [5, "thumb", 0.043, 0.06]]) worst(`air: ${i ? "left" : "right"} ${name} tip centre from the pinched fold (mm, tip radius 16)`, MM(handPoint(r.frames[i], band(i, shape[i], part, a, b).divideScalar(SIZE)).distanceTo(worldFold(foldNow(i, f))))); });
    [0, 1].forEach((i) => { worst(`air: ${i ? "left" : "right"} hand place miss (mm)`, MM(r.miss[i])); });
    if (f === N - 1) { report["air: thrown bag, lowest point above the table at rest (mm)"] = MM(Math.min(...points().map((q) => q.applyQuaternion(p.q).add(p.c).y)) - tableTop); report["air: thrown bag, ends inside the table's edges"] = points().every((q) => { q.applyQuaternion(p.q).add(p.c); return Math.abs(q.x) < 0.32 && Math.abs(q.z - 0.31) < 0.14; }); }
    worst("air: elbow from straight outward, most (degrees, rule: under 90)", Math.round(Math.max(...T.checkArms())));
    { const a = T.handPoints(0), b = T.handPoints(1); let m = 9; for (let i = 0; i < a.length; i += 3) for (let j = 0; j < b.length; j += 3) m = Math.min(m, a[i].distanceTo(b[j])); worst("air: nearest the two hands come (mm, surface points)", MM(m), Math.min); }
    handsVsBody(r.j, "air");
    { let m = 0, low = 9; for (const s of [-1, 1]) for (let u = 0; u <= 1; u += 0.125) for (let v = 0; v <= 1; v += 0.05) { const q = point(s, u, v).applyQuaternion(p.q).add(p.c); m = Math.max(m, depthInBody(r.j, T.sizes, [W(q.clone())])); low = Math.min(low, q.y - tableTop); } worst("air: bag inside his body (mm)", MM(m)); worst("air: bag below the table top, most (mm)", MM(Math.max(0, -low))); }
    frameF = f; filmCheck(p, where);
    report["air: strand passes through the bag surface, counted over all frames"] = exits;
    report["air: of those, below the torn mouth (through the film)"] = bad;
    report["air: worst of those, below the mouth (mm)"] = MM(badMost);
    // strands against the hand (the film is checked above)
    where.forEach((s, n) => {
      if (s.phase === 0) return;
      worst("air: a strand inside the right hand or arm, any frame (mm)", MM(field.depth(s.p, s.d, lenOf[n])));
    });
    { let m = 0; for (const s of where) for (let k = -0.5; k <= 0.5; k += 0.05) { const q = W(s.p.clone().addScaledVector(s.d, k * LEN)); m = Math.max(m, depthInBody(r.j, T.sizes, [q])); } worst("air: a strand inside his body (mm)", MM(m)); }
    if (f === N - 1) {
      let deep = 0, moved = 0, overlap = 0;
      const seg = where.map((s, n) => Array.from({ length: 41 }, (_, k) => s.p.clone().addScaledVector(s.d, (k / 40 - 0.5) * lenOf[n])));
      const before = where.map((_, n) => strandAt(n, f - 3));
      where.forEach((s, n) => { deep = Math.max(deep, field.depth(s.p, s.d, lenOf[n])); moved += before[n].p.distanceTo(s.p) > 0.0005 ? 1 : 0; });
      // two strands: closest approach of their two lines (a strand is 3.2 mm thick)
      for (let i = 0; i < COUNT; i++) for (let j = i + 1; j < COUNT; j++) { const l = new THREE.Line3(seg[j][0], seg[j][40]); let m = 9; for (let k = 0; k <= 40; k++) m = Math.min(m, seg[i][k].distanceTo(l.closestPointToPoint(seg[i][k], true, V()))); if (m < 2 * SR) overlap = Math.max(overlap, 2 * SR - m); }
      report["air: at the end, deepest strand into the hand (mm)"] = MM(deep);
      report["air: at the end, two strands into each other, most (mm)"] = MM(overlap);
      report["air: strands still moving at the end"] = moved;
      const mid = mean(where.map((s) => s.p.clone()));
      report["air: bundle centre from its aimed spot, level (mm)"] = MM(Math.hypot(mid.x - lieAt.x, mid.z - lieAt.z));
      report["air: bundle height over palm centre, lowest and highest strand centre (mm)"] = [MM(Math.min(...where.map((s) => s.p.y)) - palmAt.y), MM(Math.max(...where.map((s) => s.p.y)) - palmAt.y)];
    }
    const whole = draw({ ...view(V(-0.02, 0.76, 0.06), 340), bare: new Set([250]) });
    const hide = () => { const m = T.meshes.filter((x) => /^(skin|ear|hair|collar|lift|strap|ring|buckle|button|zip|cross|stitch)/.test(x.userData.name) && x.visible); m.forEach((x) => (x.visible = false)); return () => m.forEach((x) => (x.visible = true)); };
    let close;
    if (f < TIP0) {                         // the opening and the change of hands
      tilt(0.6); close = draw({ ...view(W(standing.c.clone().add(V(0, BH / 2 - 0.09, 0))), 1350, 520, 600, 2), bare: new Set([250]) });
    } else if (f < WIND) {
      downInto(); const back = hide();
      close = draw({ ...view(W(palmAt.clone()), 1650, 520, 600, 2), bare: new Set([250]) }); back();
    } else {                                // the throw, down on to the table
      tilt(0.75); close = draw({ ...view(W(V(0.06, tableTop + 0.1, 0.34)), 1000, 520, 600, 2), bare: new Set([250]) });
    }
    tilt(0.5);
    return [whole, close];
  } };
}

await run({ air });
