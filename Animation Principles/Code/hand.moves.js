// SAVED HAND MOVES: reach, close on an object, pinch, crease hook and pull, two hand tear.
// The pour is in bundle.pour.js. Principle and Survival Kit rows are written beside each move.
//   const hands = handMoves(kit)       kit: from act.kit.js
import * as THREE from "three";
import { makeHand, wristFor, HS } from "../Character.Design/Boards/Code/alkemade.hands.js";
import { V, cl, lerp, sm, MM, mean, sideOf, turnY } from "./act.kit.js";

export const SIZE = HS * 1.1;           // hand space units -> metres
export const shapeNew = (o = {}) => ({ curl: [0, 0, 0, 0], thumb: 0.3, spread: 0.15, cup: 0, joints: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], thumbJoints: [0, 0], cross: 0, splay: [0, 0, 0, 0], ...o });
export const RELAX = () => shapeNew({ joints: [[14, 20, 12], [18, 26, 16], [22, 30, 18], [26, 34, 20]], thumb: 0.3, thumbJoints: [5, 12], spread: 0.2 });
export const SOFT = () => shapeNew({ joints: [[24, 34, 20], [30, 42, 24], [36, 48, 28], [40, 52, 30]], thumb: 0.35, thumbJoints: [8, 15], spread: 0.15 });
export const FIST = () => shapeNew({ joints: [[45, 70, 45], [52, 78, 48], [58, 84, 50], [64, 88, 52]], thumb: 0.45, thumbJoints: [10, 25], spread: 0.1 });
export const mix = (a, b, k) => shapeNew({ thumb: lerp(a.thumb, b.thumb, k), spread: lerp(a.spread, b.spread, k), cup: lerp(a.cup || 0, b.cup || 0, k), thumbJoints: a.thumbJoints.map((v, n) => lerp(v, b.thumbJoints[n], k)), joints: a.joints.map((f, n) => f.map((v, m) => lerp(v, b.joints[n][m], k))) });
/** value through [u, vector] keys, eased from key to key */
export function path(keys, u) {
  if (u <= keys[0][0]) return keys[0][1].clone();
  for (let i = 1; i < keys.length; i++) if (u <= keys[i][0]) return keys[i - 1][1].clone().lerp(keys[i][1], sm(0, 1, (u - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])));
  return keys[keys.length - 1][1].clone();
}

