// The shared joint base for 3D characters (28 November 2026), moved out of Alkemade's files so every character gets the
// same moving parts. Import it; do not copy it.
// It holds the METHOD. Each character brings its own SIZES: foot profile, pivots, ankle height, leg shape.
// Metres. A foot looks along `fwd` (+ forward of the ankle), y up from the floor. Side "R" or "L"; i 0 right, 1 left.
// Joint names are the Character Motion Kit's (rig_core.js): leg, knee, foot, arm, elbow, hand + side.
//
// To fit a new character:
//   1. mesh   footForm({ profile, drop, ankle, blend }, ankle, fwd) for each foot, legShape(tube, fwd, sizes) for each leg
//   2. pivots its own ball, tip, edge (and heel, footY if they differ) go into footRoll()
//   3. joints kneeCurve(J, leg) on every leg after the skeleton is posed
//   4. bind   footWeights() ties each foot vertex to shin, foot and toes; each frame footFrame() and toeHinge() move them
//   5. motion keepAnkles() holds the ankle rule over a clip; wristFrame() and wristFor() turn the hands
import * as THREE from "three";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const RAD = Math.PI / 180;

// ---------------------------------------------------------------------------------------------------- distance shapes
export const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h); };
export const ellipsoid = (c, r, q) => { const qi = q ? q.clone().invert() : null, p = V(); return (x) => { p.copy(x).sub(c); if (qi) p.applyQuaternion(qi); const k0 = Math.hypot(p.x / r[0], p.y / r[1], p.z / r[2]), k1 = Math.hypot(p.x / (r[0] * r[0]), p.y / (r[1] * r[1]), p.z / (r[2] * r[2])); return k1 ? k0 * (k0 - 1) / k1 : -Math.min(...r); }; };
/** a round tube along a curve, its radius running through a list */
export function tube(points, radii, n = 28) {
  const curve = points.length === 4 ? new THREE.CubicBezierCurve3(...points) : points.length === 3 ? new THREE.QuadraticBezierCurve3(...points) : new THREE.LineCurve3(...points);
  const P = curve.getPoints(n), R = P.map((_, i) => { const x = (i / n) * (radii.length - 1), j = Math.min(radii.length - 2, Math.floor(x)), k = x - j, s = k * k * (3 - 2 * k); return radii[j] + (radii[j + 1] - radii[j]) * (0.5 * k + 0.5 * s); });
  const seg = P.slice(1).map((b, i) => { const a = P[i], d = [b.x - a.x, b.y - a.y, b.z - a.z]; return [a.x, a.y, a.z, d[0], d[1], d[2], d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-9, R[i], R[i + 1] - R[i]]; });
  const f = (x) => { let best = 1e9; for (const s of seg) { const px = x.x - s[0], py = x.y - s[1], pz = x.z - s[2], t = clamp((px * s[3] + py * s[4] + pz * s[5]) / s[6], 0, 1), d = Math.hypot(px - s[3] * t, py - s[4] * t, pz - s[5] * t) - s[7] - s[8] * t; if (d < best) best = d; } return best; };
  f.curve = curve; return f;
}
export const union = (k, ...fs) => (x) => fs.slice(1).reduce((d, f) => smin(d, f(x), k), fs[0](x));
const grad = (f, p, e = 0.0015) => V(f(V(p.x + e, p.y, p.z)) - f(V(p.x - e, p.y, p.z)), f(V(p.x, p.y + e, p.z)) - f(V(p.x, p.y - e, p.z)), f(V(p.x, p.y, p.z + e)) - f(V(p.x, p.y, p.z - e))).normalize();
/** move a point out along a direction until it sits `lift` off the surface */
export function onSurface(f, from, dir, lift) { const p = from.clone(); for (let i = 0; i < 90; i++) { const d = f(p) - lift; if (d > -0.0005) break; p.addScaledVector(dir, Math.max(0.001, -d * 0.8)); } return p; }

