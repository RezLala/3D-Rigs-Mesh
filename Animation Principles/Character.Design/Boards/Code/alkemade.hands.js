// Alkemade's hands, a copy of teller.hands.js with the wrist rebuilt:
//  * the hand sits ON THE FOREARM: three angles at the wrist (roll, any number of degrees; bend; side), never loose vectors
//  * ONE soft surface: a low box cage (palm, fingers and thumb grown out of it) smoothed twice; round at the wrist, which
//    starts inside the cuff and curves with it, so no break shows
//  * thumbs point forward when the arms hang (the old frame had the left and right hands swapped)
// Hand space: 0 0 0 is the wrist, +Y runs to the fingers, +X to the thumb, +Z is the side of the palm.
import * as THREE from "three";
import { wristFrame, wristFor, WRIST_LIMIT as LIMIT } from "../../../Code/joints3d.js";
export { wristFrame, wristFor, LIMIT };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const HS = 1.24;                       // a little bigger than the old mitt, so each finger reads
const STEPS = 2, SPREAD0 = 0.3, THUMB0 = 0.3;
/** where the wrist stops following the forearm and starts following the hand (hand space, along the fingers) */
const BEND = [-0.022, 0.02];

// index, middle, ring, little (from the thumb side)
const FINGERS = [{ x: 0.0315, len: 0.057, fan: 0.36, r: 0.0122 }, { x: 0.0107, len: 0.065, fan: 0.1, r: 0.0124 }, { x: -0.0104, len: 0.061, fan: -0.16, r: 0.0122 }, { x: -0.0308, len: 0.047, fan: -0.44, r: 0.0112 }];

