// Alkemade's weighted skin (28 November 2026), after teller.rig.js: the mesh (alkemade3d.js) is built ONCE in a rest pose,
// every vertex is tied to the curves and joints it came from, and each frame only moves the vertices. The wave in his hair
// takes a lag angle for follow through. Skeleton: Character Motion Kit rig_core.js, not changed.
import * as THREE from "three";
import { makeRig } from "../../../../Character%20Motion%20Kit/rig_core.js";
import { flat, marker, picture } from "./teller3d.js";
import { makeHand, wristFrame, wristFor } from "./alkemade.hands.js";
import { ARM_LIMITS, swivelArm, checkArms as checkArmsOf, clampWrist, gripPose } from "../../../Code/arm.rules.js";   // the arm rules every rig shares (elbow outward, 180 degree wrist, grip)
import { DIM, BIND, figure, jointsA, faceTexture, BALL, FOOT_DROP } from "./alkemade3d.js";
import { COL } from "./alkemade2d.js";
import { footFrame, footWeights, toeHinge } from "../../../Code/joints3d.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const N = 48;   // samples along each bendable curve
export const HAND = 1.1;   // his hands against hers
export { ARM_LIMITS };

const bez = (p) => (p.length === 4 ? new THREE.CubicBezierCurve3(...p) : new THREE.QuadraticBezierCurve3(...p));
function curves(j, delta) {
  const mix = (a, b, f) => (t) => a.clone().slerp(b, f(t));
  return {
    torso: { pts: j.spine, turn: mix(delta.root, delta.chest, (t) => smooth(0.15, 0.85, t)) },
    neck: { pts: j.neckPts, turn: mix(delta.chest, delta.head, (t) => smooth(0, 1, t)) },
    arm0: { pts: j.arms[0].pts, turn: () => delta.chest }, arm1: { pts: j.arms[1].pts, turn: () => delta.chest },
    leg0: { pts: j.legs[0].pts, turn: () => delta.root }, leg1: { pts: j.legs[1].pts, turn: () => delta.root },
  };
}
const sample = (c) => { const b = bez(c.pts); return { p: b.getPoints(N), t: Array.from({ length: N + 1 }, (_, i) => b.getTangent(i / N)) }; };
function nearest(s, v) {
  let best = 1e9, at = 0; const d = V(), w = V();
  for (let i = 0; i < N; i++) { d.subVectors(s.p[i + 1], s.p[i]); w.subVectors(v, s.p[i]); const t = cl(w.dot(d) / (d.lengthSq() || 1e-9)), q = w.addScaledVector(d, -t).lengthSq(); if (q < best) { best = q; at = i + t; } }
  return at;
}
const headM = (j) => new THREE.Matrix4().compose(j.centre, j.hq, V(1, 1, 1));

