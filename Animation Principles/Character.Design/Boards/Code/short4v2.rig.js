// The weighted skin for Three base men A, B, C (2 December 2026), a copy of short4.rig.js, after soldiers.rig.js: the mesh (short4.3d.js)
// is built ONCE in a rest pose, every vertex is tied to the curves and joints it came from, and each frame only moves the
// vertices. The short jacket and the trouser seat ride partly on the two thighs below the hip joint, so a raised or
// kneeling leg takes its side with it. Hands: Alkemade's, five fingers. Same calls as makeAlkemade:
//   const T = makeA()  or  makeB()  or  makeC();  then pose, wrist, skinTo, draw
//   skinTo also takes raw: 0 (cream) .. 1 (red) for the thrower's bare hands, and hat: metres (the captain's cap)
import * as THREE from "three";
import { limbGuard } from "../../../Code/limbs.rules.js";   // hard rule: both arms and both legs, joined and on show, every frame
import { bendData, fixPoint } from "../../../Code/joint.fix.js";
import { makeRig } from "../../../../Character%20Motion%20Kit/rig_core.js";
import { flat, marker, picture } from "./teller3d.js";
import { makeHand, wristFrame, wristFor } from "./alkemade.hands.js";
import { ARM_LIMITS, swivelArm, checkArms as checkArmsOf, clampWrist, gripPose } from "../../../Code/arm.rules.js";   // the arm rules every rig shares (elbow outward, 180 degree wrist, grip)
import { A, B, C, SPECS, BIND, FOOT_DROP, figure, jointsFor, faceTexture } from "./short4v2.3d.js";
import { footFrame, footWeights, toeHinge } from "../../../Code/joints3d.js";
import { fullBody, handShape, depthInBody, handGap, forearmPoints } from "../../../Code/body.rules.js";   // four spine joints, three neck joints, collar bones, shared limb twist, limits

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const N = 48;   // samples along each bendable curve

const bez = (p) => (p.length === 4 ? new THREE.CubicBezierCurve3(...p) : new THREE.QuadraticBezierCurve3(...p));
function curves(j, delta) {
  const mix = (a, b, f) => (t) => a.clone().slerp(b, f(t));
  const t = j.turns || {};   // set by the full body pose: the turn along each curve, joint by joint and slice by slice
  return {
    torso: { pts: j.spine, turn: t.torso || mix(delta.root, delta.chest, (u) => smooth(0.15, 0.85, u)) },
    neck: { pts: j.neckPts, turn: t.neck || mix(delta.chest, delta.head, (u) => smooth(0, 1, u)) },
    arm0: { pts: j.arms[0].pts, turn: t.arm0 || (() => delta.chest) }, arm1: { pts: j.arms[1].pts, turn: t.arm1 || (() => delta.chest) },
    leg0: { pts: j.legs[0].pts, turn: t.leg0 || (() => delta.root) }, leg1: { pts: j.legs[1].pts, turn: t.leg1 || (() => delta.root) },
  };
}
const sample = (c) => { const b = bez(c.pts); return { p: b.getPoints(N), t: Array.from({ length: N + 1 }, (_, i) => b.getTangent(i / N)) }; };
function nearest(s, v) {
  let best = 1e9, at = 0; const d = V(), w = V();
  for (let i = 0; i < N; i++) { d.subVectors(s.p[i + 1], s.p[i]); w.subVectors(v, s.p[i]); const t = cl(w.dot(d) / (d.lengthSq() || 1e-9)), q = w.addScaledVector(d, -t).lengthSq(); if (q < best) { best = q; at = i + t; } }
  return at;
}
/** the skin: teller3d's flat colour and one soft shade, with the face painted on. The eyes and brows come from their own
 *  sheet, and on the side the camera is on they turn towards it, so one eye still reads from the side, as drawn */