// Joint by joint control. All optional; a pose without them draws exactly as before.
//   joints      [index, middle, ring, little], each [knuckle, middle joint, tip] in degrees (+ folds to the palm), or null to keep curl
//   splay       [4] degrees each finger leans on its own, + toward the thumb, added to spread
//   thumbJoints [middle joint, tip] of the thumb in degrees
//   cross       0..1 the thumb swings across the palm toward the little finger
export const JOINT_LIMIT = { knuckle: [-20, 90], mid: [0, 105], tip: [-5, 80], splay: [-15, 15], thumbMid: [-10, 70], thumbTip: [-20, 85] };
/** where each joint sits, as a share of the finger's length (knuckle, middle, tip); the thumb's in metres along it */
export const JOINT_AT = [0.07, 0.47, 0.76];
const THUMB_AT = [0.019, 0.041], D2R = Math.PI / 180, held = (v, [a, b]) => cl(v || 0, a, b) * D2R;
/** one digit's line for a pose: where it starts, its direction, the two axes across it, and how it bends. k: 0..3 fingers, 4 thumb */
function digit(k, pose) {
  if (k < 4) {
    const f = FINGERS[k], a = f.fan * pose.spread + held(pose.splay?.[k], JOINT_LIMIT.splay), d = V(Math.sin(a), Math.cos(a), 0), e = V(Math.cos(a), -Math.sin(a), 0);
    return { base: V(f.x * (0.9 + 0.1 * pose.spread), 0.058, 0.001), d, e, k: V(0, 0, 1), to: V(0, 0, 1), total: 3.05 * cl(pose.curl[k], -0.06, 1), root: 0.3, len: f.len, hinges: pose.joints?.[k] && [JOINT_LIMIT.knuckle, JOINT_LIMIT.mid, JOINT_LIMIT.tip].map((lim, j) => [j ? JOINT_AT[j] * f.len : 0.004, held(pose.joints[k][j], lim), j === 0 ? 0.013 : j === 1 ? 0.009 : 0.008]) };
  }
  const t = cl(pose.thumb), open = V(0.86, 0.52, 0.05).normalize(), d = open.clone().lerp(V(-0.2, 0.84, 0.5).normalize(), t).normalize(), cross = cl(pose.cross || 0), to = V(-1, 0.1, 0.25);
  if (cross) { d.lerp(V(-0.8, 0.5, 0.45).normalize(), cross).normalize(); to.lerp(V(-0.25, 0.35, -0.9), cross); }
  const turned = new THREE.Quaternion().setFromUnitVectors(open, d), own = pose.thumbJoints || (cross ? [(0.95 * t - 0.1) * 11, (0.95 * t - 0.1) * 46] : null);
  return { base: V(0.026, 0.016, 0.004 + 0.008 * t + 0.006 * cross), d, e: V(-open.y, open.x, 0).normalize().applyQuaternion(turned), k: V(0, 0, 1).addScaledVector(open, -open.z).normalize().applyQuaternion(turned), to, total: 0.95 * t - 0.1, root: 0.2, len: 0.052, hinges: own && [JOINT_LIMIT.thumbMid, JOINT_LIMIT.thumbTip].map((lim, j) => [THUMB_AT[j], held(own[j], lim), 0.008]) };
}
/** the palm cup at its fullest (radians), and how much of it each digit takes: index, middle, ring, little, thumb */
const CUP = (8 * Math.PI) / 180, CUP_SHARE = [0, 0.25, 0.5, 1, 0];
/** the same share for a palm point, by how far across the hand it sits */
const cupAcross = (x) => { let i = 0; while (i < 3 && x < FINGERS[i + 1].x) i++; if (i === 3) return 1; const t = cl((FINGERS[i].x - x) / (FINGERS[i].x - FINGERS[i + 1].x)); return CUP_SHARE[i] + (CUP_SHARE[i + 1] - CUP_SHARE[i]) * t; };
const REST = { curl: [0, 0, 0, 0], thumb: THUMB0, spread: SPREAD0 };
const LINE = 28, BACK = -0.016, ON = 0.022;
/** the digit's bent centre line, as a table: points and turns from a little behind its root to past its tip */
function path(g) {
  const axis = g.d.clone().cross(g.to).normalize(), from = BACK, span = g.len + ON - BACK, P = [], Q = [];
  const angle = g.hinges ? (s) => g.hinges.reduce((sum, [at, a, w]) => sum + a * smooth(at - w, at + w, s), 0) : (s) => g.total * (g.root * smooth(-0.1, 0.3, s / g.len) + (1 - g.root) * cl(s / g.len));
  const turn = (s) => new THREE.Quaternion().setFromAxisAngle(axis, angle(s));
  const p = g.base.clone().addScaledVector(g.d, from);
  for (let i = 0; i <= LINE; i++) { P.push(p.clone()); Q.push(turn(from + (span * i) / LINE)); p.addScaledVector(g.d.clone().applyQuaternion(turn(from + (span * (i + 0.5)) / LINE)), span / LINE); }
  /** the point at (s along, a across, b through) */
  return (s, a, b, out) => {
    const u = ((s - from) / span) * LINE, i = Math.max(0, Math.min(LINE - 1, Math.floor(u))), f = cl(u - i), over = (u - i - f) * (span / LINE);
    const q = Q[i].clone().slerp(Q[i + 1], f);
    out.copy(g.e).multiplyScalar(a).addScaledVector(g.k, b).applyQuaternion(q).add(P[i].clone().lerp(P[i + 1], f));
    return over ? out.addScaledVector(g.d.clone().applyQuaternion(q), over) : out;
  };
}

