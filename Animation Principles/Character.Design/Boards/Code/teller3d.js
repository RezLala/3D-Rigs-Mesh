// The teller in 3D: three.js on the Character Motion Kit skeleton (rig_core.js, not changed). For each still the skeleton
// is posed with the kit's own channels, smooth curves are run through its joints, and the volumes along them are joined
// (smooth union) into one mesh per colour, so neck, head and chest bend as one skin. The ink is drawn from the picture:
// one bold line round the whole figure, thin lines only where one colour meets another or one part passes in front.
import * as THREE from "three";
import { makeRig } from "../../../../Character%20Motion%20Kit/rig_core.js";
import { INK, OUT, IN, DROP, COL, POSES, FLAPS, hair as hair2d, strands as strands2d } from "./teller2d.js";

/** points along a path of the 2D drawing */
const along = (d, n) => { const e = document.createElementNS("http://www.w3.org/2000/svg", "path"); e.setAttribute("d", d); const len = e.getTotalLength(); return Array.from({ length: n }, (_, i) => { const p = e.getPointAtLength((len * i) / (n - 1)); return [p.x, p.y]; }); };

export const U = 0.004;   // one unit of the 2D drawing in metres
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const DIM = { hip: 0.50, thigh: 0.25, shin: 0.24, spine: 0.36, neck: 0.07, upper: 0.20, fore: 0.19, shoulderW: 0.085, hipW: 0.072 };

export const POSE = [
  { yaw: 46, hair: 0, bow: [[-0.1, -0.02, 0], [0.01, -0.11, 0]], bend: { "elbowR": 30, "elbowL": 56, "spine.x": 14, "spine.y": -4, "head.x": -9, "head.y": -15, "head.z": 3, "armR.x": -24, "armR.z": 54, "armL.x": 66, "armL.z": 30,
    "legL.x": 17, "kneeL": 6, "legL.z": 5, "legR.x": -12, "kneeR": 5, "legR.z": 6 }, face: {}, wrist: [0.35, -0.5] },
  { yaw: 42, hair: 1, bow: [[0, -0.12, 0], [0.04, -0.12, 0]], bend: { "spine.x": -17, "spine.y": -6, "head.x": 13, "head.y": -13, "head.z": 5, "armR.x": -18, "armR.z": 74, "elbowR": 34, "armL.x": 34, "armL.z": 112, "elbowL": 44,
    "legL.x": 52, "kneeL": 26, "legL.z": 6, "legR.x": 2, "kneeR": 4, "legR.z": 4 }, face: { happy: true }, wrist: [0.5, -0.45], pitch: [0, 0.28] },
];

// ---------- distance shapes ----------
const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h); };
const ellipsoid = (c, r, q) => { const qi = q ? q.clone().invert() : null, p = V(); return (x) => { p.copy(x).sub(c); if (qi) p.applyQuaternion(qi); const k0 = Math.hypot(p.x / r[0], p.y / r[1], p.z / r[2]), k1 = Math.hypot(p.x / (r[0] * r[0]), p.y / (r[1] * r[1]), p.z / (r[2] * r[2])); return k1 ? k0 * (k0 - 1) / k1 : -Math.min(...r); }; };
/** a round tube along a curve, its radius running through a list */
function tube(points, radii, n = 28) {
  const curve = points.length === 4 ? new THREE.CubicBezierCurve3(...points) : points.length === 3 ? new THREE.QuadraticBezierCurve3(...points) : new THREE.LineCurve3(...points);
  const P = curve.getPoints(n), R = P.map((_, i) => { const x = (i / n) * (radii.length - 1), j = Math.min(radii.length - 2, Math.floor(x)), k = x - j, s = k * k * (3 - 2 * k); return radii[j] + (radii[j + 1] - radii[j]) * (0.5 * k + 0.5 * s); });
  const seg = P.slice(1).map((b, i) => { const a = P[i], d = [b.x - a.x, b.y - a.y, b.z - a.z]; return [a.x, a.y, a.z, d[0], d[1], d[2], d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-9, R[i], R[i + 1] - R[i]]; });
  const f = (x) => { let best = 1e9; for (const s of seg) { const px = x.x - s[0], py = x.y - s[1], pz = x.z - s[2], t = clamp((px * s[3] + py * s[4] + pz * s[5]) / s[6], 0, 1), d = Math.hypot(px - s[3] * t, py - s[4] * t, pz - s[5] * t) - s[7] - s[8] * t; if (d < best) best = d; } return best; };
  f.curve = curve; return f;
}
const union = (k, ...fs) => (x) => fs.slice(1).reduce((d, f) => smin(d, f(x), k), fs[0](x));
const grad = (f, p, e = 0.0015) => V(f(V(p.x + e, p.y, p.z)) - f(V(p.x - e, p.y, p.z)), f(V(p.x, p.y + e, p.z)) - f(V(p.x, p.y - e, p.z)), f(V(p.x, p.y, p.z + e)) - f(V(p.x, p.y, p.z - e))).normalize();
/** move a point out along a direction until it sits `lift` off the surface */
function onSurface(f, from, dir, lift) { const p = from.clone(); for (let i = 0; i < 90; i++) { const d = f(p) - lift; if (d > -0.0005) break; p.addScaledVector(dir, Math.max(0.001, -d * 0.8)); } return p; }