function skinPaint(colour, face, spec) {
  const [ex] = spec.face.eye;
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide,
    vertexShader: `varying vec3 vN; varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`,
    uniforms: { colour: { value: new THREE.Color().setStyle(colour, THREE.LinearSRGBColorSpace) }, faceMap: { value: face.map }, eyeMap: { value: face.eyes }, headInv: { value: face.inv }, span: { value: face.span }, ex: { value: ex * spec.k * 0.004 }, ez: { value: spec.face.side }, turn: { value: 0 } },
    fragmentShader: `uniform vec3 colour; uniform sampler2D faceMap; uniform sampler2D eyeMap; uniform mat4 headInv; uniform float span; uniform float ex; uniform float ez; uniform float turn; varying vec3 vN; varying vec3 vW;
      void main(){ vec3 N = normalize(vN); vec3 c = colour; float l = dot(N, normalize(vec3(.40,.60,.70))); c *= mix(vec3(.91,.84,.82), vec3(1.), smoothstep(-.10,-.03,l));
        vec3 h = (headInv*vec4(vW,1.)).xyz;
        if (length(h) < .29) {
          if (h.z > .06) { vec4 t = texture2D(faceMap, vec2(h.x/span+.5, h.y/span+.5)); c = mix(c, t.rgb, t.a); }
          float s = turn < 0. ? -1. : 1.; vec2 e = h.xy; bool on = h.z > .06;
          if (abs(turn) > .01 && h.x*s > 0.) { float squeeze = 1. - .16*sin(abs(turn)); e.x = s*ex + ((h.x - s*ex)*cos(turn) - (h.z - ez)*sin(turn))/squeeze; on = h.z > .05 && h.z < .185 && e.x*s > .015; }
          if (on) { vec4 t = texture2D(eyeMap, vec2(e.x/span+.5, e.y/span+.5)); c = mix(c, t.rgb, t.a); }
        }
        gl_FragColor = vec4(c,1.); }` });
}
const headM = (j) => new THREE.Matrix4().compose(j.centre, j.hq, V(1, 1, 1));
/** how a point of the jacket or seat at rest is shared: [its own body weight, right thigh, left thigh]. The back follows
 *  less than the front, so a raised thigh lifts the front hem and does not drag the seat of the coat with it */
function drape(v, { mid, midZ, hipY }) {
  const s = smooth(hipY + 0.035, hipY - 0.065, v.y) * (0.55 + 0.45 * smooth(-0.05, 0.05, v.z - midZ)), left = smooth(-0.045, 0.045, v.x - mid);
  return [1 - s, s * (1 - left), s * left];
}
const BONES = ["legR", "legL"];