// ---------------- one soft surface: a low box cage, smoothed ----------------
function cage() {
  const verts = [], faces = [];                 // a vertex: [x, y, z, palm, index, middle, ring, little, thumb]
  const add = (p, w) => { const v = [p.x, p.y, p.z, 0, 0, 0, 0, 0, 0]; for (const [k, x] of w) v[3 + k] = x; verts.push(v); return verts.length - 1; };
  // the palm: rows from the round wrist (inside the cuff) to the knuckles, nine lines across, a front and a back
  const Y = [-0.028, -0.014, 0.002, 0.02, 0.038, 0.058], WIDE = [0.0225, 0.023, 0.031, 0.0395, 0.0435, 0.043], DEEP = [0.0225, 0.022, 0.02, 0.0185, 0.0175, 0.015];
  const ROUND = [0.72, 0.66, 0.4, 0.3, 0.24, 0.12], X = [0.043, 0.0315, 0.0212, 0.0107, 0.0002, -0.0104, -0.0206, -0.0308, -0.0405];
  const side = (sign) => Y.map((y, r) => X.map((x) => {
    const t = x / 0.043; let z = DEEP[r] * Math.sqrt(1 - ROUND[r] * t * t);
    if (sign > 0) { if (r === 3 || r === 4) z *= 1 - 0.2 * (1 - t * t); if (r === 2 || r === 3) z += 0.0045 * smooth(0.15, 0.7, t); }   // a hollow palm, a full pad under the thumb
    return add(V(x * (WIDE[r] / 0.043), y, sign * z), [[0, 1]]);
  }));
  const F = side(1), B = side(-1), last = Y.length - 1;
  for (let r = 0; r < last; r++) {
    for (let c = 0; c < 8; c++) faces.push([F[r][c], F[r][c + 1], F[r + 1][c + 1], F[r + 1][c]], [B[r][c], B[r + 1][c], B[r + 1][c + 1], B[r][c + 1]]);
    faces.push([F[r][8], B[r][8], B[r + 1][8], F[r + 1][8]]);
    if (r !== 2 && r !== 3) faces.push([F[r][0], F[r + 1][0], B[r + 1][0], B[r][0]]);
  }
  for (let c = 0; c < 8; c++) faces.push([F[0][c], B[0][c], B[0][c + 1], F[0][c + 1]]);
  /** grow a digit out of a loop of six: rings [along, half width, half depth, weight on the digit] */
  const grow = (loop, k, rings) => {
    const g = digit(k, REST), at = path({ ...g, total: 0, hinges: null });
    let L = loop;
    for (const [s, w, h, hold = 1] of rings) {
      const N = [[w, h * 0.82], [0, h], [-w, h * 0.82], [-w, -h * 0.82], [0, -h], [w, -h * 0.82]].map(([a, b]) => add(at(s, a, b, V()), [[k + 1, hold], [0, 1 - hold]]));
      for (let i = 0; i < 6; i++) faces.push([L[i], L[(i + 1) % 6], N[(i + 1) % 6], N[i]]);
      L = N;
    }
    faces.push([L[0], L[1], L[4], L[5]], [L[1], L[2], L[3], L[4]]);
  };
  FINGERS.forEach((f, i) => {
    const c = 2 * i, r = f.r;
    grow([F[last][c], F[last][c + 1], F[last][c + 2], B[last][c + 2], B[last][c + 1], B[last][c]], i,
      [[0.13, 1.0, 1.12], [0.34, 0.97, 1.1], [0.47, 1.03, 1.16], [0.63, 0.92, 1.04], [0.76, 0.98, 1.1], [0.93, 0.92, 1.02], [1.07, 0.55, 0.62]].map(([u, w, h]) => [u * f.len, r * w, r * h]));
  });
  grow([F[4][0], F[3][0], F[2][0], B[2][0], B[3][0], B[4][0]], 4, [[0.024, 0.0175, 0.0185, 0.6], [0.034, 0.0148, 0.0168], [0.041, 0.0155, 0.0172], [0.051, 0.0143, 0.0152], [0.061, 0.0085, 0.009]]);
  return { verts, faces };
}
/** one Catmull Clark step; every number a vertex carries is smoothed the same way */
function smoothed({ verts, faces }) {
  const n = verts[0].length, sum = (ids, from) => { const o = new Array(n).fill(0); for (const i of ids) for (let k = 0; k < n; k++) o[k] += from[i][k] / ids.length; return o; };
  const out = verts.map(() => null), facePt = faces.map((f) => sum(f, verts)), edges = new Map(), around = verts.map(() => ({ f: [], e: new Set() }));
  faces.forEach((f, fi) => f.forEach((a, i) => { const b = f[(i + 1) % 4], key = a < b ? a + ":" + b : b + ":" + a; if (!edges.has(key)) edges.set(key, { a, b, f: [] }); edges.get(key).f.push(fi); around[a].f.push(fi); around[a].e.add(key); around[b].e.add(key); }));
  const all = verts.slice(), faceAt = facePt.map((p) => all.push(p) - 1);
  for (const e of edges.values()) { if (e.f.length !== 2) throw new Error("hand cage is not closed"); e.at = all.push(sum([e.a, e.b, faceAt[e.f[0]], faceAt[e.f[1]]], all)) - 1; }
  verts.forEach((v, i) => {
    const m = around[i].f.length, f = sum(around[i].f.map((x) => faceAt[x]), all), mids = [...around[i].e].map((k) => { const e = edges.get(k); return sum([e.a, e.b], verts); }), r = sum(mids.map((_, x) => x), mids);
    out[i] = v.map((x, k) => (f[k] + 2 * r[k] + (m - 3) * x) / m);
  });
  const keyOf = (a, b) => edges.get(a < b ? a + ":" + b : b + ":" + a).at, next = [];
  faces.forEach((f, fi) => f.forEach((a, i) => next.push([a, keyOf(a, f[(i + 1) % 4]), faceAt[fi], keyOf(f[(i + 3) % 4], a)])));
  return { verts: [...out, ...all.slice(verts.length)], faces: next };
}
let SHAPED = null;
function surface() {
  if (SHAPED) return SHAPED;
  let m = cage(); for (let i = 0; i < STEPS; i++) m = smoothed(m);
  // every face wound the same way, outward
  let six = 0; for (const f of m.faces) for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) { const [p, q, r] = [f[a], f[b], f[c]].map((i) => V(m.verts[i][0], m.verts[i][1], m.verts[i][2])); six += p.dot(q.cross(r)); }
  if (six < 0) m.faces.forEach((f) => f.reverse());
  const rest = [0, 1, 2, 3, 4].map((k) => digit(k, REST));
  const verts = m.verts.map((v) => {
    const p = V(v[0], v[1], v[2]), bound = [];
    for (let k = 0; k < 5; k++) { const w = v[4 + k]; if (w < 0.002) continue; const g = rest[k], r = p.clone().sub(g.base); bound.push([k, w, r.dot(g.d), r.dot(g.e), r.dot(g.k)]); }
    return { p, palm: 1 - bound.reduce((a, b) => a + b[1], 0), bound };
  });
  // each face is inked with the part it mostly belongs to: 0 palm, 1 to 4 fingers, 5 thumb
  const parts = Array.from({ length: 6 }, () => []);
  for (const f of m.faces) { const w = [0, 1, 2, 3, 4, 5].map((k) => f.reduce((a, i) => a + m.verts[i][3 + k], 0)); parts[w.indexOf(Math.max(...w))].push(f); }
  return (SHAPED = { verts, parts });
}