/** surface nets: one smooth mesh from a distance shape inside a box, normals taken from the shape itself */
function skin(f, min, max, h) {
  const n = [0, 1, 2].map((i) => Math.ceil((max.getComponent(i) - min.getComponent(i)) / h) + 1), [nx, ny, nz] = n, val = new Float32Array(nx * ny * nz), p = V();
  const id = (i, j, k) => i + nx * (j + ny * k), B = 6, reach = h * B * 1.4;
  for (let bk = 0; bk < nz; bk += B) for (let bj = 0; bj < ny; bj += B) for (let bi = 0; bi < nx; bi += B) {
    const d = f(p.set(min.x + h * (bi + B / 2), min.y + h * (bj + B / 2), min.z + h * (bk + B / 2))), far = Math.abs(d) > reach;
    for (let k = bk; k < Math.min(nz, bk + B); k++) for (let j = bj; j < Math.min(ny, bj + B); j++) for (let i = bi; i < Math.min(nx, bi + B); i++) val[id(i, j, k)] = far ? d : f(p.set(min.x + h * i, min.y + h * j, min.z + h * k));
  }
  const pos = [], nor = [], idx = [], cell = new Int32Array(nx * ny * nz).fill(-1);
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = C.map(([a, b, c]) => val[id(i + a, j + b, k + c)]), neg = v.filter((x) => x < 0).length; if (!neg || neg === 8) continue;
    let sx = 0, sy = 0, sz = 0, m = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); sx += C[a][0] + (C[b][0] - C[a][0]) * t; sy += C[a][1] + (C[b][1] - C[a][1]) * t; sz += C[a][2] + (C[b][2] - C[a][2]) * t; m++; }
    const q = V(min.x + h * (i + sx / m), min.y + h * (j + sy / m), min.z + h * (k + sz / m)), g = grad(f, q); q.addScaledVector(g, -clamp(f(q), -h, h));
    cell[id(i, j, k)] = pos.length / 3; pos.push(q.x, q.y, q.z); nor.push(g.x, g.y, g.z);
  }
  const quad = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = val[id(i, j, k)] < 0;
    if (s !== val[id(i + 1, j, k)] < 0) quad(cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i, j - 1, k)]);
    if (s !== val[id(i, j + 1, k)] < 0) quad(cell[id(i - 1, j, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i - 1, j, k)]);
    if (s !== val[id(i, j, k + 1)] < 0) quad(cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i, j, k)], cell[id(i - 1, j, k)]);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); geo.setIndex(idx); return geo;
}

// ---------- her face, painted once and laid on the front of the head ----------
/** o: eyes "open" | "happy" | "shut", mouth "open" | "happy" | "mid" | "small" | "oh" | "closed", look (pupils across), brow (lift) */
export function faceTexture(happy, o = {}) {
  const eyes = o.eyes || (happy ? "happy" : "open"), lips = o.mouth || (happy ? "happy" : "open"), look = o.look || 0, brow = o.brow || 0;
  const S = 1024, span = 110, c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d");
  g.translate(S / 2, S / 2); g.scale(S / span, S / span); g.lineCap = "round"; g.lineJoin = "round";
  const line = (d, w, col = INK) => { g.strokeStyle = col; g.lineWidth = w; g.stroke(new Path2D(d)); }, fill = (d, col) => { g.fillStyle = col; g.fill(new Path2D(d)); };
  const oval = (x, y, rx, ry, col, r = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, r, 0, 7); g.fillStyle = col; g.fill(); };
  for (const s of [-1, 1]) {
    const x = s * 14.5;
    if (eyes === "happy") { line(`M${x - 10} -10 Q${x} -27 ${x + 10} -10`, 4.4); line(`M${x + s * 10} -11 q${s * 5} 1 ${s * 9} -4 M${x + s * 9} -15 q${s * 4} -1 ${s * 7} -7`, 3.2); }
    else if (eyes === "shut") { line(`M${x - 10} -13 Q${x} -3 ${x + 10} -13`, 4.4); line(`M${x + s * 10} -13 q${s * 5} 1 ${s * 9} 5 M${x + s * 7} -10 q${s * 4} 2 ${s * 6} 7`, 3.2); }
    else { oval(x, -12, 10.5, 15, COL.cream); g.strokeStyle = INK; g.lineWidth = 2.6; g.stroke(); oval(x + 1.5 + look, -11, 5, 5, INK); oval(x + 3.4 + look, -13.2, 1.6, 1.6, "#fff"); line(`M${x + s * 10} -17 q${s * 6} 0 ${s * 10} -5 M${x + s * 8.5} -22 q${s * 5} -2 ${s * 8} -8 M${x + s * 5} -25.5 q${s * 3} -3 ${s * 4} -9`, 3.3); }
    const up = eyes === "happy"; line(`M${x - 9} ${(up ? -32 : -31) - brow} Q${x + s * 1} ${(up ? -41 : -39) - brow * 1.3} ${x + 9} ${(up ? -34 : -33) - brow}`, 4);
    g.globalAlpha = 0.65; oval(s * 29, 12, 9, 6, COL.blush); g.globalAlpha = 1;
    for (const [dx, dy] of [[-4, -6], [3, -4], [0, -10]]) oval(s * 27 + dx, 12 + dy, 1.5, 1.5, "#a4603c");
  }
  if (lips === "closed") { line("M-16 24 Q0 36 16 24", 4); line("M-19 22 q3 -1 4 3 M19 22 q-3 -1 -4 3", 2.4); }
  else if (lips === "oh") { g.beginPath(); g.ellipse(0, 31, 8.5, 9.5, 0, 0, 7); g.fillStyle = COL.mouth; g.fill(); g.strokeStyle = INK; g.lineWidth = IN; g.stroke(); }
  else {
    const big = lips === "happy", [sx, sy] = lips === "mid" ? [0.94, 0.66] : lips === "small" ? [0.82, 0.38] : [1, 1], top = big ? 22 : 25;
    const m = new DOMMatrix().translate(0, top).scale(sx, sy).translate(0, -top), shaped = (d, by = m) => { const p = new Path2D(); p.addPath(new Path2D(d), by); return p; };
    const mouth = shaped(big ? "M-19 17 Q0 27 19 17 C19 38 10 45 0 45 C-11 45 -19 37 -19 17Z" : "M-17 21 Q0 29 17 21 C16 35 9 41 0 41 C-9 41 -16 35 -17 21Z");
    g.fillStyle = COL.mouth; g.fill(mouth); g.save(); g.clip(mouth); g.fillStyle = COL.tongue; g.fill(shaped("M-14 47 Q0 28 14 47Z")); g.restore(); g.strokeStyle = INK; g.lineWidth = IN; g.stroke(mouth);
    g.lineWidth = 2.4; g.stroke(shaped(big ? "M-21 15 q3 -1 4 3 M21 15 q-3 -1 -4 3" : "M-19 19 q3 -1 4 3 M19 19 q-3 -1 -4 3", new DOMMatrix().scale(sx, 1)));
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.userData.span = span * U; return t;
}