export function handMoves(kit) {
  const { T, J, report, S0 } = kit;
  const SPARE = [makeHand("R"), makeHand("L")];
  const FLAT = { qF: new THREE.Quaternion(), qH: new THREE.Quaternion(), B: new THREE.Matrix4(), ha: V() };
  const idxOf = (h, k) => [...new Set(h.geos[k].index.array)];
  const LEN = [0.057, 0.065, 0.061, 0.047];
  /** for each hand and each part (0 palm, 1..4 fingers, 5 thumb): vertex numbers and how far along the digit each sits */
  const PARTS = SPARE.map((h) => {
    h.update(FLAT, 1.1, { curl: [0, 0, 0, 0], thumb: 0, spread: 0 });
    const a = h.geos[0].attributes.position, td = V(0.86, 0.52, 0.05).normalize();
    return [0, 1, 2, 3, 4, 5].map((k) => idxOf(h, k).map((i) => {
      const p = V().fromBufferAttribute(a, i).divideScalar(SIZE);
      return { i, s: k === 0 ? 0 : k < 5 ? (p.y - 0.058) / LEN[k - 1] : p.sub(V(0.026, 0.016, 0.004)).dot(td) };
    }));
  });
  const read = (i, list) => { const a = SPARE[i].geos[0].attributes.position; return list.map((v) => V().fromBufferAttribute(a, v.i)); };
  const copyShape = (s) => JSON.parse(JSON.stringify({ ...s, frame: undefined }));

  /** close each digit onto an object, joint by joint, until its surface touches. sdf: world point -> metres (below 0 inside).
   *  o: { to: [knuckle, middle, tip] most, thumbTo: [swing, middle, tip] most, soft: metres the skin may give }
   *  -> { shape, gaps: [metres left at each of the five], deep: [metres inside] } */
  function closeOn(i, frame, base, sdf, o = {}) {
    const s = copyShape(base), to = o.to || [85, 100, 70], thumbTo = o.thumbTo || [1, 50, 70], soft = o.soft ?? 0.0012;
    const near = (list) => { SPARE[i].update(frame, 1.1, s); let m = Infinity; for (const p of read(i, list)) m = Math.min(m, sdf(p)); return m; };
    const run = (set, list) => {
      let good = 0;
      if (near(list) < -soft) { set(0); return; }
      for (let n = 1; n <= 48; n++) { const u = n / 48; set(u); if (near(list) < -soft) { let lo = good, hi = u; for (let b = 0; b < 5; b++) { const mid = (lo + hi) / 2; set(mid); if (near(list) < -soft) hi = mid; else lo = mid; } set(lo); return; } good = u; }
    };
    for (let k = 0; k < 4; k++) {
      const P = PARTS[i][k + 1], beyond = (f) => P.filter((v) => v.s > f);
      s.joints[k] = [0, 0, 0];
      run((u) => (s.joints[k] = to.map((a) => a * u)), beyond(0.1));
      const [a, b, c] = s.joints[k];
      run((u) => (s.joints[k] = [a, lerp(b, to[1], u), lerp(c, to[2], u)]), beyond(0.5));
      const [, d, e] = s.joints[k];
      run((u) => (s.joints[k] = [a, d, lerp(e, to[2], u)]), beyond(0.8));
    }
    const P = PARTS[i][5], beyond = (f) => P.filter((v) => v.s > f), t0 = s.thumb;
    s.thumbJoints = [0, 0];
    run((u) => (s.thumb = lerp(t0, thumbTo[0], u)), beyond(0.02));
    run((u) => (s.thumbJoints = [thumbTo[1] * u, 0]), beyond(0.025));
    run((u) => (s.thumbJoints[1] = thumbTo[2] * u), beyond(0.042));
    SPARE[i].update(frame, 1.1, s);
    const gaps = [1, 2, 3, 4, 5].map((k) => { let m = Infinity; for (const p of read(i, PARTS[i][k])) m = Math.min(m, sdf(p)); return m; });
    return { shape: s, gaps };
  }
  /** the deepest any hand vertex sits inside an object, metres (0 = clear). parts: which of 0..5 */
  function handDeep(i, frame, shape, sdf, parts = [0, 1, 2, 3, 4, 5]) {
    SPARE[i].update(frame, 1.1, shape);
    let m = 0; for (const k of parts) for (const p of read(i, PARTS[i][k])) m = Math.max(m, -sdf(p));
    return m;
  }
  /** poses him and puts each hand so that its point `local` (hand space) lands on `goal` (world), fingers along `dir`, palm to `palm`.
   *  hands: [right, left], each { goal, local, dir, palm } or null. -> { j, S, frames, miss } */
  function reachHands(make, hands) {
    const target = hands.map((h) => h && h.goal.clone().addScaledVector(h.dir.clone().normalize(), -h.local.y * SIZE).addScaledVector(h.palm.clone().normalize(), -h.local.z * SIZE));
    let j, S, frames, miss;
    for (let it = 0; it < 30; it++) {
      S = make(); S.arms = hands.map((h, i) => (h ? { target: target[i].clone(), w: 1 } : null));
      j = T.pose(S);
      frames = [0, 1].map((i) => { const h = hands[i], arm = j.arms[i], side = "RL"[i]; return T.wrist(i, arm, h ? wristFor(side, J(), arm, h.dir, h.palm, 0, { bend: 65, side: 25 }) : { roll: 0, bend: 0, side: 0 }); });
      miss = [0, 0];
      hands.forEach((h, i) => { if (!h) return; const e = h.goal.clone().sub(h.local.clone().multiplyScalar(SIZE).applyMatrix4(frames[i].H)); miss[i] = e.length(); target[i].addScaledVector(e, it < 8 ? 0.7 : it < 18 ? 0.4 : 0.2); });
      if (Math.max(...miss) < 0.0015) break;
    }
    return { j, S, frames, miss };
  }
  /** points of one digit between s = a and s = b, hand space metres, for a shape. part: 1..4 fingers, 5 thumb */
  function band(i, shape, part, a, b) { SPARE[i].update(FLAT, 1.1, shape); return mean(read(i, PARTS[i][part].filter((v) => v.s >= a && v.s <= b))); }
  const handCloud = (i, frame, shape) => { SPARE[i].update(frame, 1.1, shape); const a = SPARE[i].geos[0].attributes.position; return Array.from({ length: a.count }, (_, k) => V().fromBufferAttribute(a, k)); };

  /** PINCH: thumb and index tips holding a fold `film` metres thick. -> { s: shape, mid (hand space), apart, cost } */
  const pinchShape = (i, film = 0.004) => {
    let best = null;
    for (let t = 0.3; t <= 1.001; t += 0.05) for (let m = 0; m <= 40; m += 10) for (let k = 15; k <= 75; k += 5) {
      const s = shapeNew({ thumb: t, thumbJoints: [m, m * 0.8], joints: [[k, k * 0.8, k * 0.45], [70, 88, 58], [76, 94, 60], [82, 98, 62]], spread: 0.3 });
      const a = band(i, s, 5, 0.043, 0.06), c = band(i, s, 1, 0.8, 1), cost = Math.abs(a.distanceTo(c) - (0.031 + film)) + 0.00006 * Math.abs(k - 40) + 0.00004 * Math.abs(m - 15);
      if (!best || cost < best.cost) best = { cost, s, mid: a.clone().add(c).multiplyScalar(0.5).divideScalar(SIZE), apart: a.distanceTo(c) };
    }
    return best;
  };

  // ---------------------------------------------------------------- CREASE HOOK AND PULL
  /** the fingers of a hook hand, and the point between them that goes under the edge */
  const hookShape = (k, m, t) => shapeNew({ joints: [[k, m, t], [k + 4, m + 4, t], [k + 8, m + 6, t], [k + 12, m + 8, t]], thumb: 0.12, thumbJoints: [0, 0], spread: 0.1 });
  const pocket = (i, shape) => { const tip = band(i, shape, 1, 0.8, 1).add(band(i, shape, 2, 0.8, 1)).multiplyScalar(0.5), base = band(i, shape, 1, 0.15, 0.35).add(band(i, shape, 2, 0.15, 0.35)).multiplyScalar(0.5); return tip.lerp(base, 0.5).divideScalar(SIZE); };
  const OPEN = shapeNew({ joints: [[8, 14, 8], [12, 20, 10], [18, 28, 14], [24, 34, 18]], thumb: 0.15, spread: 0.3 });
  /** one hand's turn. v 0..1: reach over the seam, down the crease, hook under, pull to `pull` degrees, let go, back to rest.
   *  o: { hook (from the hook search), rest(i), edge(i, degrees, inward), top, z, from (the flap's resting angle), pull, fall }
   *  -> { goal, a (degrees the hand's aim has turned), shape, flap (its flap's angle, or null when not held) } */
  const creaseHookPull = (i, v, o) => {
    const h = o.hook, s = sideOf(i), seam = o.edge(i, o.from, 0);
    const above = V(seam.x - s * 0.028, o.top + 0.075, o.z), below = V(seam.x - s * 0.03, o.top - 0.014, o.z), hooked = o.edge(i, o.from, h.dx);
    if (v <= 0) return { goal: o.rest(i), a: 0, shape: OPEN, flap: null };
    if (v < 0.62) {
      const goal = path([[0, o.rest(i)], [0.22, above], [0.4, below], [0.52, hooked], [0.62, hooked]], v);
      return { goal, a: 0, shape: mix(OPEN, h.shape, sm(0.12, 0.45, v)), flap: v < 0.52 ? null : o.from };
    }
    if (v < 0.82) { const a = lerp(o.from, o.pull, sm(0.62, 0.82, v)); return { goal: o.edge(i, a, h.dx), a: a - o.from, shape: h.shape, flap: a }; }
    const out = o.edge(i, o.pull, h.dx).add(V(s * 0.01, 0.045, -0.015)), k = sm(0.82, 1, v);
    const goal = path([[0.82, o.edge(i, o.pull, h.dx)], [0.9, out], [1, o.rest(i)]], v);
    return { goal, a: (o.pull - o.from) * (1 - k), shape: mix(h.shape, OPEN, sm(0.82, 0.9, v)), flap: lerp(o.pull, o.fall, sm(0.82, 0.95, v)) + 5 * Math.sin(Math.PI * cl((v - 0.95) / 0.05)) };
  };

  // ---------------------------------------------------------------- TWO HAND TEAR
  /** timing of the tear, u 0..1: squeeze in (wind up), strain, burst, the mouth's half width `open` in metres */
  const tearAt = (u) => {
    const squeeze = sm(0.18, 0.32, u) * (1 - sm(0.34, 0.4, u));
    const strain = sm(0.34, 0.48, u), burst = sm(0.48, 0.54, u);
    const open = 0.006 * strain + 0.05 * burst + 0.008 * Math.sin(Math.PI * cl((u - 0.54) / 0.12));
    return { squeeze, strain, burst, open };
  };

  return { SPARE, PARTS, read, band, closeOn, handDeep, handCloud, reachHands, pinchShape, hookShape, pocket, OPEN, creaseHookPull, tearAt };
}