/** o: { socks, helmet } */
export function makeAlkemade(o = {}) {
  const { parts, B } = figure(o), rest = B.j, rig = makeRig(DIM);
  const restQ = { root: rest.rootQ, chest: rest.chestQ, head: rest.hq };
  const deltas = (j) => ({ root: j.rootQ.clone().multiply(restQ.root.clone().invert()), chest: j.chestQ.clone().multiply(restQ.chest.clone().invert()), head: j.hq.clone().multiply(restQ.head.clone().invert()) });
  const rc = curves(rest, deltas(rest)), restS = Object.fromEntries(Object.entries(rc).map(([k, c]) => [k, sample(c)]));
  const rigidRest = { head: headM(rest), shoe0: footFrame(rest.legs[0]), shoe1: footFrame(rest.legs[1]) };

  // ---------- bind ----------
  const scene = new THREE.Scene(), group = new THREE.Group(); scene.add(group);
  const toHead = rigidRest.head.clone().invert();
  const items = parts.map((p) => {
    const pos = p.geo.attributes.position, nor = p.geo.attributes.normal, count = pos.count, v = V();
    const base = Float32Array.from(pos.array), baseN = Float32Array.from(nor.array), inf = [];
    const curve = (name, w, fixed) => ({ kind: "curve", name, w, k: Float32Array.from({ length: count }, (_, i) => (fixed ?? nearest(restS[name], v.fromBufferAttribute(pos, i)))) });
    const solid = (name, w) => ({ kind: "solid", name, w });
    const all = (x = 1) => new Float32Array(count).fill(x);
    const near = (fs, soft) => { const W = fs.map(() => new Float32Array(count)); for (let i = 0; i < count; i++) { v.fromBufferAttribute(pos, i); const d = fs.map((f) => f(v)), m = Math.min(...d), e = d.map((x) => Math.exp(-(x - m) / soft)), sum = e.reduce((a, b) => a + b, 0); e.forEach((x, k) => (W[k][i] = x / sum < 0.003 ? 0 : x / sum)); } return W; };
    const b = p.bind;
    if (b === "coat") { const W = near([B.torso, B.arms[0].sleeve, B.arms[1].sleeve], 0.012); inf.push(curve("torso", W[0]), curve("arm0", W[1]), curve("arm1", W[2])); }
    else if (b === "skin") { const W = near([B.head, B.neck], 0.006); inf.push(solid("head", W[0]), curve("neck", W[1])); }
    else if (b === "hair") { const w = Float32Array.from({ length: count }, (_, i) => { v.fromBufferAttribute(pos, i).applyMatrix4(toHead); return smooth(0.15, 0.27, v.y) * smooth(-0.02, 0.09, v.z); }); inf.push(solid("head", Float32Array.from(w, (x) => 1 - x)), solid("quiff", w)); }
    else if (b === "head") inf.push(solid("head", all()));
    else if (b.startsWith("shoe")) {
      // one skin from shin to toe: the ankle blends from the leg to the foot, the toes hinge at the ball
      const i = Number(b.slice(4)), l = rest.legs[i], z = (o.socks ? BALL.sock : BALL.boot)[0];
      if (/^(foot|toe|boot|sole|ankle|stud)\d/.test(p.name)) {
        const w = footWeights(pos, l.ft, l.fwd, z);
        inf.push(curve("leg" + i, w.leg), solid(b, w.foot), solid("tip" + i, w.toe));
      } else inf.push(solid(b, all()));
    }
    else if (restS[b]) inf.push(curve(b, all(), p.at ? nearest(restS[b], p.at) : undefined));
    else throw new Error("no binding for part " + p.name);
    // a shrug carries the cloth: how much each jacket, collar and strap point rides up with its shoulder (R, L)
    let lift = null;
    if (b === "coat" || b === "torso") {
      const onTorso = inf.find((f) => f.name === "torso")?.w, back = rest.chestQ.clone().invert();
      lift = [-1, 1].map((sx) => Float32Array.from({ length: count }, (_, i) => { v.fromBufferAttribute(pos, i).sub(rest.base).applyQuaternion(back); return (onTorso ? onTorso[i] : 1) * smooth(-0.2, -0.04, v.y) * smooth(-0.005, 0.105, sx * v.x); }));
    }
    const mesh = new THREE.Mesh(p.geo); mesh.frustumCulled = false;
    mesh.userData = { flat: flat(p.colour, p.face, p.light), mark: marker(p.id), name: p.name };
    group.add(mesh);
    return { p, mesh, base, baseN, inf, count, lift };
  });
  if (parts.length > 79) throw new Error("part numbers run into the hands: " + parts.length);
  const skinItem = items.find((it) => it.p.bind === "skin");
  const hands = [0, 1].map((i) => { const h = makeHand("RL"[i]); h.meshes = h.geos.map((g, k) => { const m = new THREE.Mesh(g); m.frustumCulled = false; m.userData = { flat: flat(COL.skin), mark: marker(80 + i * 6 + k), name: "hand" + i }; group.add(m); return m; }); return h; });
  const thin = new Set(), soft = new Set(), join = (a, b) => { soft.add(a * 256 + b); soft.add(b * 256 + a); };
  hands.forEach((_, i) => { const palm = 80 + i * 6; for (let k = 0; k < 6; k++) thin.add(palm + k); for (let k = 1; k < 6; k++) join(palm, palm + k); });
  const idOf = (name) => parts.find((p) => p.name === name)?.id;
  for (const i of [0, 1]) for (const [a, b] of [["pelvis", "trouser" + i], ["foot" + i, "toe" + i], ["boot" + i, "sole" + i]]) if (idOf(a) && idOf(b)) join(idOf(a), idOf(b));
  for (const i of [0, 1]) for (const s of parts.filter((p) => p.name === "stripe" + i)) if (idOf("foot" + i)) join(idOf("foot" + i), s.id);
  const faces = new Map();
  const faceFor = (f) => { const key = [f.eyes, f.mouth, f.look, f.lookY, f.brow, f.tilt].join("|"); if (!faces.has(key)) faces.set(key, faceTexture(f)); return faces.get(key); };

  // ---------- posing the kit's skeleton ----------
  const J = rig.J, CH = ["root.x", "root.y", "root.z", "root.ry", "root.rz", "spine.x", "spine.y", "spine.z", "head.x", "head.y", "head.z", "shoulders", "armL.x", "armL.z", "elbowL", "armR.x", "armR.z", "elbowR", "legL.x", "legL.z", "kneeL", "legR.x", "legR.z", "kneeR"];
  // new against the kit, set straight on its joints: tw = the upper arm turning on itself (+ swings the forearm outward),
  // sink = the head dropping into the collar (metres)
  const apply = (c, yaw, at = [0, 0, 0]) => {
    for (const k of CH) rig.setChannel(k, c[k] || 0);
    J.armR.rotation.y = (-(c.twR || 0) * Math.PI) / 180; J.armL.rotation.y = ((c.twL || 0) * Math.PI) / 180; J.neck.position.y = DIM.neck - (c.sink || 0);
    rig.place(at, yaw); rig.object.updateMatrixWorld(true);
  };
  const foot = (s) => J["foot" + s].getWorldPosition(V());
  const solve = (keys, c, target, read, node, o2) => {
    const set = (x) => { keys.forEach((k, i) => rig.setChannel(k, x[i])); J[node].updateMatrixWorld(true); return read(); };
    let x = [c[keys[0]] || 0, c[keys[1]] || 0, Math.max(o2.start, c[keys[2]] || 0)];
    const goal = o2.w === undefined ? target : set(x).lerp(target, cl(o2.w));
    for (let it = 0; it < o2.turns; it++) {
      const e = set(x).sub(goal); if (e.length() < o2.near) break;
      const cols = x.map((_, i) => { const y = x.slice(); y[i] += 0.4; return set(y).sub(goal).sub(e).divideScalar(0.4); });
      const A = cols.map((a, i) => cols.map((b, k) => a.dot(b) + (i === k ? o2.damp : 0))), g = cols.map((a) => -a.dot(e));
      const d = V(...g).applyMatrix3(new THREE.Matrix3().set(...A[0], ...A[1], ...A[2]).invert());
      x = [x[0] + cl(d.x, -o2.step, o2.step), x[1] + cl(d.y, -o2.step, o2.step), cl(x[2] + cl(d.z, -o2.step, o2.step), o2.min, o2.max)];
    }
    set(x); keys.forEach((k, i) => (c[k] = x[i]));
    return read().distanceTo(goal);
  };
  /** the planted foot goes to its spot with the kit's own three leg channels */
  const reach = (s, target, c, min = 7) => solve(["leg" + s + ".x", "leg" + s + ".z", "knee" + s], c, target, () => foot(s), "leg" + s, { start: min + 22, turns: 60, near: 0.0006, damp: 3e-7, step: 12, min, max: 140 });
  const reachArm = (s, target, w, c) => solve(["arm" + s + ".x", "arm" + s + ".z", "elbow" + s], c, target, () => J["hand" + s].getWorldPosition(V()), "arm" + s, { start: 8, turns: 60, near: 0.0008, damp: 2e-6, step: 10, min: 4, max: 148, w });

  // ---------- arm rules: the elbow always points outward (Code/arm.rules.js) ----------
  const checkArms = () => checkArmsOf(J);

  /** S: { c, yaw, at, bow, wrist, toe, pitch, arms?, targets? } -> joints */
  function pose(S, was) {
    apply(S.c, S.yaw, S.at);
    if (S.arms) { S.armError = S.arms.map((a, i) => (a && a.w > 0 ? reachArm("RL"[i], a.target, a.w, S.c) : 0)); rig.object.updateMatrixWorld(true); S.armSwivel = S.arms.map((a, i) => (a && a.w > 0 && S.swivel !== false ? swivelArm(J, "RL"[i]) : 0)); }
    if (S.targets) { reach("R", S.targets[0], S.c, S.kneeMin); reach("L", S.targets[1], S.c, S.kneeMin); rig.object.updateMatrixWorld(true); }
    return jointsA(rig, { ...S, sharp: true }, was);
  }
  /** i: 0 right, 1 left; arm: that arm from joints(); angles: { roll, bend, side }. Call while the rig holds that pose */
  const wrist = (i, arm, angles) => {
    // the hand is bound to the forearm; its twist is the forearm's turn, held to 85 degrees either side of neutral (180 in all), never free
    const a = clampWrist(angles), f = wristFrame("RL"[i], J, arm, a);
    f.clipped = { roll: (angles.roll || 0) - a.roll, bend: (angles.bend || 0) - a.bend, side: (angles.side || 0) - a.side };
    return f;
  };
  /** a hand that holds something. spec: { center: point on the object's axis (same space as the arm targets), axis: direction of the bar, radius (metres), kind: "bar" | "strip" | "bundle" }.
   *  The palm turns to the axis, the fingers open along the side and curl inward round it, the wrist stays inside its limits. -> { curl, thumb, spread, frame, clipped } for skinTo hands[i] */
  const gripHand = (i, arm, spec) => {
    const side = "RL"[i], axis = spec.axis.clone().normalize(), palm = spec.center.clone().sub(arm.ha); palm.addScaledVector(axis, -palm.dot(axis)); palm.normalize();
    const f = axis.clone().cross(palm); if (f.dot(arm.along) < 0) f.negate();
    const frame = wrist(i, arm, wristFor(side, J, arm, f, palm, 0, { bend: ARM_LIMITS.bend, side: ARM_LIMITS.ulnar }));
    return { ...gripPose(spec.kind, spec.radius || 0.02), frame, clipped: frame.clipped };
  };
  /** move the vertices. m: { j, face, quiff radians, hands [{ curl, thumb, spread, frame }], lift (metres), squash, pivot } */
  function skinTo(m) {
    const j = m.j, d = deltas(j), cs = curves(j, d), live = {};
    for (const [name, c] of Object.entries(cs)) {
      const s = sample(c), r = restS[name];
      live[name] = { p: s.p, M: s.t.map((t, i) => { const base = c.turn(i / N), carried = r.t[i].clone().applyQuaternion(base); const q = Q().setFromUnitVectors(carried, t).multiply(base); return new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q)).elements; }) };
    }
    const now = { head: headM(j), shoe0: footFrame(j.legs[0]), shoe1: footFrame(j.legs[1]) }, move = {};
    for (const k in now) move[k] = now[k].clone().multiply(rigidRest[k].clone().invert());
    // the wave rocks about its root on the forehead
    const pivot = V(0, 0.13, 0.06);
    move.quiff = now.head.clone().multiply(new THREE.Matrix4().makeTranslation(pivot)).multiply(new THREE.Matrix4().makeRotationX(m.quiff || 0)).multiply(new THREE.Matrix4().makeTranslation(pivot.clone().negate())).multiply(toHead);
    // toes: m.toes = [right, left] degrees, + bends them up against the foot
    for (const i of [0, 1]) {
      move["tip" + i] = toeHinge(now["shoe" + i], rigidRest["shoe" + i], o.socks ? BALL.sock : BALL.boot, FOOT_DROP, m.toes?.[i] || 0);
    }
    const nm = {}; for (const k in move) nm[k] = new THREE.Matrix3().setFromMatrix4(move[k]);
    const v = V(), n = V(), at = V(), nn = V(), sum = V(), sumN = V();
    for (const it of items) {
      const pos = it.mesh.geometry.attributes.position.array, nor = it.mesh.geometry.attributes.normal.array;
      for (let i = 0; i < it.count; i++) {
        sum.set(0, 0, 0); sumN.set(0, 0, 0); let total = 0;
        for (const f of it.inf) {
          const w = f.w[i]; if (!w) continue;
          v.fromArray(it.base, i * 3); n.fromArray(it.baseN, i * 3);
          if (f.kind === "curve") {
            const k = f.k[i], a = Math.min(N - 1, k | 0), t = k - a, R = restS[f.name], L = live[f.name];
            at.copy(R.p[a]).lerp(R.p[a + 1], t); v.sub(at);
            const A = L.M[a], C = L.M[a + 1], e = A.map((x, q) => x + (C[q] - x) * t);
            at.copy(L.p[a]).lerp(L.p[a + 1], t);
            nn.set(e[0] * v.x + e[3] * v.y + e[6] * v.z, e[1] * v.x + e[4] * v.y + e[7] * v.z, e[2] * v.x + e[5] * v.y + e[8] * v.z).add(at); v.copy(nn);
            nn.set(e[0] * n.x + e[3] * n.y + e[6] * n.z, e[1] * n.x + e[4] * n.y + e[7] * n.z, e[2] * n.x + e[5] * n.y + e[8] * n.z); n.copy(nn);
          } else { v.applyMatrix4(move[f.name]); n.applyMatrix3(nm[f.name]); }
          sum.addScaledVector(v, w); sumN.addScaledVector(n, w); total += w;
        }
        sum.divideScalar(total || 1); sumN.normalize();
        if (it.lift && m.lift) sum.addScaledVector(j.chestUp, m.lift * (it.lift[0][i] + it.lift[1][i]));
        pos[i * 3] = sum.x; pos[i * 3 + 1] = sum.y; pos[i * 3 + 2] = sum.z; nor[i * 3] = sumN.x; nor[i * 3 + 1] = sumN.y; nor[i * 3 + 2] = sumN.z;
      }
      it.mesh.geometry.attributes.position.needsUpdate = true; it.mesh.geometry.attributes.normal.needsUpdate = true;
    }
    hands.forEach((h, i) => h.update(m.hands[i].frame, HAND, m.hands[i]));
    // squash and stretch of the whole figure from the ground, keeping his volume
    const k = 1 / Math.sqrt(m.squash); group.scale.set(k, m.squash, k); group.position.set(m.pivot.x * (1 - k), 0, m.pivot.z * (1 - k)); group.updateMatrixWorld(true);
    const u = skinItem.mesh.userData.flat.uniforms;
    u.faceMap.value = faceFor(m.face); u.headInv.value = group.matrixWorld.clone().multiply(now.head).multiply(B.headScale).invert();
  }
  const meshes = [...items.map((it) => it.mesh), ...hands.flatMap((h) => h.meshes)];
  return { rig, rest, scene, group, meshes, pose, wrist, gripHand, checkArms, skinTo, apply, foot, draw: (view, extra = []) => picture(scene, [...meshes, ...extra], [], { ...view, soft, thin }) };
}
export { BIND };