// ---------- building one pose ----------
/** every point the shapes hang on, read from a posed skeleton; `was` keeps each thumb on the same side as the frame before */
export function joints(rig, P, was) {
  const J = rig.J;
  // P.sharp: the bend gathers at the elbow or knee (still round), so the joint reads when it moves
  const jointCurve = (a, m, b, k = 0.76) => { const mid = a.clone().add(b).multiplyScalar(0.5), Q = mid.clone().add(m.clone().sub(mid).multiplyScalar(4 / (3 * k))); return [a, a.clone().lerp(Q, k), b.clone().lerp(Q, k), b]; };
  const wp = (j, x = 0, y = 0, z = 0) => J[j].localToWorld(V(x, y, z)), wq = (j) => J[j].getWorldQuaternion(new THREE.Quaternion());
  const dirOf = (q, x, y, z) => V(x, y, z).applyQuaternion(q);

  // spine, neck and head: the neck leaves the chest along the spine and arrives along the head
  const hips = wp("hips"), base = wp("neck"), chestUp = dirOf(wq("chest"), 0, 1, 0), rootUp = dirOf(wq("root"), 0, 1, 0);
  const spine = [hips.clone().addScaledVector(rootUp, -0.075), hips.clone().addScaledVector(rootUp, 0.11), base.clone().addScaledVector(chestUp, -0.17), base.clone().addScaledVector(chestUp, -0.015)];
  const hq = wq("head"), headUp = dirOf(hq, 0, 1, 0), midUp = chestUp.clone().add(headUp).normalize();
  const end = base.clone().addScaledVector(midUp, 0.165), anchor = V(0, -0.128, -0.022), centre = end.clone().sub(anchor.clone().applyQuaternion(hq));
  const neckPts = [base.clone().addScaledVector(chestUp, -0.07), base.clone().addScaledVector(chestUp, 0.05), end.clone().addScaledVector(headUp, -0.065), end];
  const arms = ["R", "L"].map((s, i) => {
    const bow = V(...P.bow[i]);
    const sh = wp("arm" + s), el = wp("elbow" + s), ha = wp("hand" + s);
    const ctrl = el.clone().multiplyScalar(2).sub(sh.clone().add(ha).multiplyScalar(0.5)).add(bow);
    const pts = P.sharp ? jointCurve(sh, el.clone().addScaledVector(bow, 0.5), ha) : [sh, ctrl, ha];
    const along = ha.clone().sub(pts[pts.length - 2]).normalize(), turn = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -P.wrist[i] * (s === "R" ? -1 : 1)), d = along.clone().applyQuaternion(turn);
    const across = V(0, 0, 1).cross(d).normalize(); if (was ? across.dot(was.arms[i].across) < 0 : across.y < 0) across.negate();
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, d, across.clone().cross(d)));
    return { s, sh, ha, ctrl, pts, along, d, across, q };
  });
  const legs = ["R", "L"].map((s, i) => {
    const hip = wp("leg" + s), kn = wp("knee" + s), ft = wp("foot" + s), ctrl = kn.clone().multiplyScalar(2).sub(hip.clone().add(ft).multiplyScalar(0.5));
    const a0 = (P.yaw + (P.toe ? P.toe[i] : s === "L" ? 34 : 16)) * Math.PI / 180, fwd = V(Math.sin(a0), 0, Math.cos(a0)); fwd.y = P.pitch ? P.pitch[i] : 0; fwd.normalize();
    const low = ft.clone().add(V(0, 0.01, 0));
    return { s, hip, ft, ctrl, pts: P.sharp ? jointCurve(hip, kn, low) : [hip, ctrl, low], fwd };
  });
  return { hips, base, chestUp, spine, hq, headUp, end, centre, neckPts, arms, legs, chestQ: wq("chest"), rootQ: wq("root") };
}