export function makeCharacter(spec) {
  const made = figure(spec), { parts, B } = made, rest = B.j, rig = makeRig(spec.dim), BALL = spec.foot.ball;
  const restQ = { root: rest.rootQ, chest: rest.chestQ, head: rest.hq };
  const deltas = (j) => ({ root: j.rootQ.clone().multiply(restQ.root.clone().invert()), chest: j.chestQ.clone().multiply(restQ.chest.clone().invert()), head: j.hq.clone().multiply(restQ.head.clone().invert()) });
  const rc = curves(rest, deltas(rest)), restS = Object.fromEntries(Object.entries(rc).map(([k, c]) => [k, sample(c)]));
  const rigidRest = { head: headM(rest), shoe0: footFrame(rest.legs[0]), shoe1: footFrame(rest.legs[1]) };
  const boneRest = Object.fromEntries(BONES.map((k) => [k, rest.bones[k].clone().invert()]));

  // ---------- bind ----------
  const scene = new THREE.Scene(), group = new THREE.Group(); scene.add(group);
  const items = parts.map((p) => {
    const pos = p.geo.attributes.position, nor = p.geo.attributes.normal, count = pos.count, v = V();
    const base = Float32Array.from(pos.array), baseN = Float32Array.from(nor.array), inf = [];
    const curve = (name, w, fixed) => ({ kind: "curve", name, w, k: Float32Array.from({ length: count }, (_, i) => (fixed ?? nearest(restS[name], v.fromBufferAttribute(pos, i)))) });
    const solid = (name, w) => ({ kind: "solid", name, w });
    const all = (x = 1) => new Float32Array(count).fill(x);
    const near = (fs, soft) => { const W = fs.map(() => new Float32Array(count)); for (let i = 0; i < count; i++) { v.fromBufferAttribute(pos, i); const d = fs.map((f) => f(v)), m = Math.min(...d), e = d.map((x) => Math.exp(-(x - m) / soft)), sum = e.reduce((a, b) => a + b, 0); e.forEach((x, k) => (W[k][i] = x / sum < 0.003 ? 0 : x / sum)); } return W; };
    /** the body's share of the jacket, split between the spine and the thighs under it */
    const cloth = (w, fixed) => {
      const W = [0, 1, 2].map(() => new Float32Array(count));
      for (let i = 0; i < count; i++) drape(p.at || v.fromBufferAttribute(pos, i), B.skirt).forEach((x, k) => (W[k][i] = x * w[i]));
      return [curve("torso", W[0], fixed), ...BONES.map((name, k) => solid(name, W[k + 1]))];
    };
    const b = p.bind;
    if (b === "coat") { const W = near([B.torso, B.arms[0].sleeve, B.arms[1].sleeve], 0.012); inf.push(...cloth(W[0]), curve("arm0", W[1]), curve("arm1", W[2])); }
    else if (b === "cloth") inf.push(...cloth(all(), p.at ? nearest(restS.torso, p.at) : undefined));
    else if (b === "skin") { const W = near([B.head, B.neck], 0.006); inf.push(solid("head", W[0]), curve("neck", W[1])); }
    else if (b === "head") inf.push(solid("head", all()));
    else if (b === "hat") inf.push(solid("hat", all()));
    else if (b.startsWith("shoe")) {
      const i = Number(b.slice(4)), l = rest.legs[i], w = footWeights(pos, l.ft, l.fwd, BALL[0], { up: [0, 0.115], instep: [0.05, 0.11] });
      inf.push(curve("leg" + i, w.leg), solid(b, w.foot), solid("tip" + i, w.toe));
    }
    else if (restS[b]) inf.push(curve(b, all()));
    else throw new Error("no binding for part " + p.name);
    // a shrug carries the cloth: how much each jacket point rides up with its shoulder (R, L)
    let lift = null;
    if (b === "coat" || b === "cloth") {
      const onTorso = inf.find((f) => f.name === "torso")?.w, back = rest.chestQ.clone().invert();
      lift = [-1, 1].map((sx) => Float32Array.from({ length: count }, (_, i) => { v.fromBufferAttribute(pos, i).sub(rest.base).applyQuaternion(back); return (onTorso ? onTorso[i] : 1) * smooth(-0.2, -0.04, v.y) * smooth(-0.005, 0.105, sx * v.x); }));
    }
    const mesh = new THREE.Mesh(p.geo); mesh.frustumCulled = false;
    mesh.userData = { flat: p.face ? skinPaint(p.colour, p.face, spec) : flat(p.colour, undefined, p.light), mark: marker(p.id), name: p.name };
    group.add(mesh);
    return { p, mesh, base, baseN, inf, count, lift };
  });
  if (parts.length > 79) throw new Error("part numbers run into the hands: " + parts.length);
  const skinItem = items.find((it) => it.p.bind === "skin");
  const hands = [0, 1].map((i) => { const h = makeHand("RL"[i]); h.meshes = h.geos.map((g, k) => { const m = new THREE.Mesh(g); m.frustumCulled = false; m.userData = { flat: flat(spec.colour.glove), mark: marker(80 + i * 6 + k), name: "hand" + i }; group.add(m); return m; }); return h; });
  const thin = new Set(), soft = new Set(), join = (a, b) => { soft.add(a * 256 + b); soft.add(b * 256 + a); };
  hands.forEach((_, i) => { const palm = 80 + i * 6; for (let k = 0; k < 6; k++) thin.add(palm + k); for (let k = 1; k < 6; k++) for (let m = 0; m < k; m++) join(palm + m, palm + k); });   // mitten: no ink between fingers, only the outline
  // lines that are only colour on their part: no ink between the two (the head's own pixels carry the part number + 100)
  const idsOf = (name) => parts.filter((p) => p.name === name).flatMap((p) => (name === "skin" ? [p.id, p.id + 100] : [p.id]));
  for (const [a, b] of made.soft) for (const x of idsOf(a)) for (const y of idsOf(b)) join(x, y);
  for (const p of parts) if (made.thin.includes(p.name)) thin.add(p.id);
  const faces = new Map();
  const faceFor = (f) => { const key = [f.mood, f.look, f.lookY, f.lid, f.brow].join("|"); if (!faces.has(key)) faces.set(key, faceTexture(spec, f)); return faces.get(key); };

  // ---------- posing the kit's skeleton ----------
  const J = rig.J, full = fullBody(rig, BIND.bend), CH = ["root.x", "root.y", "root.z", "root.ry", "root.rz", "spine.x", "spine.y", "spine.z", "head.x", "head.y", "head.z", "shoulders", "armL.x", "armL.z", "elbowL", "armR.x", "armR.z", "elbowR", "legL.x", "legL.z", "kneeL", "legR.x", "legR.z", "kneeR"];
  // tw = the upper arm turning on itself (+ swings the forearm outward), sink = the head dropping into the collar (metres)
  const apply = (c, yaw, at = [0, 0, 0]) => {
    full.reset();
    for (const k of CH) rig.setChannel(k, c[k] || 0);
    J.armR.rotation.y = (-(c.twR || 0) * Math.PI) / 180; J.armL.rotation.y = ((c.twL || 0) * Math.PI) / 180; J.neck.position.y = spec.dim.neck - (c.sink || 0);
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
  const reach = (s, target, c, min = 7) => solve(["leg" + s + ".x", "leg" + s + ".z", "knee" + s], c, target, () => foot(s), "leg" + s, { start: min + 22, turns: 60, near: 0.0006, damp: 3e-7, step: 12, min, max: 150 });
  const reachArm = (s, target, w, c) => solve(["arm" + s + ".x", "arm" + s + ".z", "elbow" + s], c, target, () => J["hand" + s].getWorldPosition(V()), "arm" + s, { start: 8, turns: 60, near: 0.0008, damp: 2e-6, step: 10, min: 4, max: 148, w });

  // the arm rules live in Code/arm.rules.js: elbow always outward, hand twist 180 in all, grip
  const checkArms = () => checkArmsOf(J);

  /** S: { c, yaw, at, bow, wrist, toe, pitch, arms?, targets? } -> joints */
  function pose(S, was) {
    apply(S.c, S.yaw, S.at);
    if (S.arms) { S.armError = S.arms.map((a, i) => (a && a.w > 0 ? reachArm("RL"[i], a.target, a.w, S.c) : 0)); rig.object.updateMatrixWorld(true); S.armSwivel = S.arms.map((a, i) => (a && a.w > 0 && S.swivel !== false ? swivelArm(J, "RL"[i]) : 0)); }
    if (S.targets) { reach("R", S.targets[0], S.c, S.kneeMin); reach("L", S.targets[1], S.c, S.kneeMin); rig.object.updateMatrixWorld(true); }
    return jointsFor(spec, rig, { ...S, sharp: true }, was);
  }
  /** i: 0 right, 1 left; arm: that arm from joints(); angles: { roll, bend, side }. Call while the rig holds that pose */
  const wrist = (i, arm, angles) => {
    const a = clampWrist(angles), f = wristFrame("RL"[i], J, arm, a);
    f.clipped = { roll: (angles.roll || 0) - a.roll, bend: (angles.bend || 0) - a.bend, side: (angles.side || 0) - a.side };
    return f;
  };
  /** a hand that holds something. spec: { center: point on the object's axis (same space as the arm targets), axis: direction of the bar, radius (metres), kind: "bar" | "strip" | "bundle" }.
   *  The palm turns to the axis, the fingers open along the side and curl inward round it. -> { curl, thumb, spread, frame, clipped } for skinTo hands[i] */
  const gripHand = (i, arm, spec) => {
    const side = "RL"[i], axis = spec.axis.clone().normalize(), palm = spec.center.clone().sub(arm.ha); palm.addScaledVector(axis, -palm.dot(axis)); palm.normalize();
    const f = axis.clone().cross(palm); if (f.dot(arm.along) < 0) f.negate();
    const frame = wrist(i, arm, wristFor(side, J, arm, f, palm, 0, { bend: ARM_LIMITS.bend, side: ARM_LIMITS.ulnar }));
    return { ...gripPose(spec.kind, spec.radius || 0.02), frame, clipped: frame.clipped };
  };
    /** move the vertices. m: { j, face, hands [{ curl, thumb, spread, frame }], hat (metres the cap rides up),
   *  toes [right, left] degrees, lift (metres), raw (thrower's hands), squash, pivot,
   *  eye: the direction from his head to the camera (the picture() camera looks along -z, the default) } */
  function skinTo(m) {
    const j = m.j, d = deltas(j), cs = curves(j, d), live = {};
    for (const [name, c] of Object.entries(cs)) {
      const s = sample(c), r = restS[name];
      live[name] = { p: s.p, M: s.t.map((t, i) => { const base = c.turn(i / N), carried = r.t[i].clone().applyQuaternion(base); const q = Q().setFromUnitVectors(carried, t).multiply(base); return new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q)).elements; }) };
    }
    // the elbow and knee shape fix: only a pose from body() carries bends
    const fixed = {};
    for (const name in j.bends || {}) { const x = bendData(live[name].p, j.bends[name]); if (x) fixed[name] = x; }
    const now = { head: headM(j), shoe0: footFrame(j.legs[0]), shoe1: footFrame(j.legs[1]) }, move = {};
    for (const k in now) move[k] = now[k].clone().multiply(rigidRest[k].clone().invert());
    move.hat = now.head.clone().multiply(new THREE.Matrix4().makeTranslation(0, m.hat || 0, 0)).multiply(rigidRest.head.clone().invert());
    for (const k of BONES) move[k] = j.bones[k].clone().multiply(boneRest[k]);
    for (const i of [0, 1]) move["tip" + i] = toeHinge(now["shoe" + i], rigidRest["shoe" + i], BALL, FOOT_DROP, m.toes?.[i] || 0);
    const nm = {}; for (const k in move) nm[k] = new THREE.Matrix3().setFromMatrix4(move[k]);
    const rise = m.lift ?? j.shrug, lift = rise && (Array.isArray(rise) ? rise : [rise, rise]);   // metres each shoulder carries the cloth up (R, L)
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
            if (fixed[f.name]) fixPoint(v, at, k / N, fixed[f.name]);
            nn.set(e[0] * n.x + e[3] * n.y + e[6] * n.z, e[1] * n.x + e[4] * n.y + e[7] * n.z, e[2] * n.x + e[5] * n.y + e[8] * n.z); n.copy(nn);
          } else { v.applyMatrix4(move[f.name]); n.applyMatrix3(nm[f.name]); }
          sum.addScaledVector(v, w); sumN.addScaledVector(n, w); total += w;
        }
        sum.divideScalar(total || 1); sumN.normalize();
        if (it.lift && lift) sum.addScaledVector(j.chestUp, lift[0] * it.lift[0][i] + lift[1] * it.lift[1][i]);
        pos[i * 3] = sum.x; pos[i * 3 + 1] = sum.y; pos[i * 3 + 2] = sum.z; nor[i * 3] = sumN.x; nor[i * 3 + 1] = sumN.y; nor[i * 3 + 2] = sumN.z;
      }
      it.mesh.geometry.attributes.position.needsUpdate = true; it.mesh.geometry.attributes.normal.needsUpdate = true;
    }
    hands.forEach((h, i) => {
      h.update(m.hands[i].frame, spec.hand, m.hands[i]);
    });
    // squash and stretch of the whole figure from the ground, keeping the volume
    const squash = m.squash || 1, pivot = m.pivot || V(), k = 1 / Math.sqrt(squash); group.scale.set(k, squash, k); group.position.set(pivot.x * (1 - k), 0, pivot.z * (1 - k)); group.updateMatrixWorld(true);
    const u = skinItem.mesh.userData.flat.uniforms;
    const paint = faceFor(m.face || {}); u.faceMap.value = paint.map; u.eyeMap.value = paint.eyes;
    u.headInv.value = group.matrixWorld.clone().multiply(now.head).multiply(B.headScale).invert();
    const to = (m.eye || V(0, 0, 1)).clone().transformDirection(u.headInv.value), a = Math.atan2(to.x, to.z), side = cl(Math.abs(a), 0, Math.PI / 2);
    u.turn.value = Math.sign(a) * side * smooth(0.45, 1.40, side);
    guard.check(m.j, m.time);
    return { fixed };
  }
  // ---------- the full body (Code/body.rules.js): every joint, inside its limits ----------
  const SIZES = { head: spec.head.skull.map((r) => r * spec.k), torso: spec.torso, leg: spec.leg.r,
    brim: spec.cap ? { y: 0.17 * spec.k, r: 0.214 * spec.k, half: 0.046 * spec.k } : spec.pillbox || spec.name === "A" || spec.name === "C" ? null : { y: 0.094 * spec.k, r: 0.30 * spec.k, half: 0.0125 * spec.k } };
  const handPoints = (i) => { const a = hands[i].geos[0].attributes.position; return Array.from({ length: a.count }, (_, k) => V().fromBufferAttribute(a, k)); };
  // the underside of each foot as built, in the foot's own frame: what stands on the floor
  const soles = [0, 1].map((i) => {
    const back = rigidRest["shoe" + i].clone().invert(), pts = [];
    for (const it of items) if (new RegExp("^(boot|sole|foot|toe)" + i + "$").test(it.p.name)) for (let k = 0; k < it.count; k++) { const v = V().fromArray(it.base, k * 3).applyMatrix4(back); if (v.y < -FOOT_DROP + 0.02) pts.push(v); }
    return pts.filter((_, k) => k % 3 === 0);
  });
  /** P: flat pose in degrees (body.rules.js BODY_LIMITS; moves in body.moves.js). o: { yaw, at, walk, lift, clear, fix }.
   *  Returns { j, hands, toes, used, clipped, cleared, unbent, depth, gap }; then skinTo({ j: r.j, hands: r.hands, toes: r.toes, ... }).
   *  Unless clear is false, an arm whose hand or forearm would sit inside the head, hat, body, a thigh or the other hand is tilted out (cleared,
   *  degrees), and if that is not enough its elbow opens (unbent, degrees). For a move, pass fix from steadyClear() so the
   *  correction changes smoothly. */
  function body(P, o = {}) {
    const spread = [0, 0], unbent = [0, 0];
    const attempt = () => {
      const Pn = { ...P }; ["R", "L"].forEach((s, i) => { if (unbent[i]) Pn["elbow" + s] = Math.max(0, (P["elbow" + s] || 0) - unbent[i]); });
      const r = full.pose(Pn, { ...o, walk: o.walk ?? P.walk, spread, joints: (S) => jointsFor(spec, rig, S), soles, ball: spec.foot.ball, drop: FOOT_DROP, toeOut: BIND.toe });
      const u = r.used, shapes = ["R", "L"].map((s, i) => ({ ...handShape(u["curl" + s]), frame: wrist(i, r.j.arms[i], { roll: u["twist" + s], bend: u["wFlex" + s], side: u["wSide" + s] }) }));
      hands.forEach((h, i) => h.update(shapes[i].frame, spec.hand, shapes[i]));
      const pts = [0, 1].map((i) => handPoints(i).filter((_, k) => k % 2 === 0)), depth = pts.map((p, i) => depthInBody(r.j, SIZES, [...p, ...forearmPoints(r.j.arms[i], spec.arm.r[1] + (spec.jacketed ? 0.011 : 0))]));
      return { ...r, hands: shapes, cleared: [...spread], unbent: [...unbent], depth, gap: handGap(...pts) };
    };
    if (o.fix) { spread.splice(0, 2, ...o.fix.spread); unbent.splice(0, 2, ...o.fix.unbent); return attempt(); }
    let r = attempt();
    if (o.clear === false) return r;
    const clear = (r, i) => r.depth[i] <= 0.004 && r.gap >= 0.006;
    const MOST = 45, last = [null, null];
    for (let go = 0; go < 40; go++) {
      const inside = [0, 1].filter((i) => !clear(r, i));
      if (!inside.length) break;
      let moved = false;
      for (const i of inside) {
        if (spread[i] < MOST) { last[i] = [spread, spread[i]]; spread[i] += 3; moved = true; }
        else if (unbent[i] < (P["elbow" + "RL"[i]] || 0)) { last[i] = [unbent, unbent[i]]; unbent[i] += 6; moved = true; }
      }
      if (!moved) break;
      r = attempt();
    }
    // come back to the least change that is still clear, so the move stays smooth from frame to frame
    for (const i of [0, 1]) if (last[i] && clear(r, i)) {
      const [list, from] = last[i]; let lo = from, hi = list[i];
      for (let n = 0; n < 3; n++) { list[i] = (lo + hi) / 2; if (clear(attempt(), i)) hi = list[i]; else lo = list[i]; }
      list[i] = hi;
    }
    return last.some(Boolean) ? attempt() : r;
  }
  const meshes = [...items.map((it) => it.mesh), ...hands.flatMap((h) => h.meshes)];
  const guard = limbGuard({ who: Object.keys(SPECS).find((n) => SPECS[n] === spec) || "base man", items, hands, group, sizes: SIZES });
  return { spec, rig, rest, scene, group, meshes, soft, thin, body, handPoints, sizes: SIZES, pose, wrist, gripHand, checkArms, skinTo, apply, foot, draw: (view, extra = []) => picture(scene, [...meshes, ...extra], [], { ...view, soft, thin }), limbs: guard };
}
export const makeA = () => makeCharacter(A);
export const makeB = () => makeCharacter(B);
export const makeC = () => makeCharacter(C);
export const makeMan = (name) => makeCharacter(SPECS[name]);
export { BIND };