/** one hand: six meshes (palm, four fingers, thumb) that share ONE surface, so nothing is stuck on */
export function makeHand(side) {
  const { verts, parts } = surface(), count = verts.length, flip = side === "L";   // the left basis is mirrored
  const position = new THREE.BufferAttribute(new Float32Array(count * 3), 3), normal = new THREE.BufferAttribute(new Float32Array(count * 3), 3), sub = new THREE.BufferAttribute(new Float32Array(count), 1);
  const triangles = [];
  const geos = parts.map((faces) => {
    const idx = []; for (const [a, b, c, d] of faces) idx.push(...(flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]));
    triangles.push(idx);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", position); g.setAttribute("normal", normal); g.setAttribute("sub", sub); g.setIndex(idx); return g;
  });
  /** w: from wristFrame(); k: size; pose: { curl: [0..1 x4], thumb 0..1, spread 0..1, cup 0..1 (left out = flat palm), and the joint controls above (joints, splay, thumbJoints, cross) } */
  function update(w, k, pose) {
    const lines = [0, 1, 2, 3, 4].map((i) => path(digit(i, pose))), size = HS * k, pos = position.array, nor = normal.array, p = V(), q = V();
    const cup = cl(pose.cup || 0) * CUP;
    const turns = Array.from({ length: 41 }, (_, i) => new THREE.Matrix4().makeRotationFromQuaternion(w.qF.clone().slerp(w.qH, i / 40)).multiply(w.B).setPosition(w.ha));
    verts.forEach((v, i) => {
      p.copy(v.p).multiplyScalar(v.palm);
      for (const [d, weight, s, a, b] of v.bound) p.addScaledVector(lines[d](s, a, b, q), weight);
      if (cup) {
        // the palm cups: the little finger's side comes a little toward the palm, the next two follow by half and a quarter
        const share = v.bound.reduce((t, [d, weight]) => t + weight * CUP_SHARE[d], v.palm * cupAcross(v.p.x)), turn = cup * share * smooth(-0.005, 0.045, v.p.y);
        const x = p.x - FINGERS[1].x, c = Math.cos(turn), s = Math.sin(turn);
        p.x = FINGERS[1].x + x * c + p.z * s; p.z = p.z * c - x * s;
      }
      p.multiplyScalar(size).applyMatrix4(turns[Math.round(40 * smooth(...BEND, v.p.y))]).toArray(pos, i * 3);
    });
    nor.fill(0);
    const a = V(), b = V(), c = V();
    for (const idx of triangles) for (let t = 0; t < idx.length; t += 3) {
      a.fromArray(pos, idx[t] * 3); b.fromArray(pos, idx[t + 1] * 3).sub(a); c.fromArray(pos, idx[t + 2] * 3).sub(a); b.cross(c);
      for (let j = 0; j < 3; j++) { const o = idx[t + j] * 3; nor[o] += b.x; nor[o + 1] += b.y; nor[o + 2] += b.z; }
    }
    for (let i = 0; i < count; i++) a.fromArray(nor, i * 3).normalize().toArray(nor, i * 3);
    position.needsUpdate = true; normal.needsUpdate = true;
  }
  return { geos, update };
}