export function build(n) {
  const P = typeof n === "object" ? n : POSE[n], rig = makeRig(DIM), J = rig.J;
  for (const [c, v] of Object.entries(P.bend)) rig.setChannel(c, v);
  rig.place([0, 0, 0], P.yaw); rig.object.updateMatrixWorld(true);
  // stand her on the ground: the lower foot decides
  const low = Math.min(J.footL.getWorldPosition(V()).y, J.footR.getWorldPosition(V()).y); rig.setChannel("root.y", 0.046 - low); rig.object.updateMatrixWorld(true);
  const j = joints(rig, P), { base, chestUp, spine, hq, headUp, end, centre } = j;
  const H = (x, y, z) => V(x, y, z).applyQuaternion(hq).add(centre);
  const neck = tube(j.neckPts, [0.047, 0.036, 0.035, 0.042]);
  const skull = union(0.05, ellipsoid(H(0, 0.004, -0.004), [0.188, 0.198, 0.182], hq), ellipsoid(H(0, -0.072, 0.042), [0.142, 0.122, 0.128], hq));
  const nose = union(0.022, ellipsoid(H(0, -0.022, 0.192), [0.036, 0.031, 0.04], hq), ellipsoid(H(0, -0.006, 0.222), [0.027, 0.025, 0.027], hq));
  const head = union(0.016, skull, nose), skinShape = union(0.014, head, neck);

  const torso0 = tube(spine, [0.176, 0.128, 0.1, 0.086, 0.052], 40), hem = spine[0], hemUp = spine[1].clone().sub(spine[0]).normalize();
  const torso = (x) => Math.max(torso0(x), -((x.x - hem.x) * hemUp.x + (x.y - hem.y) * hemUp.y + (x.z - hem.z) * hemUp.z) - 0.012);
  const arms = j.arms.map((a) => {
    const { s, sh, ha, pts, along, d, across, q } = a;
    const sleeve = tube(pts, [0.05, 0.036, 0.029]);
    const mitt = union(0.022, tube([ha.clone().addScaledVector(d, -0.012), ha.clone().addScaledVector(d, 0.05)], [0.025, 0.042]), ellipsoid(ha.clone().addScaledVector(d, 0.064), [0.048, 0.064, 0.034], q),
      tube([ha.clone().addScaledVector(d, 0.026).addScaledVector(across, 0.022), ha.clone().addScaledVector(d, 0.07).addScaledVector(across, 0.078)], [0.022, 0.018]));
    const cut = (x) => Math.max(sleeve(x), (x.x - ha.x) * along.x + (x.y - ha.y) * along.y + (x.z - ha.z) * along.z - 0.004);
    return { s, sh, ha, d, mid: sleeve.curve.getPoint(0.5), sleeve: cut, mitt };
  });
  const coat = (x) => smin(smin(torso(x), arms[0].sleeve(x), 0.028), arms[1].sleeve(x), 0.028);

  const legs = j.legs.map(({ s, ft, pts, fwd }) => {
    const shoe = union(0.03, tube([ft.clone().addScaledVector(fwd, -0.012), ft.clone().addScaledVector(fwd, 0.13).add(V(0, -0.008, 0))], [0.05, 0.044]), ellipsoid(ft.clone().addScaledVector(fwd, 0.118).add(V(0, -0.002, 0)), [0.056, 0.046, 0.056]));
    const flat = (x) => Math.max(shoe(x), -(x.y - (ft.y - 0.045)));
    return { s, trouser: tube(pts, [0.058, 0.038, 0.028]), shoe: fwd.y > 0 ? shoe : flat, ft };
  });

  // hair: the flip is the 2D drawing's own shape, given a round thickness behind the head and turned to the camera,
  // so it curls the same way in both. On the head it is an even layer over the skull, ending in one smooth hairline.
  const l2 = P.l2 ?? POSES[n].hair, up = headUp.clone(), right = V(1, 0, 0).addScaledVector(up, -up.x).normalize(), front = right.clone().cross(up).normalize();
  const outline = along(hair2d(l2), 160), flat2 = (a, b) => { let d = 1e9, inside = false; for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) { const [ax, ay] = outline[i], [bx, by] = outline[j], ex = bx - ax, ey = by - ay, t = clamp(((a - ax) * ex + (b - ay) * ey) / (ex * ex + ey * ey || 1e-9), 0, 1); d = Math.min(d, Math.hypot(a - ax - ex * t, b - ay - ey * t)); if ((ay > b) !== (by > b) && a < ax + ex * (b - ay) / ey) inside = !inside; } return inside ? -d : d; };
  const DEPTH = -0.035, flipPoint = (x, y, w = 0) => centre.clone().addScaledVector(right, x * U).addScaledVector(up, -y * U).addScaledVector(front, DEPTH + w);
  // its flat distance is measured once on a fine grid, then read back (measuring every point took minutes)
  const G0 = -170, G1 = 90, NG = 521, step = (G1 - G0) / (NG - 1), table = new Float32Array(NG * NG);
  for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) table[j * NG + i] = flat2(G0 + i * step, G0 + j * step);
  const read = (a, b) => { const x = clamp((a - G0) / step, 0, NG - 1.001), y = clamp((b - G0) / step, 0, NG - 1.001), i = x | 0, j = y | 0, fx = x - i, fy = y - j, k = j * NG + i; return (table[k] * (1 - fx) + table[k + 1] * fx) * (1 - fy) + (table[k + NG] * (1 - fx) + table[k + NG + 1] * fx) * fy + Math.hypot(a - clamp(a, G0, G1), b - clamp(b, G0, G1)); };
  const fp = V(), flip = (x) => { fp.copy(x).sub(centre); const a = fp.dot(right), b = fp.dot(up), c = fp.dot(front) - DEPTH, d2 = read(a / U, -b / U) * U, r = 0.042, qx = d2 + r, qy = Math.abs(c) - (0.07 - r); return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r; };
  const inv = hq.clone().invert(), lp = V(), HL = [[-0.14, -0.11], [-0.09, -0.065], [-0.04, -0.035], [0.02, 0.028], [0.08, 0.062], [0.14, 0.13], [0.22, 0.2]];
  const hairline = (y) => { let i = 0; while (i < HL.length - 2 && y > HL[i + 1][0]) i++; const [y0, z0] = HL[i], [y1, z1] = HL[i + 1], t = clamp((y - y0) / (y1 - y0), 0, 1); return z0 + (z1 - z0) * t; };
  const scalp = (x) => { lp.copy(x).sub(centre).applyQuaternion(inv); return Math.max(skull(x) - 0.016, (lp.z - hairline(lp.y)) * 0.75, -(lp.y + 0.12)); };
  const hair = (x) => smin(scalp(x), flip(x), 0.008);
  const ears = [-1, 1].map((s) => ellipsoid(H(s * 0.214, -0.022, -0.012), [0.026, 0.045, 0.036], hq));

  const dome = ellipsoid(H(0, 0.1, -0.012), [0.218, 0.226, 0.214], hq);
  const crown = (x) => { lp.copy(x).sub(centre).applyQuaternion(inv); return Math.max(dome(x), -(lp.y - (0.125 + 0.2 * lp.z)) * 0.95); };
  // the brim is swung towards the side, as in the drawing, and grows out of the crown as one cap
  const swing = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), 0.62), bc = V(0, 0.172, 0.262).applyQuaternion(swing);
  const brim = ellipsoid(H(bc.x, bc.y, bc.z), [0.125, 0.027, 0.19], hq.clone().multiply(swing).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.07)));
  const cap = union(0.018, crown, brim);

  return { rig, j, spine, base, end, centre, hq, H, neck, head, skinShape, torso, coat, arms, legs, hair, scalp, flip, flipPoint, front, l2, ears, cap, dome, chestUp, chestQ: j.chestQ, P };
}

