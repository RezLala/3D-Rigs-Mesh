// THE FULL BODY LAYER for every rig (2 December 2026), beside arm.rules.js. It gives a Character Motion Kit skeleton
// four spine joints, three neck joints and the head, a collar bone each side, a hip turn, an ankle and foot turn, limits on
// every joint, and the turn of a limb shared along its sleeve in four slices. Nothing here runs until a rig calls it:
// the kit's own channels and every page that uses them behave as before. A rig imports it; it does not copy it.
//   const full = fullBody(rig, BIND.bend)   once, after makeRig()      full.reset()   at the start of the rig's apply()
//   full.pose(P, opts) -> { j, used, clipped }   P: flat pose in degrees, side channels end in L or R (see BODY_LIMITS)
import * as THREE from "three";
import { footFrame } from "./joints3d.js";
import { checkWalk } from "./limbs.rules.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const D = Math.PI / 180, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const turnY = (deg) => Q().setFromAxisAngle(V(0, 1, 0), deg * D), turnX = (rad) => Q().setFromAxisAngle(V(1, 0, 0), rad), turnZ = (rad) => Q().setFromAxisAngle(V(0, 0, 1), rad);

/** degrees [min, max] */
export const BODY_LIMITS = {
  shFlex: [-45, 170], shAbd: [-10, 170], shRot: [-60, 80], elbow: [0, 145], twist: [-85, 85], wFlex: [-55, 65], wSide: [-25, 15], curl: [0, 90], clav: [-5, 30],
  hipFlex: [-20, 120], hipAbd: [-10, 45], hipRot: [-40, 40], knee: [0, 135], ankle: [-50, 20], footRot: [-25, 25], toe: [-10, 60],
  spineBend: [-25, 80], spineSide: [-35, 35], spineTurn: [-45, 45], neckBend: [-60, 50], neckSide: [-40, 40], neckTurn: [-80, 80],
  pelvisTip: [-20, 30], pelvisTurn: [-25, 25],
  // the collar bone forward (+) and back; follow 1 = the limb turns with the torso, 0 = it keeps its direction while the torso turns under it
  clavFwd: [-25, 25], armFollow: [0, 1], legFollow: [0, 1],
};
const SIDED = ["shFlex", "shAbd", "shRot", "elbow", "twist", "wFlex", "wSide", "curl", "clav", "clavFwd", "hipFlex", "hipAbd", "hipRot", "knee", "ankle", "footRot", "toe"];
const SINGLE = ["spineBend", "spineSide", "spineTurn", "neckBend", "neckSide", "neckTurn", "pelvisTip", "pelvisTurn"];
/** how a bend, turn and side lean are shared over the joints, low to high */
export const SHARES = {
  back: { bend: [0.34, 0.3, 0.2, 0.16], turn: [0.1, 0.15, 0.35, 0.4], side: [0.3, 0.3, 0.22, 0.18] },
  neck: { bend: [0.2, 0.25, 0.25, 0.3], turn: [0.15, 0.15, 0.25, 0.45], side: [0.25, 0.3, 0.25, 0.2] },
};
/** four slices a segment, listed from the body end to the far end: each takes this share of the turn */
export const SLICES = { upper: [0.1, 0.33, 0.66, 1], forearm: [0.1, 0.33, 0.66, 1], thigh: [0.1, 0.33, 0.66, 1], shin: [0, 0.33, 0.66, 1] };
/** the share at u (0..1 along a segment), eased between the slice centres so the skin has no steps */
export function sliceShare(list, u) {
  const x = cl(u * list.length - 0.5, 0, list.length - 1), i = Math.min(list.length - 2, Math.floor(x));
  return list[i] + (list[i + 1] - list[i]) * (x - i);
}
const SPINE_AT = [0, 0.22, 0.46, 0.73];          // where the four spine joints sit up the kit's one spine length
const ARM_OUT = 8, COLLAR_PIVOT = 0.15;          // arms rest this far out; the collar bone turns about a point near the breastbone

