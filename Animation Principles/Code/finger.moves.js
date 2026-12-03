// SAVED MOVE, WORK THE FINGERS: every finger joint alone, then each finger joint by joint, spread and close, the thumb
// crossing to each fingertip, a full fist, open. Use the parts (open, bend one joint, spread, thumb to a fingertip, fist)
// for counting and gestures.
//
//   const fm = fingerMoves(kit, hands);
//   fm.openHand(), fm.bent(finger, joint, degrees), fm.thumbTo(finger) -> { shape, apart }, fm.fist(), fm.splayed(), fm.together()
//   const seq = fm.workFingers(); seq.list[f] = { shape, label, key }; seq.apply(f, palm) -> { r, shape }   // poses him
//
// finger: 0 index .. 3 little. joint: 0 knuckle, 1 middle, 2 tip. LIMITS: hand shapes of Alkemade's kind only; the raised
// hand's place is Alkemade's.
import * as THREE from "three";
import { V, D, cl, sm, lerp } from "./act.kit.js";
import { shapeNew, RELAX } from "./hand.moves.js";

export const NAMES = ["index", "middle", "ring", "little"];
export const HOLD_UP = { at: [-0.385, 0.945, 0.14], dir: [-0.08, 1, 0.05], palm: [0.05, 0, 1], side: [1, 0, 0.25], ms: 90 };

export function fingerMoves(kit, hands) {
  const { S0, dress } = kit;
  const { SPARE, PARTS, read, reachHands } = hands;
  const FLAT = { qF: new THREE.Quaternion(), qH: new THREE.Quaternion(), B: new THREE.Matrix4(), ha: V() };     // an unposed hand
  const openHand = () => shapeNew({ thumb: 0.05, spread: 0.85, thumbJoints: [0, 0] });
  const bent = (k, j, a) => { const s = openHand(); s.joints[k][j] = a; return s; };
  const splayed = () => { const a = openHand(); a.spread = 1; a.splay = [8, 2, -4, -10]; a.thumb = 0; return a; };
  const together = () => { const b = openHand(); b.spread = 0; b.splay = [0, 0, 0, 0]; return b; };
  const fist = () => { const f = openHand(); f.joints = [[82, 100, 70], [84, 100, 72], [86, 100, 72], [88, 100, 74]]; f.thumb = 0.85; f.thumbJoints = [30, 55]; f.spread = 0; f.cross = 0.15; f.cup = 0.6; return f; };
  // the thumb across the palm to a fingertip, found on the hand itself (kept once found)
  const found = [];
  function thumbTo(k) {
    if (found[k]) return found[k];
    const tip = PARTS[0][k + 1].filter((v) => v.s > 0.8 && v.s < 1.0), thumbTip = PARTS[0][5].filter((v) => v.s > 0.043 && v.s < 0.06);
    const mid = (list) => list.reduce((a, p) => a.add(p), V()).divideScalar(list.length);
    const make = (x) => { const [t, cross, m, e, kn, md, cup, sp] = x, s = shapeNew({ thumb: t, cross, thumbJoints: [m, e], cup, spread: 0.3 }); s.splay[k] = sp; s.joints = [0, 1, 2, 3].map((n) => (n === k ? [kn, md, md * 0.6] : [8, 10, 6])); return s; };
    const LO = [0, 0, -5, -10, 0, 0, 0, -15], HI = [1, 1, 65, 80, 85, 100, 1, 15];
    const gapOf = (s) => { SPARE[0].update(FLAT, 1.1, s); return mid(read(0, thumbTip)).distanceTo(mid(read(0, tip))); };
    let seed = 7 + k; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const cost = (x) => Math.abs(gapOf(make(x)) - 0.031) + 0.000012 * Math.abs(x[4] - x[5] * 0.75);
    let best = [0.8, 0.2 + 0.2 * k, 20, 30, 45, 50, k / 3, 0], bc = cost(best);
    for (let n = 0; n < 1400; n++) { const step = n < 600 ? 0.35 : n < 1100 ? 0.12 : 0.04; const x = best.map((v, i) => cl(v + (rnd() - 0.5) * step * (HI[i] - LO[i]), LO[i], HI[i])); const c = cost(x); if (c < bc) { bc = c; best = x; } }
    const shape = make(best);
    return (found[k] = { shape, apart: gapOf(shape) });
  }
  function workFingers() {
    const keys = [], key = (label, s, frames = 3, hold = 1) => keys.push({ label, s, frames, hold });
    key("open hand", openHand(), 1, 2);
    ["knuckle", "middle joint", "tip joint"].forEach((n, j) => { key(`index: ${n} only`, bent(0, j, [88, 102, 78][j]), 4, 2); key("open hand", openHand(), 3, 0); });
    for (let k = 1; k < 4; k++) { key(`${NAMES[k]}: knuckle`, bent(k, 0, 80), 3, 0); const b = bent(k, 0, 80); b.joints[k] = [80, 95, 0]; key(`${NAMES[k]}: + middle joint`, b, 3, 0); const c = bent(k, 0, 80); c.joints[k] = [80, 95, 70]; key(`${NAMES[k]}: + tip joint`, c, 3, 1); key("open hand", openHand(), 3, 0); }
    key("spread wide", splayed(), 4, 2); key("close together", together(), 4, 2);
    const apart = [];
    for (let k = 0; k < 4; k++) { const t = thumbTo(k); apart.push(t.apart); key(`thumb crosses to ${NAMES[k]}`, t.shape, 5, 3); }
    key("full fist", fist(), 6, 3); key("open hand", openHand(), 5, 2);
    const list = [];
    let from = keys[0].s;
    for (const k of keys) {
      for (let n = 1; n <= k.frames; n++) { const x = sm(0, 1, n / k.frames), a = from, b = k.s;
        list.push({ label: k.label, key: n === k.frames, shape: shapeNew({ thumb: lerp(a.thumb, b.thumb, x), spread: lerp(a.spread, b.spread, x), cup: lerp(a.cup, b.cup, x), cross: lerp(a.cross, b.cross, x), thumbJoints: a.thumbJoints.map((v, i) => lerp(v, b.thumbJoints[i], x)), splay: a.splay.map((v, i) => lerp(v, b.splay[i], x)), joints: a.joints.map((f, i) => f.map((v, m) => lerp(v, b.joints[i][m], x))) }) }); }
      for (let n = 0; n < k.hold; n++) list.push({ label: k.label, key: false, shape: k.s });
      from = k.s;
    }
    /** poses him with the right hand held up; palm: the way the palm looks (default toward the camera) */
    function apply(f, palm = V(...HOLD_UP.palm)) {
      const { shape, label } = list[f];
      const r = reachHands(() => S0({ "armL.z": 16 }, 0), [{ goal: V(...HOLD_UP.at), local: V(0, 0.05, 0), dir: V(...HOLD_UP.dir), palm }, null]);
      const lean = Math.acos(V().setFromMatrixColumn(r.frames[0].H, 1).normalize().y) / D;
      dress(r.j, [shape, RELAX()], r.frames, [0, 0], f);
      return { r, shape, label, lean };
    }
    return { N: list.length, ms: HOLD_UP.ms, list, apart, apply };
  }
  return { openHand, bent, splayed, together, fist, thumbTo, workFingers };
}