// ---------- materials: flat colour with one soft step of shade; a second material writes part number and depth ----------
const VERT = `attribute float sub; varying float vSub; varying vec3 vN; varying vec3 vW; varying float vZ; void main(){ vSub = sub; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); vec4 mv = viewMatrix*w; vZ = -mv.z; gl_Position = projectionMatrix*mv; }`;
export const flat = (c, face, even) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: VERT,
  uniforms: { colour: { value: new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace) }, faceMap: { value: face?.map || null }, headInv: { value: face?.inv || new THREE.Matrix4() }, span: { value: face?.span || 1 }, useFace: { value: face ? 1 : 0 }, even: { value: even ? 1 : 0 } },
  fragmentShader: `uniform vec3 colour; uniform sampler2D faceMap; uniform mat4 headInv; uniform float span; uniform int useFace; uniform int even; varying vec3 vN; varying vec3 vW;
    void main(){ vec3 N = normalize(vN); vec3 c = colour; float l = dot(N, normalize(vec3(.40,.60,.70)));
      if (even == 0) c *= mix(vec3(.91,.84,.82), vec3(1.), smoothstep(-.10,-.03,l));
      if (useFace == 1) { vec3 h = (headInv*vec4(vW,1.)).xyz; if (h.z > .06 && length(h) < .27) { vec4 t = texture2D(faceMap, vec2(h.x/span+.5, h.y/span+.5)); c = mix(c, t.rgb, t.a); } }
      gl_FragColor = vec4(c,1.); }` });