/** surface nets: one smooth mesh from a distance shape inside a box, normals taken from the shape itself */
export function skin(f, min, max, h) {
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

// ---------------------------------------------------------------------------------------------------- the foot's shape
/** a value off a foot profile at z forward of the ankle. A row: [forward, sole, top, half width] */
function along(P, z, k) {
  let i = 0; while (i < P.length - 2 && z > P[i + 1][0]) i++;
  const a = P[i], b = P[i + 1], h = b[0] - a[0], u = clamp((z - a[0]) / h, 0, 1);
  const slope = (n) => { const p = P[Math.max(0, n - 1)], q = P[Math.min(P.length - 1, n + 1)]; return (q[k] - p[k]) / (q[0] - p[0]); };
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * h * slope(i) + (-2 * u3 + 3 * u2) * b[k] + (u3 - u2) * h * slope(i + 1);
}
/** one smooth foot from heel to toe, its ankle at ft and its toes along fwd: flat sole, heel, instep, ball and toe.
 *  spec: { profile: rows [forward of the ankle, sole, top, half width] with sole and top above the floor,
 *          drop: the ankle above the sole, ankle: { at: three heights above ft, r: three radii }, blend: how softly they join } */
export function footForm({ profile: P, drop, ankle, blend }, ft, fwd) {
  const side = V(0, 1, 0).cross(fwd).normalize(), up = fwd.clone().cross(side), d = V();
  const body = (x) => {
    d.copy(x).sub(ft); const lx = d.dot(side), y = d.dot(up) + drop, z = d.dot(fwd), zc = clamp(z, P[0][0], P[P.length - 1][0]);
    const lo = along(P, zc, 1), hi = along(P, zc, 2), w = Math.max(0.004, along(P, zc, 3)), cy = lo + (hi - lo) * 0.4, under = y < cy;
    const ry = Math.max(0.003, under ? cy - lo : hi - cy), n = under ? 3.2 : 2.15;
    const e = (Math.pow(Math.pow(Math.abs(lx) / w, n) + Math.pow(Math.abs(y - cy) / ry, n), 1 / n) - 1) * Math.min(w, ry), dz = Math.abs(z - zc);
    return dz > 1e-6 ? Math.hypot(Math.max(e, 0), dz) : e;
  };
  const rise = (h) => ft.clone().addScaledVector(up, h);
  const whole = union(blend, body, tube(ankle.at.map(rise), ankle.r));
  return (x) => Math.max(whole(x), -((x.x - ft.x) * up.x + (x.y - ft.y) * up.y + (x.z - ft.z) * up.z + drop));
}

// ---------------------------------------------------------------------------------------------------- the knee
/** how closely the leg's bend gathers at the knee: 1 a corner, lower a rounder curve */
export const KNEE_GATHER = 0.86;
/** the same round leg, gathered closer to the knee so it reads (the curve still passes through the joint).
 *  leg: { s, hip, pts: four points of a cubic } -> the leg with new points */
export function kneeCurve(J, leg, k = KNEE_GATHER) {
  const kn = J["knee" + leg.s].getWorldPosition(V()), low = leg.pts[3], mid = leg.hip.clone().add(low).multiplyScalar(0.5), q = mid.clone().add(kn.sub(mid).multiplyScalar(4 / (3 * k)));
  return { ...leg, pts: [leg.hip, leg.hip.clone().lerp(q, k), low.clone().lerp(q, k), low] };
}
/** the leg's flesh on its tube: knee cap in front, calf behind, and one short fold under the cap so the knee reads from the
 *  front too. t: tube() of the leg. sizes: { blend, cap: [out, radii], calf: [back, radii], fold: dip of the line }
 *  -> { shape, knee, side, fold: points to ink } */
export function legShape(t, fwd, { blend, cap, calf, fold }) {
  const knee = t.curve.getPoint(0.5), belly = t.curve.getPoint(0.65), side = V(0, 1, 0).cross(fwd).normalize();
  const shape = union(blend, t, ellipsoid(knee.clone().addScaledVector(fwd, cap[0]), cap[1]), ellipsoid(belly.clone().addScaledVector(fwd, -calf[0]), calf[1]));
  const under = t.curve.getPoint(0.565);
  const line = [-0.55, -0.28, 0, 0.28, 0.55].map((a) => onSurface(shape, under.clone().add(V(0, -fold * (1 - a * a), 0)), fwd.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)).normalize(), 0.001));
  return { shape, knee, side, fold: line };
}

// ---------------------------------------------------------------------------------------------------- binding the foot
/** the foot's frame from leg.ft and leg.fwd. leg.roll: radians it turns on its own length (side roll onto an edge of the
 *  sole), set on the leg after it is posed */