/** every value held to its limit. -> { v: values used, clipped: how much was cut } */
export function clampBody(P = {}) {
  const v = {}, clipped = {};
  const one = (key, name, raw) => { const [a, b] = BODY_LIMITS[name]; v[key] = cl(raw || 0, a, b); if (Math.abs((raw || 0) - v[key]) > 1e-6) clipped[key] = (raw || 0) - v[key]; };
  for (const name of SINGLE) one(name, name, P[name]);
  for (const s of ["L", "R"]) {
    for (const name of SIDED) if (name !== "clav") one(name + s, name, P[name + s]);
    // a follow left out means 1, the limb turning with the torso
    for (const name of ["armFollow", "legFollow"]) one(name + s, name, P[name + s] ?? 1);
    // the collar bone and blade rise on their own once the arm passes 60 degrees
    const raise = Math.max(Math.abs(v["shAbd" + s]), Math.max(0, v["shFlex" + s]));
    one("clav" + s, "clav", cl((P["clav" + s] || 0) + Math.max(0, raise - 60) * 0.27, ...BODY_LIMITS.clav));
  }
  return { v, clipped };
}

const slerpAt = (list, u) => {
  if (u <= list[0][0]) return list[0][1].clone();
  for (let i = 1; i < list.length; i++) if (u <= list[i][0]) { const [a, p] = list[i - 1], [b, q] = list[i]; return p.clone().slerp(q, (u - a) / (b - a)); }
  return list[list.length - 1][1].clone();
};
/** the foot's way and side tilt, read off the foot joint. t: toe out angle of the rest mesh, degrees */
function footWay(J, s, t) {
  const q = J["foot" + s].getWorldQuaternion(Q()), fwd = V(Math.sin(t * D), 0, Math.cos(t * D)).applyQuaternion(q), up = V(0, 1, 0).applyQuaternion(q);
  const r = V(0, 1, 0).cross(fwd); if (r.lengthSq() < 1e-8) r.set(1, 0, 0); r.normalize();
  return { fwd, roll: Math.atan2(-up.dot(r), up.dot(fwd.clone().cross(r))) };
}