export const marker = (part) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: VERT, uniforms: { part: { value: part } },
  fragmentShader: `uniform float part; varying float vZ; varying float vSub; void main(){ float z = clamp(vZ/8., 0., 1.)*65535.; float hi = floor(z/256.); gl_FragColor = vec4((part + 100.*step(.5, vSub))/255., hi/255., floor(z - hi*256.)/255., 1.); }` });

export function figure(n) {
  const B = build(n), parts = [], { H, hq, centre, P } = B;
  const add = (geo, colour, face, name) => { if (!geo.attributes.sub) geo.setAttribute("sub", new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count), 1)); parts.push({ geo, colour, face, name, id: parts.length + 1 }); };
  const box = (pts, pad) => { const b = new THREE.Box3().setFromPoints(pts); b.expandByScalar(pad); return [b.min, b.max]; };
  const mesh = (f, pts, pad, h, colour, name) => add(skin(f, ...box(pts, pad), h), colour, undefined, name);
  const h = 0.0042;

  const tex = faceTexture(P.face.happy), inv = new THREE.Matrix4().compose(centre, hq, V(1, 1, 1)).invert();
  const body = skin(B.skinShape, ...box([centre, B.base.clone().addScaledVector(B.chestUp, -0.08)], 0.27), h * 0.75), at0 = body.attributes.position, q0 = V();
  body.setAttribute("sub", new THREE.Float32BufferAttribute(Float32Array.from({ length: at0.count }, (_, i) => { q0.fromBufferAttribute(at0, i); return B.head(q0) <= B.neck(q0) + 0.002 ? 1 : 0; }), 1));
  add(body, COL.skin, { map: tex, inv, span: tex.userData.span }, "skin");
  for (const e of B.ears) mesh(e, [centre], 0.27, h * 0.9, COL.skin, "head");
  mesh(B.hair, [centre, B.flipPoint(-114, -20), B.flipPoint(-100, 58)], 0.23, h * 0.75, COL.hair, "hair");
  mesh(B.cap, [centre], 0.48, h * 0.95, COL.cap, "head");
  mesh(B.coat, [...B.spine, ...B.arms.flatMap((a) => [a.sh, a.mid, a.ha])], 0.24, h * 1.15, COL.coat, "coat");
  if (!P.noMitt) B.arms.forEach((a, i) => mesh(a.mitt, [a.ha], 0.17, h * 0.75, COL.skin, "hand" + i));
  for (const l of B.legs) {
    mesh(l.trouser, [B.spine[0], l.ft, l.trouser.curve.getPoint(0.5)], 0.08, h, l.s === "R" ? COL.legFront : COL.legBack, "trouser" + (l.s === "R" ? 0 : 1));
    mesh(l.shoe, [l.ft], 0.18, h, l.s === "R" ? COL.shoeFront : COL.shoeBack, "shoe" + (l.s === "R" ? 0 : 1));
  }

  // the collar: the drawing's own two flaps, laid round the neck and over the coat, so the open V reads as in 2D
  const upC = B.chestUp, rightC = V(1, 0, 0).addScaledVector(upC, -upC.x).normalize(), frontC = rightC.clone().cross(upC).normalize();
  const lay = (x, y) => {
    const mx = x * U * 1.08, my = -y * U * 1.08 + 0.006, R = 0.072 + 0.42 * Math.max(0, 0.03 - my), q = B.base.clone().addScaledVector(rightC, mx).addScaledVector(upC, my);
    let w = R * Math.sqrt(Math.max(0.2, 1 - (mx / R) ** 2));
    const p = q.clone().addScaledVector(frontC, w); for (let k = 0; k < 60 && B.coat(p) < 0.013; k++) p.addScaledVector(frontC, 0.0025);
    return p;
  };
  for (const d of FLAPS) {
    const flat = along(d, 70).slice(0, -1).map(([x, y]) => new THREE.Vector2(x, y));
    let tris = THREE.ShapeUtils.triangulateShape(flat, []).map((t) => t.map((i) => flat[i]));
    for (let k = 0; k < 3; k++) tris = tris.flatMap(([a, b, c]) => { const m = (p, q) => new THREE.Vector2((p.x + q.x) / 2, (p.y + q.y) / 2), ab = m(a, b), bc = m(b, c), ca = m(c, a); return [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]; });
    const memo = new Map(), pos = []; for (const t of tris) for (const v of t) { const key = v.x.toFixed(3) + "," + v.y.toFixed(3); if (!memo.has(key)) memo.set(key, lay(v.x, v.y)); const q = memo.get(key); pos.push(q.x, q.y, q.z); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    add(g, COL.coat, undefined, "cloth"); parts[parts.length - 1].light = frontC;
  }

  // things that lie on the coat are found by walking out from the spine to its surface
  const spineAt = (t) => new THREE.CubicBezierCurve3(...B.spine).getPoint(t);
  const lie = (t, ang, lift) => onSurface(B.torso, spineAt(t), V(Math.sin(ang), 0, Math.cos(ang)), lift);
  const yaw = P.yaw * Math.PI / 180;
  for (const t of [0.46, 0.25]) mesh(ellipsoid(lie(t, yaw * 0.75, 0.004), [0.022, 0.022, 0.022]), [lie(t, yaw * 0.75, 0.004)], 0.034, 0.0025, COL.gold, "button");
  const bagAt = lie(0.27, -0.55, 0.045), bagOut = V(Math.sin(-0.16), 0, Math.cos(-0.16));
  const bq = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), bagOut).premultiply(new THREE.Quaternion().setFromAxisAngle(bagOut, P.hair * -0.45));
  const bagShape = ellipsoid(bagAt, [0.118, 0.098, 0.055], bq);
  mesh(bagShape, [bagAt], 0.14, h, COL.bag, "bag");
  const onBag = (x, y, lift) => onSurface(bagShape, bagAt.clone().add(V(x, y, 0).applyQuaternion(bq)), V(0, 0, 1).applyQuaternion(bq), lift);
  const flapPts = Array.from({ length: 13 }, (_, i) => { const x = -0.096 + i * 0.016; return onBag(x, -0.022 + 0.062 * (x / 0.096) ** 2, 0.0); });
  const wire = (pts, r, colour, name) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, r, 8, false), colour, undefined, name);
  wire(flapPts, 0.0034, INK, "bag");
  mesh(ellipsoid(onBag(0, -0.036, 0.006), [0.022, 0.022, 0.022]), [onBag(0, -0.036, 0.006)], 0.032, 0.0025, COL.gold, "bag");
  // the strap lies on whatever of the coat faces us, so it runs unbroken from the bag to under the near collar
  const s0 = onBag(0.01, 0.09, -0.004), s1 = lie(0.9, -0.5, 0.002);
  const strap = [s0, ...Array.from({ length: 15 }, (_, i) => { const q = s0.clone().lerp(s1, (i + 1) / 16); q.z -= 0.06; for (let k = 0; k < 120 && B.coat(q) < 0.004; k++) q.z += 0.0025; for (let k = 0; k < 120 && B.coat(q) > 0.007; k++) q.z -= 0.0025; return q; }), s1];
  wire(strap, 0.011, COL.strap, "strap");
  // the button on her cap and three strands of hair
  const btn = onSurface(B.dome, H(0, 0.11, 0), V(-0.4, 0.72, 0.56).applyQuaternion(hq).normalize(), 0.004);
  mesh(ellipsoid(btn, [0.031, 0.031, 0.031]), [btn], 0.045, 0.003, COL.gold, "head");
  // the three strands are the drawing's own, laid on the face of the flip
  for (const d of strands2d(B.l2)) wire(along(d, 11).map(([x, y]) => onSurface(B.hair, B.flipPoint(x, y), B.front, 0.0012)), 0.0036, COL.hairLine, "flip");
  return { parts, B, bag: { at: bagAt, out: bagOut } };
}