export const footFrame = (l) => { const r = V(0, 1, 0).cross(l.fwd).normalize(); return new THREE.Matrix4().makeBasis(r, l.fwd.clone().cross(r), l.fwd).setPosition(l.ft).multiply(new THREE.Matrix4().makeRotationZ(l.roll || 0)); };
/** how each vertex of a foot (position attribute, rest pose) is shared: leg (follows the shin, blends in up the ankle),
 *  foot (turns at the ankle), toe (turns at the ball). ball: how far forward of the ankle the toes hinge.
 *  o: { up: [from, to] heights over the ankle where the shin takes over, front: [from, to] forward of the ankle where the
 *       instep stays with the foot, instep: [from, to] its height, toe: [behind, ahead of the ball] } */
export function footWeights(position, ankle, fwd, ball, o = {}) {
  const { up = [0.004, 0.08], front = [0.035, 0.085], instep = [0.05, 0.085], toe = [0.012, 0.014] } = o;
  const count = position.count, leg = new Float32Array(count), tip = new Float32Array(count), v = V();
  for (let n = 0; n < count; n++) { v.fromBufferAttribute(position, n).sub(ankle); const f = v.dot(fwd); leg[n] = smooth(up[0], up[1], v.y) * (1 - smooth(front[0], front[1], f) * (1 - smooth(instep[0], instep[1], v.y))); tip[n] = smooth(ball - toe[0], ball + toe[1], f); }
  return { leg, foot: Float32Array.from(leg, (u, n) => (1 - u) * (1 - tip[n])), toe: Float32Array.from(leg, (u, n) => (1 - u) * tip[n]) };
}
/** the matrix that carries the toes from the rest pose: the foot's move, with a turn at the ball.
 *  now, rest: footFrame() matrices; ball [forward of the ankle, above the sole]; drop: the ankle above the sole;
 *  degrees: + bends the toes up against the foot */
export function toeHinge(now, rest, [z, y], drop, degrees) {
  const up = y - drop, a = (degrees * Math.PI) / 180;
  return now.clone().multiply(new THREE.Matrix4().makeTranslation(0, up, z)).multiply(new THREE.Matrix4().makeRotationX(-a)).multiply(new THREE.Matrix4().makeTranslation(0, -up, -z)).multiply(rest.clone().invert());
}

// ---------------------------------------------------------------------------------------------------- foot pivots
export const FOOT_Y = 0.046;                 // the ankle's height over the floor when the foot is flat
export const HEEL = [-0.030, 0.001];         // the heel pivot: [forward of the ankle, above the floor]
/** the most each pivot may turn, in degrees, each one way only */
export const LIMIT = { heel: 45, ball: 45, tip: 45, edge: 45 };
/** where the ankle goes when a foot rocks: pitch < 0 the heel peels up over the ball (toes stay down), > 0 it lands on the
 *  heel with the toes up. h = the way the foot points. pivot overrides both */
export function rockFoot(spot, h, pitch, ball = [0.078, 0.013], pivot, { footY = FOOT_Y, heel = HEEL } = {}) {
  if (!pitch) return spot.clone();
  const a = Math.atan(pitch), [z, y] = pivot || (pitch < 0 ? ball : heel), dz = -z, dy = footY - y, c = Math.cos(a), s = Math.sin(a);
  return spot.clone().addScaledVector(h, z + dz * c - dy * s).setY(y + dz * s + dy * c);
}
/** ONE foot control, one pivot for each turn. i: 0 right foot, 1 left. o: { roll, tip, side } in degrees
 *  roll + rocks back on the heel (toes up), roll - rolls forward on the ball; tip stands it on the end of the toes;
 *  side + rolls onto the outer edge of the sole, - onto the inner edge.
 *  The character: { ball, tip, edge (half width of the sole at the ball), heel, footY }
 *  -> { pos (the ankle), pitch (for pose), roll (radians for leg.roll), pivot (the point that stays on the floor) } */