export function fullBody(rig, restBend = {}) {
  const J = rig.J, dim = rig.dim, h = dim.spine;
  const add = (name, parent, y) => { const o = new THREE.Group(); o.name = name; o.position.y = y; parent.add(o); J[name] = o; return o; };
  // the new joints sit between the kit's own; with no turn on them every joint is exactly where it was
  const spine2 = add("spine2", J.spine, SPINE_AT[1] * h), spine3 = add("spine3", spine2, (SPINE_AT[2] - SPINE_AT[1]) * h), spine4 = add("spine4", spine3, (SPINE_AT[3] - SPINE_AT[2]) * h);
  spine4.add(J.chest); J.chest.position.y = (1 - SPINE_AT[3]) * h;
  const neck2 = add("neck2", J.neck, 0), neck3 = add("neck3", neck2, 0); neck3.add(J.head);
  const backJ = [J.spine, spine2, spine3, spine4], neckJ = [J.neck, neck2, neck3, J.head];
  const socket = Object.fromEntries(["L", "R"].map((s) => { const o = add("socket" + s, J.hips, 0); o.add(J["leg" + s]); return [s, o]; }));
  const unfollow = (parentQ, f) => parentQ.clone().invert().multiply(Q().slerp(parentQ, f));   // what turns a parent's turn back towards none
  // the bone frames of the pose the mesh was built in
  for (const [c, v] of Object.entries(restBend)) rig.setChannel(c, v);
  rig.place([0, 0, 0], 0); rig.object.updateMatrixWorld(true);
  const rest = Object.fromEntries(["armR", "armL", "elbowR", "elbowL", "legR", "legL", "kneeR", "kneeL"].map((k) => [k, J[k].getWorldQuaternion(Q()).invert()]));
  for (const c of Object.keys(restBend)) rig.setChannel(c, 0);

  function reset() {
    for (const o of [spine2, spine3, spine4, J.neck, neck2, neck3, J.hips]) o.rotation.set(0, 0, 0);
    for (const [s, sx] of [["L", 1], ["R", -1]]) {
      socket[s].quaternion.identity(); socket[s].position.set(0, 0, 0);
      const sh = J["shoulder" + s]; sh.rotation.set(0, 0, 0); sh.position.set(sx * dim.shoulderW, -0.02, 0);
      J["leg" + s].rotation.y = 0; J["foot" + s].rotation.set(0, 0, 0);
    }
  }

  /** turn every joint to the pose */
  function set(v) {
    backJ.forEach((o, i) => o.rotation.set(v.spineBend * SHARES.back.bend[i] * D, v.spineTurn * SHARES.back.turn[i] * D, -v.spineSide * SHARES.back.side[i] * D));
    neckJ.forEach((o, i) => o.rotation.set(v.neckBend * SHARES.neck.bend[i] * D, v.neckTurn * SHARES.neck.turn[i] * D, -v.neckSide * SHARES.neck.side[i] * D));
    J.hips.rotation.set(v.pelvisTip * D, v.pelvisTurn * D, 0);
    for (const [s, sx] of [["L", 1], ["R", -1]]) {
      const clav = v["clav" + s], sh = J["shoulder" + s], pivot = V(sx * dim.shoulderW * COLLAR_PIVOT, -0.02, 0);
      const fwd = v["clavFwd" + s];
      sh.position.set(sx * dim.shoulderW, -0.02, 0).sub(pivot).applyAxisAngle(V(0, 0, 1), sx * clav * D).applyAxisAngle(V(0, 1, 0), -sx * fwd * D).add(pivot);
      sh.rotation.set(0, -sx * fwd * D, sx * clav * D);
      J["arm" + s].rotation.set(-v["shFlex" + s] * D, sx * v["shRot" + s] * D, sx * (v["shAbd" + s] + ARM_OUT - clav) * D);
      J["elbow" + s].rotation.set(-v["elbow" + s] * D, 0, 0);
      J["leg" + s].rotation.set(-v["hipFlex" + s] * D, sx * v["hipRot" + s] * D, sx * v["hipAbd" + s] * D);
      J["knee" + s].rotation.set(v["knee" + s] * D, 0, 0);
      J["foot" + s].rotation.set(-v["ankle" + s] * D, sx * v["footRot" + s] * D, 0);
    }
    // follow below 1: undo that much of the torso's (arms) or the pelvis's (legs) turn, about the limb's own root joint
    const torsoQ = [J.hips, ...backJ, J.chest].reduce((q, o) => q.multiply(o.quaternion), Q());
    for (const s of ["L", "R"]) {
      const sh = J["shoulder" + s], arm = v["armFollow" + s], leg = v["legFollow" + s];
      if (arm < 1) sh.quaternion.premultiply(unfollow(torsoQ, arm));
      if (leg < 1) { const o = socket[s], at = J["leg" + s].position; o.quaternion.copy(unfollow(J.hips.quaternion, leg)); o.position.copy(at).sub(at.clone().applyQuaternion(o.quaternion)); }
    }
  }

  /** a limb bone's frame without its own turn (the swing), as a world quaternion. Order of arm and leg is ZXY */
  const swing = (node) => node.parent.getWorldQuaternion(Q()).multiply(turnZ(node.rotation.z)).multiply(turnX(node.rotation.x));

  /** how the skin turns along each bendable curve of the body: u (0..1) -> the turn from the rest pose */
  function turns(v) {
    const wq = (n) => J[n].getWorldQuaternion(Q()), y0 = -0.075, y1 = h + dim.neck - 0.015, uOf = (y) => (y - y0) / (y1 - y0);
    const levels = [...SPINE_AT, 1];
    const torsoList = [[uOf(-0.05), wq("hips")], ...backJ.map((o, i) => [uOf(((levels[i] + levels[i + 1]) / 2) * h), o.getWorldQuaternion(Q())])];
    const neckList = [[0.1, wq("chest")], ...neckJ.map((o, i) => [[0.3, 0.5, 0.7, 0.95][i], o.getWorldQuaternion(Q())])];
    const limb = (top, low, rootDeg, farDeg, upper, fore, sx) => {
      const base = swing(J[top]).multiply(turnY(J[top].rotation.y / D - sx * rootDeg)), lowQ = wq(low);
      const a = (u) => base.clone().multiply(turnY(sx * rootDeg * sliceShare(upper, u))).multiply(rest[top]);
      const b = (u) => lowQ.clone().multiply(turnY(sx * farDeg * sliceShare(fore, u))).multiply(rest[low]);
      return (u) => {
        const BAND = 0.06, up = a(cl(u / 0.5));
        // past the joint the lower bone carries the whole turn of the upper one with it
        if (u < 0.5 - BAND) return up;
        const down = b(cl((u - 0.5) / 0.5));
        return u > 0.5 + BAND ? down : up.slerp(down, (u - 0.5 + BAND) / (2 * BAND));
      };
    };
    const out = { torso: (u) => slerpAt(torsoList, u), neck: (u) => slerpAt(neckList, u) };
    ["R", "L"].forEach((s, i) => {
      const sx = s === "L" ? 1 : -1;
      out["arm" + i] = limb("arm" + s, "elbow" + s, v["shRot" + s], v["twist" + s], SLICES.upper, SLICES.forearm, sx);
      out["leg" + i] = limb("leg" + s, "knee" + s, v["hipRot" + s], v["footRot" + s], SLICES.thigh, SLICES.shin, sx);
    });
    return out;
  }

  /** where one sole is now. pts: its own mesh vertices in the foot's frame; ball: the toe hinge [forward, above the sole] */
  function sole(s, i, v, toeOut, pts, ball, drop) {
    const M = footFrame({ ...footWay(J, s, toeOut[i]), ft: J["foot" + s].getWorldPosition(V()) });
    const a = v["toe" + s] * D, bz = ball[0], by = ball[1] - drop, cos = Math.cos(a), sin = Math.sin(a);
    return pts.map((p) => {
      const dz = p.z - bz, dy = p.y - by;
      return (dz > 0 ? V(p.x, by + dz * sin + dy * cos, bz + dz * cos - dy * sin) : p.clone()).applyMatrix4(M);
    });
  }

  /** an arm tilted `deg` further out from the body, whatever it is doing, so the hand can clear a big head or belly */
  function tilt(s, deg) {
    if (!deg) return;
    const node = J["arm" + s], dir = J["elbow" + s].getWorldPosition(V()).sub(node.getWorldPosition(V())).normalize();
    const out = V(s === "L" ? 1 : -1, 0, 0).applyQuaternion(J.chest.getWorldQuaternion(Q())), axis = dir.cross(out);
    if (axis.lengthSq() < 1e-6) return;
    const pq = node.parent.getWorldQuaternion(Q()), wq = node.getWorldQuaternion(Q());
    node.quaternion.copy(pq.invert().multiply(Q().setFromAxisAngle(axis.normalize(), deg * D).multiply(wq))); node.updateMatrixWorld(true);
  }

  /** o: { joints: (S) -> joints, soles: [right, left] sole vertices, ball, drop, toeOut: [right, left], spread: [right, left] arm tilt out, yaw, at, walk, lift (extra height) } */
  function pose(P, o) {
    const { v, clipped } = clampBody(P), toeOut = o.toeOut || [8, -8], drop = o.drop ?? 0.045;
    reset(); J.head.position.set(0, 0, 0); J.neck.position.set(0, dim.neck, 0); J.root.rotation.set(0, 0, 0); J.root.position.set(0, 0, 0); J.spine.scale.set(1, 1, 1);
    set(v); rig.place([0, 0, 0], 0); rig.object.updateMatrixWorld(true);
    ["R", "L"].forEach((s, i) => tilt(s, o.spread?.[i] || 0));
    // stand on the floor; keep the feet where they are unless walking
    const points = ["R", "L"].flatMap((s, i) => sole(s, i, v, toeOut, o.soles[i], o.ball, drop));
    const low = Math.min(...points.map((p) => p.y)), z = points.reduce((a, p) => a + p.z, 0) / points.length;
    J.root.position.set(0, -low + (o.lift || 0), (o.walk ?? P.walk) ? 0 : 0.04 - z);
    rig.place(o.at || [0, 0, 0], o.yaw || 0); rig.object.updateMatrixWorld(true);

    const S = { yaw: o.yaw || 0, at: o.at, bow: [[0, 0, 0], [0, 0, 0]], wrist: [0, 0], toe: toeOut, sharp: true };
    const j = o.joints(S), hipsQ = J.hips.getWorldQuaternion(Q()), up = V(0, 1, 0).applyQuaternion(hipsQ);
    j.spine = [j.hips.clone().addScaledVector(up, -0.075), j.hips.clone().addScaledVector(up, 0.11), j.spine[2], j.spine[3]];
    j.rootQ = hipsQ;
    j.legs = j.legs.map((l, i) => ({ ...l, ...footWay(J, l.s, toeOut[i]) }));
    j.turns = turns(v);
    // how far each elbow and knee is bent: the skin's corner fix (joint.fix.js) reads it. Only poses made here carry it
    j.bends = { arm0: v.elbowR, arm1: v.elbowL, leg0: v.kneeR, leg1: v.kneeL };
    j.shrug = ["R", "L"].map((s) => J["shoulder" + s].position.y + 0.02);
    // cloth that hangs on the thighs follows the thigh's swing, with only the first slice of its turn
    if (j.bones) for (const [s, sx] of [["R", -1], ["L", 1]]) j.bones["leg" + s] = new THREE.Matrix4().compose(J["leg" + s].getWorldPosition(V()), swing(J["leg" + s]).multiply(turnY(sx * v["hipRot" + s] * SLICES.thigh[0])), V(1, 1, 1));
    return { j, used: v, clipped, toes: [v.toeR, v.toeL] };
  }

  return { reset, set, pose };
}