const cache = new Map();
const get = (n) => { if (!cache.has(n)) cache.set(n, figure(n)); return cache.get(n); };
/** where the figure's middle is, and where the middle of her neck is, in metres across and up */
export const middle = (n) => { const { B } = get(n); const xs = [B.centre.x, B.spine[0].x, ...B.legs.map((l) => l.ft.x), ...B.arms.map((a) => a.ha.x + a.d.x * 0.08)]; return (Math.min(...xs) + Math.max(...xs)) / 2; };
export const neckAt = (n) => { const { B } = get(n); return [(B.base.x + B.end.x) / 2 + 0.024, (B.base.y + B.end.y) / 2]; };

const gl = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, alpha: true });
gl.outputColorSpace = THREE.LinearSRGBColorSpace;

/** a still as a canvas of w by h: an orthographic camera (no lens stretches the head), then the ink */
export function render(n, o) {
  const { parts, B } = get(n), scene = new THREE.Scene();
  const meshes = parts.map((p) => { const m = new THREE.Mesh(p.geo); m.userData = { flat: flat(p.colour, p.face, p.light), mark: marker(p.id) }; scene.add(m); return m; });
  return picture(scene, meshes, B.legs.map((l) => l.ft), o);
}

/** any scene of meshes (each with userData.flat and userData.mark) drawn and inked; feet are for the ground shadow */
export function picture(scene, meshes, feet, o) {
  const K = 2, W = o.w * K, Hh = o.h * K;
  const hw = o.w / o.ppm / 2, hh = o.h / o.ppm / 2, cam = new THREE.OrthographicCamera(-hw, hw, hh, -hh, 0.1, 8); cam.position.set(o.cx, o.cy, 4); cam.lookAt(o.cx, o.cy, 0);
  gl.setSize(W, Hh, false); gl.setClearColor(0x000000, 0);
  const shot = (key) => { for (const m of meshes) m.material = m.userData[key]; gl.render(scene, cam); const c = document.createElement("canvas"); c.width = W; c.height = Hh; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(gl.domElement, 0, 0); return [c, g.getImageData(0, 0, W, Hh)]; };
  const [, marks] = shot("mark"), [colour] = shot("flat");

  const N = W * Hh, id = new Uint8Array(N), z = new Float32Array(N), m = marks.data;
  for (let i = 0; i < N; i++) { if (m[i * 4 + 3] > 127) { id[i] = m[i * 4]; z[i] = ((m[i * 4 + 1] << 8) + m[i * 4 + 2]) / 65535 * 8; } }
  // part edges are smoothed a little (the commonest neighbour wins), so the ink runs in clean curves
  const raw = id.slice(), count = new Uint16Array(256);
  for (let y = 4; y < Hh - 4; y++) for (let x = 4; x < W - 4; x++) {
    const i = y * W + x; if (raw[i - 3] === raw[i] && raw[i + 3] === raw[i] && raw[i - 3 * W] === raw[i] && raw[i + 3 * W] === raw[i]) continue;
    let best = raw[i]; const seen = [];
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const v = raw[i + dy * W + dx]; if (!count[v]) seen.push(v); count[v]++; }
    for (const v of seen) if (count[v] > count[best]) best = v;
    for (const v of seen) count[v] = 0;
    if (best !== id[i] && best && raw[i] && !o.bare?.has(raw[i]) && !o.bare?.has(best)) { id[i] = best; for (const j of [i - 1, i + 1, i - W, i + W, i - 2, i + 2, i - 2 * W, i + 2 * W]) if (raw[j] === best) { z[i] = z[j]; break; } }
  }
  const ink = document.createElement("canvas"); ink.width = W; ink.height = Hh; const ig = ink.getContext("2d"), img = ig.createImageData(W, Hh), a = img.data;
  const rgb = [1, 3, 5].map((k) => parseInt(INK.slice(k, k + 2), 16));
  const disc = (r) => { const d = []; for (let y = -Math.ceil(r); y <= r; y++) for (let x = -Math.ceil(r); x <= r; x++) if (x * x + y * y <= r * r) d.push([x, y]); return d; };
  const outer = disc(OUT * o.scale * K), fine = o.thin ? disc(OUT * o.scale * K * 0.6) : outer, inner = disc(IN * o.scale * K / 2), slim = o.thin ? disc(IN * o.scale * K * 0.4) : inner, low = [[0, 0], DROP.map((v) => Math.round(v * o.scale * K))];
  const put = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= Hh) return; const k = (y * W + x) * 4; a[k] = rgb[0]; a[k + 1] = rgb[1]; a[k + 2] = rgb[2]; a[k + 3] = 255; };
  const drops = new Uint8Array(N);
  for (let y = 2; y < Hh - 2; y++) for (let x = 2; x < W - 2; x++) {
    const i = y * W + x; if (!id[i] || o.bare?.has(id[i])) continue;   // o.bare: parts drawn with no ink (hair thin things)
    for (const [step, back] of [[1, -1], [W, -W], [-1, 1], [-W, W]]) {
      const j = i + step;
      if (!id[j]) { for (const [ox, oy] of low) for (const [dx, dy] of (o.thin?.has(id[i]) ? fine : outer)) { const u = x + dx + ox, v = y + dy + oy; if (!id[v * W + u]) put(u, v); } continue; }
      if (o.bare?.has(id[j])) continue;
      // a line where one part meets another, or where the near surface drops away to one behind it
      const jump = z[j] - z[i], smooth = z[i] - z[i + back];
      if (o.soft?.has(id[i] * 256 + id[j])) { if (jump > 0.0065) drops[i] = 1; continue; }
      if (id[j] !== id[i] && step > 0) for (const [dx, dy] of (o.thin?.has(id[i]) && o.thin.has(id[j]) ? slim : inner)) put(x + dx, y + dy);
      if (id[j] === id[i] && jump > 0.01 && jump - Math.max(0, smooth) * 2 > 0.008) drops[i] = 1;
    }
  }
  for (let i = 0; i < N; i++) {
    if (drops[i] !== 1) continue;
    const run = [i]; drops[i] = 2;
    for (let k = 0; k < run.length; k++) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const j = run[k] + dy * W + dx; if (drops[j] === 1) { drops[j] = 2; run.push(j); } }
    if (run.length >= 22 * o.scale) for (const j of run) for (const [dx, dy] of (o.thin?.has(id[j]) ? slim : inner)) put((j % W) + dx, ((j / W) | 0) + dy);
  }
  ig.putImageData(img, 0, 0);

  const c = document.createElement("canvas"); c.width = o.w; c.height = o.h; const g = c.getContext("2d"); g.imageSmoothingQuality = "high";
  if (o.shadow) {   // one ground shadow under the feet that touch the ground
    const on = feet.filter((f) => f.y < 0.1).map((f) => f.x), xs = on.length > 1 ? on : [on[0], on[0] + 0.12], x = ((xs[0] + xs[1]) / 2 + 0.032 - o.cx) * o.ppm + o.w / 2, y = (o.cy - 0.004) * o.ppm + o.h / 2;
    g.fillStyle = "rgba(150,80,50,.22)"; g.beginPath(); g.ellipse(x, y, (Math.abs(xs[1] - xs[0]) / 2 + 0.16) * o.ppm, 11 * o.scale, 0, 0, 7); g.fill();
  }
  g.drawImage(colour, 0, 0, o.w, o.h); g.drawImage(ink, 0, 0, o.w, o.h);
  return c;
}