/** ready hand shapes */
export const SHAPE = {
  relax: { curl: [0.2, 0.25, 0.31, 0.38], thumb: 0.3, spread: 0.3 },
  open: { curl: [-0.04, -0.04, -0.04, -0.04], thumb: 0, spread: 1 },
  flat: { curl: [0.02, 0.02, 0.03, 0.04], thumb: 0.15, spread: 0.1 },
  fist: { curl: [1, 1, 1, 1], thumb: 1, spread: 0 },
  point: { curl: [-0.03, 1, 1, 1], thumb: 0.9, spread: 0.15 },
  two: { curl: [-0.03, -0.03, 1, 1], thumb: 0.95, spread: 0.85 },
  three: { curl: [-0.03, -0.03, -0.03, 1], thumb: 0.95, spread: 0.85 },
  four: { curl: [-0.03, -0.03, -0.03, -0.03], thumb: 0.98, spread: 0.9 },
  thumbsUp: { curl: [1, 1, 1, 1], thumb: 0, spread: 0 },
  cup: { curl: [0.35, 0.39, 0.42, 0.46], thumb: 0.5, spread: 0.45 },
  reach: { curl: [0.06, 0.07, 0.09, 0.13], thumb: 0.08, spread: 0.8 },
  pinch: { curl: [0.04, 0.06, 0.09, 0.13], thumb: 0.82, spread: 0.2 },
};

// the wrist itself (wristFrame, wristFor, its limits) is in the shared base, Code/joints3d.js