export function footRoll(spot, h, i, o, { ball, tip, edge, heel = HEEL, footY = FOOT_Y }) {
  const lim = (v, lo, hi) => Math.min(hi, Math.max(lo, v || 0)), own = { footY, heel };
  const deg = o.tip ? -lim(o.tip, 0, LIMIT.tip) : lim(o.roll, -LIMIT.ball, LIMIT.heel), pitch = Math.tan(deg * RAD);
  const [z, y] = o.tip ? tip : deg < 0 ? ball : heel;
  let pos = rockFoot(spot, h, pitch, ball, [z, y], own), pivot = spot.clone().addScaledVector(h, deg ? z : 0).setY(deg ? y : 0), roll = 0;
  const side = lim(o.side, -LIMIT.edge, LIMIT.edge);
  if (side) {   // turn the ankle about the line along the foot that runs under one edge of the sole
    const r = V(0, 1, 0).cross(h).normalize(), out = i ? 1 : -1, x = out * Math.sign(side) * edge;
    roll = -out * side * RAD;
    const c = Math.cos(roll), s = Math.sin(roll), ox = -x, oy = pos.y;
    pos = pos.clone().addScaledVector(r, x + ox * c - oy * s).setY(ox * s + oy * c);
    pivot = spot.clone().addScaledVector(h, ball[0]).addScaledVector(r, x).setY(0);
  }
  return { pos, pitch, roll, pivot };
}

// ---------------------------------------------------------------------------------------------------- the ankle rule
/** The ankle rule: 90 degrees standing, and the shin may close on the foot to 70 degrees, never more */
export const ANKLE_MIN = 70;
export const AIM = 82;      // the heel starts to give here, long before the limit, so the ankle stays open
/** the angle in degrees between the shin and the way the foot points, seen from the side. s "R" or "L" */
export function ankleAngle(J, s, h, pitch) {
  const v = J["knee" + s].getWorldPosition(V()).sub(J["foot" + s].getWorldPosition(V()));
  return ((Math.atan2(v.y, v.dot(h)) - Math.atan(pitch)) * 180) / Math.PI;
}
/** the lowest ankle that keeps a tipped toe off the floor. toe: [how far it reaches, the sole under it], with a margin */
export const toeClear = (pitch, [reach, under] = [0.15, 0.035]) => { const a = Math.atan(pitch); return a < 0 ? 0.012 - reach * Math.sin(a) + under * Math.cos(a) : 0; };
/** a foot turned toe down by `more` radians: on the floor the heel peels over the ball (45 degrees at most), in the air
 *  the toes drop. ft: { pos, spot, toe (heading), pitch, flex, planted }; rock(spot, toe, pitch) -> the ankle */
export function tipFoot(ft, more, rock, { footY = FOOT_Y, clear = toeClear } = {}) {
  if (more < 1e-4) return ft;
  const down = ft.spot && ft.spot.y < footY + 0.001, to = Math.atan(ft.pitch) - more;
  const a = down ? Math.max(to, -LIMIT.ball * RAD) : to, p = Math.tan(a);
  if (down) return { ...ft, pos: rock(ft.spot, ft.toe, p), pitch: p, flex: p < 0 ? (-a * 180) / Math.PI : 0, planted: false };
  const pos = ft.pos.clone(); pos.y = Math.max(pos.y, Math.min(clear(p), pos.y + 0.05));
  return { ...ft, pos, pitch: p, flex: 0, planted: false };
}
/** the widest value near each frame, then averaged over its neighbours: a change that arrives and leaves without a jerk */
export function spread(list) {
  const around = (l, f) => l.slice(Math.max(0, f - 3), f + 4);
  const top = list.map((_, f) => Math.max(...around(list, f)));
  return top.map((_, f) => { const w = around(top, f); return w.reduce((a, b) => a + b, 0) / w.length; });
}
/** the ankle rule over a whole clip: first the heel gives (or the toes drop); only if that is not enough do the hips go
 *  back as in a squat. Fills extra[f] = [right, left] radians of tip and back[f] = metres, then smooths both in place;
 *  the caller's feet and hips must read these two arrays.
 *  at(f) -> solve(): poses the skeleton at frame f and returns its two feet; given(f): the feet before any tip;
 *  heading(toe): the way a foot points */