/** finger curl in degrees (0 open, 90 a full fist) -> the hand shape alkemade.hands.js takes */
export function handShape(curlDeg) {
  const c = cl(curlDeg / 90, 0, 1);
  return { curl: [c * 0.95, c * 0.98, c, Math.min(1, c * 1.05)], thumb: 0.2 + 0.8 * c, spread: 0.3 * (1 - c), cup: c };
}

/** the arm corrections of body() over a whole move, made steady so no arm pops from one frame to the next.
 *  body: a rig's body(); at: (seconds) -> pose; seconds: the length. -> (seconds) -> { spread, unbent } for body's o.fix.
 *  Each frame takes the most any frame within `reach` seconds needs, then the average over the same span, so it is never less
 *  than that frame needs itself. */
export function steadyClear(body, at, seconds, { fps = 10, reach = 0.5 } = {}) {
  const n = Math.round(seconds * fps), w = Math.round(reach * fps);
  const walking = [];
  const raw = Array.from({ length: n + 1 }, (_, f) => { const P = at(f / fps), r = body(P); if (P.walk) walking.push({ j: r.j }); return [...r.cleared, ...r.unbent]; });
  // the hard limb rule: a walk moves both arms and both legs
  if (walking.length === n + 1) { const { still } = checkWalk(walking); if (still.length) throw new Error(`LIMB RULE | walk | does not move: ${still.join(", ")}`); }
  const around = (list, f) => list.slice(Math.max(0, f - w), f + w + 1);
  const top = raw.map((_, f) => around(raw, f).reduce((a, b) => a.map((v, i) => Math.max(v, b[i]))));
  const even = top.map((_, f) => { const l = around(top, f); return l[0].map((_, i) => l.reduce((a, b) => a + b[i], 0) / l.length); });
  return (t) => { const x = cl(t * fps, 0, n), i = Math.min(n - 1, Math.floor(x)), k = x - i, v = even[i].map((a, c) => a + (even[i + 1][c] - a) * k); return { spread: [v[0], v[1]], unbent: [v[2], v[3]] }; };
}