export function keepAnkles({ END, J, at, given, heading, extra, back, footY = FOOT_Y, aim = AIM }) {
  const most = LIMIT.ball * RAD;
  for (let f = 0; f <= END; f++) {
    const solve = at(f); extra[f] = [0, 0]; back[f] = 0;
    for (let n = 0; n < 24; n++) {
      const feet = solve();
      const short = ["R", "L"].map((s, i) => aim - ankleAngle(J, s, heading(feet[i].toe), feet[i].pitch));
      if (Math.max(...short) < 0.4) break;
      short.forEach((d, i) => { if (d > 0) { const down = feet[i].spot && feet[i].spot.y < footY + 0.001, cap = down ? 0.75 : 0.95, full = down && Math.atan(given(f)[i].pitch) - extra[f][i] <= -most; if (!full && extra[f][i] < cap) extra[f][i] = Math.min(cap, extra[f][i] + (d * Math.PI) / 180 * 0.8); else if (down) back[f] = Math.min(0.1, back[f] + 0.006); } });
    }
  }
  const smoothed = [0, 1].map((i) => spread(extra.map((e) => e[i]))), gone = spread(back);
  extra.forEach((_, f) => { extra[f] = [smoothed[0][f], smoothed[1][f]]; back[f] = gone[f]; });
}

// ---------------------------------------------------------------------------------------------------- the wrist
// Hand space: 0 0 0 is the wrist, +Y runs to the fingers, +X to the thumb, +Z is the side of the palm.
export const WRIST_LIMIT = { bend: 75, side: 32 };   // degrees; roll has no limit
/** the hand at rest on a hanging forearm, in the elbow's space: fingers down, palm to the body, thumb forward */
function neutral(side) {
  const d = V(0, -1, 0), p = V(side === "L" ? -1 : 1, 0, 0), a = side === "R" ? d.clone().cross(p) : p.clone().cross(d);
  return { d, p, a, B: new THREE.Matrix4().makeBasis(a, d, p) };
}
/** the forearm's turn: the elbow's, laid onto the end of the curved sleeve so the hand leaves the cuff straight */
function foreTurn(elbowQ, along) { return new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0).applyQuaternion(elbowQ), along).multiply(elbowQ); }
/** angles in degrees: roll + turns the palm up (supination), bend + folds toward the palm, side + toward the thumb */
function wristTurn(side, roll, bend, tip) {
  const n = neutral(side), q = (axis, a) => new THREE.Quaternion().setFromAxisAngle(axis.normalize(), a * RAD);
  const roller = q(n.p.clone().cross(n.a), roll);
  return { roller, turn: roller.clone().multiply(q(n.d.clone().cross(n.p), bend)).multiply(q(n.d.clone().cross(n.a), tip)) };
}
/** sets J.hand's rotation and returns the hand's frame. arm: { ha: the wrist point, along: the forearm's end direction }.
 *  angles: { roll, bend, side } */
export function wristFrame(side, J, arm, angles) {
  const { roller, turn } = wristTurn(side, angles.roll || 0, angles.bend || 0, angles.side || 0), n = neutral(side);
  J["hand" + side].quaternion.copy(turn); J["hand" + side].updateMatrixWorld(true);
  const fore = foreTurn(J["elbow" + side].getWorldQuaternion(new THREE.Quaternion()), arm.along);
  const qF = fore.clone().multiply(roller), qH = fore.clone().multiply(turn), ha = arm.ha.clone();
  const H = new THREE.Matrix4().makeRotationFromQuaternion(qH).multiply(n.B).setPosition(ha);     // columns: thumb, fingers, palm
  return { qF, qH, ha, B: n.B, H };
}
/** the wrist angles that point the fingers along `dir` with the palm to `palm` (both in the world), held to the limits */
export function wristFor(side, J, arm, dir, palm, near = 0, limit = WRIST_LIMIT) {
  const inv = foreTurn(J["elbow" + side].getWorldQuaternion(new THREE.Quaternion()), arm.along).invert(), n = neutral(side);
  const d = dir.clone().normalize().applyQuaternion(inv), p = palm.clone().applyQuaternion(inv); p.addScaledVector(d, -p.dot(d)).normalize();
  const bend = Math.asin(clamp(-p.dot(n.d), -1, 1));
  let roll = Math.atan2(p.dot(n.a), p.dot(n.p)) / RAD; roll += 360 * Math.round((near - roll) / 360);       // the short way round
  const across = n.a.clone().applyQuaternion(wristTurn(side, roll, 0, 0).roller), ahead = n.d.clone().applyQuaternion(wristTurn(side, roll, bend / RAD, 0).turn), tip = Math.atan2(d.dot(across), d.dot(ahead));
  return { roll, bend: clamp(bend / RAD, -limit.bend, limit.bend), side: clamp(tip / RAD, -limit.side, limit.side) };
}