// ------------------------------------------------------------------------------------------------ nothing passes through
/** how deep, in metres, the deepest of these points sits inside the head, body or thighs. 0 = clear.
 *  sizes: { head: [rx, ry, rz], torso: { wide: [5], deep: [5] }, leg: [radii hip to ankle],
 *           brim: { y, r, half } for a hat that sticks out, a flat disc in the head's frame (optional) } */
export function depthInBody(j, sizes, points) {
  const n = 24, torso = new THREE.CubicBezierCurve3(...j.spine), P = torso.getPoints(n);
  const at = (list, u) => { const x = u * (list.length - 1), i = Math.min(list.length - 2, Math.floor(x)), k = x - i; return list[i] + (list[i + 1] - list[i]) * k; };
  const across = P.map((_, i) => V(1, 0, 0).applyQuaternion(j.turns ? j.turns.torso(i / n) : j.chestQ));
  const legs = j.legs.map((l) => new THREE.CubicBezierCurve3(...l.pts).getPoints(n));
  const inv = j.hq.clone().invert(), d = V(), q = V(), hem = P[0], hemUp = P[1].clone().sub(P[0]).normalize();
  const seg = (list, i, x) => { const a = list[i], b = list[i + 1]; d.subVectors(b, a); q.subVectors(x, a); const t = cl(q.dot(d) / (d.lengthSq() || 1e-9)); q.addScaledVector(d, -t); return t; };
  let deepest = 0;
  for (const x of points) {
    const p = x.clone().sub(j.centre).applyQuaternion(inv), k = Math.hypot(p.x / sizes.head[0], p.y / sizes.head[1], p.z / sizes.head[2]);
    if (k < 1) deepest = Math.max(deepest, (1 - k) * Math.min(...sizes.head));
    const b = sizes.brim;
    if (b) deepest = Math.max(deepest, Math.min(b.half - Math.abs(p.y - b.y), b.r - Math.hypot(p.x, p.z)));
    if (d.subVectors(x, hem).dot(hemUp) > -0.01) for (let i = 0; i < n; i++) {
      const t = seg(P, i, x), u = (i + t) / n, w = at(sizes.torso.wide, u), h = at(sizes.torso.deep, u), l = q.dot(across[i]), r = Math.sqrt(Math.max(0, q.lengthSq() - l * l)), e = (Math.hypot(l / w, r / h) - 1) * Math.min(w, h);
      if (-e > deepest) deepest = -e;
    }
    for (const leg of legs) for (let i = 0; i < n; i++) { const t = seg(leg, i, x), e = q.length() - at(sizes.leg, (i + t) / n); if (-e > deepest) deepest = -e; }
  }
  return deepest;
}

/** the nearest distance between two hands' points, metres. Surfaces that cross each other come very close somewhere */
export function handGap(a, b) {
  let best = Infinity;
  for (const p of a) for (const q of b) { const d = p.distanceToSquared(q); if (d < best) best = d; }
  return Math.sqrt(best);
}

/** points round the forearm, so the arm itself is checked and not only the hand. arm: j.arms[i]; radius: the sleeve's.
 *  From a third of the way below the elbow to the wrist: nearer the elbow the arm rests against the side by nature */
export function forearmPoints(arm, radius) {
  const curve = new THREE.CubicBezierCurve3(...arm.pts), out = [];
  for (let k = 0; k <= 8; k++) {
    const u = 0.68 + 0.04 * k, at = curve.getPoint(u), t = curve.getTangent(u), a = V(0, 1, 0).cross(t);
    if (a.lengthSq() < 1e-6) a.set(1, 0, 0);
    a.normalize(); const b = t.clone().cross(a);
    for (let n = 0; n < 10; n++) out.push(at.clone().addScaledVector(a, radius * Math.cos(n * 0.628319)).addScaledVector(b, radius * Math.sin(n * 0.628319)));
  }
  return out;
}
