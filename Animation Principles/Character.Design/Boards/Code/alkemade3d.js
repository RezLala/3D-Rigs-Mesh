// Alkemade in 3D (28 November 2026), from the approved design (alkemade2d.js). Same method as the teller: smooth distance
// shapes on the Character Motion Kit skeleton, one mesh per colour, ink drawn from the picture. Unlike hers, his hair,
// collar, harness and face are laid out on the head and chest themselves, not towards one camera, so he can turn.
// The distance shapes, the mesher, the foot builder and the knee shape live in the shared base, Code/joints3d.js.
import * as THREE from "three";
import { makeRig } from "../../../../Character%20Motion%20Kit/rig_core.js";
import { joints } from "./teller3d.js";
import { INK, COL } from "./alkemade2d.js";
import { smin, ellipsoid, tube, union, onSurface, skin, footForm, kneeCurve, legShape } from "../../../Code/joints3d.js";
export { ellipsoid, tube, union, onSurface, skin };

export const U = 0.004;
const BIG = 1.08;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const DIM = { hip: 0.53, thigh: 0.265, shin: 0.255, spine: 0.37, neck: 0.08, upper: 0.21, fore: 0.20, shoulderW: 0.128, hipW: 0.074 };

// ---------- his face, painted once and laid on the front of the head (2D drawing units, front view) ----------
/** o: eyes "calm" | "wide" | "shut" | "happy" | "down", mouth "smirk" | "closed" | "flat" | "frown" | "oh" | "grin" | "whistle", look, lookY, brow (lift), tilt (one brow up) */
export function faceTexture(o = {}) {
  const eyes = o.eyes || "calm", lips = o.mouth || "smirk", look = o.look || 0, lookY = o.lookY || 0, brow = o.brow || 0, tilt = o.tilt || 0;
  const S = 1024, span = 110, c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d");
  g.translate(S / 2, S / 2); g.scale(S / span, S / span); g.lineCap = "round"; g.lineJoin = "round";
  const line = (d, w, col = INK) => { g.strokeStyle = col; g.lineWidth = w; g.stroke(new Path2D(d)); };
  const oval = (x, y, rx, ry, col) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = col; g.fill(); };
  for (const s of [-1, 1]) {
    const x = s * 17, y = -8, rx = 10.5, ry = 12;
    if (eyes === "shut") line(`M${x - 10} ${y} Q${x} ${y + 7} ${x + 10} ${y}`, 4.2);
    else if (eyes === "happy") line(`M${x - 10} ${y + 2} Q${x} ${y - 12} ${x + 10} ${y + 2}`, 4.2);
    else {
      const open = eyes === "wide" ? 1 : eyes === "down" ? 0.5 : 0.64;          // how much of the eye the lid leaves
      oval(x, y, rx, ry, COL.cream); oval(x + look - s * 1, y + 2 + lookY, 4.6, 4.8, INK); oval(x + look - s * 1 + 1.6, y + 0.2 + lookY, 1.5, 1.5, "#fff");
      if (open < 1) { g.save(); g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.clip(); g.fillStyle = COL.skin; g.fillRect(x - rx - 2, y - ry - 2, rx * 2 + 4, ry * 2 * (1 - open) + 2); g.restore(); }
      g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke();
      if (open < 1) { const ly = y - ry + ry * 2 * (1 - open), k = Math.sqrt(Math.max(0, 1 - ((ly - y) / ry) ** 2)); line(`M${x - rx * k - 1} ${ly} L${x + rx * k + 1} ${ly}`, 3.4); }
    }
    const up = brow + (s > 0 ? 0 : tilt), wide = eyes === "wide";
    line(`M${x - s * 11} ${-25 - up - (wide ? 3 : 0)} Q${x} ${-29 - up * 1.3 - (wide ? 8 : 0)} ${x + s * 11} ${-24 - up * 0.7 - (wide ? 2 : 0)}`, 5.6);
    g.globalAlpha = 0.5; oval(s * 30, 15, 8, 5, COL.blush); g.globalAlpha = 1;
  }
  const open = (d) => { const p = new Path2D(d); g.fillStyle = COL.mouth; g.fill(p); g.strokeStyle = INK; g.lineWidth = 2.7; g.stroke(p); };
  if (lips === "smirk") { line("M-14 34 C-5 40 8 39 17 30", 3.5); line("M15 27 q5 1 5 7", 2.4); }
  else if (lips === "closed") line("M-13 34 Q0 40 13 34", 3.5);
  else if (lips === "flat") line("M-12 35 L12 35", 3.5);
  else if (lips === "frown") line("M-13 38 Q0 30 13 38", 3.5);
  else if (lips === "oh") open("M-9 33 C-6 27 6 27 9 33 C12 43 6 47 0 47 C-7 47 -12 42 -9 33Z");
  else if (lips === "whistle") open("M-5 34 C-4 30 4 30 5 34 C6 40 -6 40 -5 34Z");
  else open("M-17 30 Q0 37 18 28 C16 41 9 46 0 46 C-10 46 -16 40 -17 30Z");
  line("M-5 49 q5 3 10 0", 2.2);                                                  // the cleft chin
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.userData.span = span * U; return t;
}

// ---------- joints: the teller's reading of the skeleton, with his thicker neck and longer head ----------
export function jointsA(rig, P, was) {
  const j = joints(rig, P, was), { base, chestUp, hq, headUp } = j, midUp = chestUp.clone().add(headUp).normalize();
  const end = base.clone().addScaledVector(midUp, 0.175), centre = end.clone().sub(V(0, -0.150, -0.012).applyQuaternion(hq));
  const neckPts = [base.clone().addScaledVector(chestUp, -0.07), base.clone().addScaledVector(chestUp, 0.06), end.clone().addScaledVector(headUp, -0.06), end];
  // knees: the same round bend, gathered closer to the knee so it reads (the curve still passes through the joint)
  const legs = j.legs.map((l) => { const bent = kneeCurve(rig.J, l); return P.sharp ? bent : l; });
  return { ...j, end, centre, neckPts, legs };
}
export const BIND = { yaw: 0, bow: [[0, 0, 0], [0, 0, 0]], wrist: [0, 0], toe: [8, -8], sharp: true,
  bend: { "armR.x": -4, "armR.z": 46, "armL.x": -4, "armL.z": 46, "elbowR": 5, "elbowL": 5, "legL.z": 5, "legR.z": 5, "kneeL": 3, "kneeR": 3 } };

/** a rounded body along the spine, wider across than it is deep */
function torsoShape(pts, wide, deep, across) {
  const curve = new THREE.CubicBezierCurve3(...pts), n = 36, P = curve.getPoints(n);
  const at = (list, i) => { const x = (i / n) * (list.length - 1), j = Math.min(list.length - 2, Math.floor(x)), k = x - j, s = k * k * (3 - 2 * k); return list[j] + (list[j + 1] - list[j]) * (0.5 * k + 0.5 * s); };
  const R = P.map((_, i) => [at(wide, i), at(deep, i)]), d = V(), q = V();
  const f = (x) => { let best = 1e9; for (let i = 0; i < n; i++) { const a = P[i], b = P[i + 1]; d.subVectors(b, a); q.subVectors(x, a); const t = clamp(q.dot(d) / (d.lengthSq() || 1e-9), 0, 1); q.addScaledVector(d, -t); const w = R[i][0] + (R[i + 1][0] - R[i][0]) * t, h = R[i][1] + (R[i + 1][1] - R[i][1]) * t, l = q.dot(across), r = Math.sqrt(Math.max(0, q.lengthSq() - l * l)), e = (Math.hypot(l / w, r / h) - 1) * Math.min(w, h); if (e < best) best = e; } return best; };
  f.curve = curve; return f;
}

// ---------- his feet (redrawn 28 November from the approved side view, SOCK and BOOT in alkemade2d.js) ----------
// one smooth form heel to toe: [forward of the ankle, sole, top, half width], metres, sole and top above the floor
const SOCK_FOOT = [[-0.046, 0.018, 0.043, 0.008], [-0.041, 0.006, 0.059, 0.023], [-0.028, 0, 0.067, 0.031], [-0.006, 0, 0.068, 0.034], [0.020, 0.001, 0.055, 0.036], [0.047, 0.0015, 0.045, 0.041], [0.076, 0, 0.040, 0.046], [0.106, 0, 0.036, 0.046], [0.132, 0.001, 0.031, 0.042], [0.152, 0.004, 0.027, 0.032], [0.163, 0.009, 0.021, 0.012]];
const BOOT_FOOT = [[-0.048, 0.020, 0.044, 0.008], [-0.042, 0.007, 0.058, 0.027], [-0.029, 0, 0.068, 0.038], [-0.006, 0, 0.074, 0.046], [0.026, 0, 0.064, 0.050], [0.058, 0.002, 0.057, 0.058], [0.092, 0, 0.062, 0.068], [0.124, 0, 0.056, 0.069], [0.152, 0.002, 0.050, 0.060], [0.171, 0.008, 0.043, 0.044], [0.182, 0.018, 0.033, 0.016]];
export const FOOT_DROP = 0.045;                                    // the ankle above the sole
export const BALL = { sock: [0.078, 0.013], boot: [0.092, 0.015] };   // where the toes hinge: [forward of the ankle, above the sole]
export const TIP = { sock: [0.152, 0.004], boot: [0.172, 0.008] };    // where the foot turns on the end of the toes: same measure
export const EDGE = { sock: 0.036, boot: 0.054 };                     // half width of the sole at the ball: the two side roll edges
/** each foot's ankle stub: three heights above the ankle, three radii, and how softly it joins the foot */
const FORM = {
  sock: { profile: SOCK_FOOT, drop: FOOT_DROP, ankle: { at: [-0.006, 0.025, 0.058], r: [0.026, 0.027, 0.029] }, blend: 0.014 },
  boot: { profile: BOOT_FOOT, drop: FOOT_DROP, ankle: { at: [0.008, 0.045, 0.078], r: [0.039, 0.039, 0.042] }, blend: 0.018 },
};
/** a boot (or sock) foot standing on the shoe frame: ankle at ft, toes along fwd; flat sole, heel, instep, ball and toe */
export const footShape = (ft, fwd, sock) => footForm(FORM[sock ? "sock" : "boot"], ft, fwd);
/** his leg's flesh: knee cap, calf and the fold under the knee */
const LEG = { blend: 0.022, cap: [0.026, [0.031, 0.036, 0.031]], calf: [0.014, [0.036, 0.055, 0.036]], fold: 0.007 };

/** 33 points round a boot's ankle: 0 front, 8 one side, 16 back, 24 the other side */
export function strapRing(shape, ft, fwd, side) {
  return Array.from({ length: 33 }, (_, k) => { const a = (k / 32) * 6.2832, from = ft.clone().add(V(0, 0.054 + 0.004 * Math.cos(a), 0)); return onSurface(shape, from, fwd.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)).normalize(), 0.003); });
}
/** the darker sole under a boot */
export const soleShape = (shape, ft) => (x) => Math.max(shape(x) - 0.0016, x.y - (ft.y - FOOT_DROP + 0.015));

// ---------- building him ----------
export function figure(o = {}) {
  const P = BIND, rig = makeRig(DIM), J = rig.J, parts = [];
  for (const [c, v] of Object.entries(P.bend)) rig.setChannel(c, v);
  rig.place([0, 0, 0], P.yaw); rig.object.updateMatrixWorld(true);
  rig.setChannel("root.y", 0.046 - Math.min(J.footL.getWorldPosition(V()).y, J.footR.getWorldPosition(V()).y)); rig.object.updateMatrixWorld(true);
  const j = jointsA(rig, P), { base, chestUp, spine, hq, end, centre } = j;
  const H = (x, y, z) => V(x, y, z).applyQuaternion(hq).add(centre);
  const inv = hq.clone().invert(), lp = V(), local = (x) => lp.copy(x).sub(centre).applyQuaternion(inv);
  const add = (geo, colour, name, bind, extra = {}) => { if (!geo.attributes.sub) geo.setAttribute("sub", new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count), 1)); const p = { geo, colour, name, bind, id: parts.length + 1, ...extra }; parts.push(p); return p; };
  const box = (pts, pad) => { const b = new THREE.Box3().setFromPoints(pts); b.expandByScalar(pad); return [b.min, b.max]; };
  const mesh = (f, pts, pad, h, colour, name, bind, extra) => add(skin(f, ...box(pts, pad), h), colour, name, bind, extra);
  const h = 0.0042;
  const wire = (pts, r, colour, name, bind, closed = false) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), 64, r, 8, closed), colour, name, bind, { light: true });

  // head: round skull, square jaw and chin, long straight nose
  const jawBox = (x) => { const p = local(x), r = 0.052, qx = Math.abs(p.x) - 0.112 + r, qy = Math.abs(p.y + 0.108) - 0.082 + r, qz = Math.abs(p.z - 0.028) - 0.108 + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; };
  const skull = union(0.05, ellipsoid(H(0, 0.012, -0.006), [0.172, 0.19, 0.172], hq), jawBox, ellipsoid(H(0, -0.168, 0.07), [0.07, 0.046, 0.062], hq));
  const nose = union(0.02, tube([H(0, 0.012, 0.158), H(0, -0.062, 0.208)], [0.017, 0.028]), ellipsoid(H(0, -0.064, 0.204), [0.036, 0.03, 0.036], hq));
  const head = union(0.015, skull, nose), neck = tube(j.neckPts, [0.064, 0.052, 0.05, 0.056]), skinShape = union(0.014, head, neck);
  const tex = faceTexture(), headInv = new THREE.Matrix4().compose(centre, hq, V(1, 1, 1)).invert();
  { const body = skin(skinShape, ...box([centre, base.clone().addScaledVector(chestUp, -0.08)], 0.28), h * 0.75), at = body.attributes.position, q = V();
    body.setAttribute("sub", new THREE.Float32BufferAttribute(Float32Array.from({ length: at.count }, (_, i) => { q.fromBufferAttribute(at, i); return head(q) <= neck(q) + 0.002 ? 1 : 0; }), 1));
    add(body, COL.skin, "skin", "skin", { face: { map: tex, inv: headInv, span: tex.userData.span } }); }

  if (!o.helmet) {
    for (const s of [-1, 1]) {
      const ear = ellipsoid(H(s * 0.174, -0.012, -0.012), [0.027, 0.047, 0.036], hq); mesh(ear, [centre], 0.26, h * 0.85, COL.skin, "ear", "head");
      wire([[0.022, -0.008], [0.03, 0.002], [0.026, -0.022], [0.012, -0.026]].map(([y, z]) => onSurface(ear, H(s * 0.175, y - 0.006, z - 0.002), V(s, 0, 0.35).applyQuaternion(hq).normalize(), 0.0038)), 0.0032, INK, "ear", "head");
    }
    // hair: an even layer with a clean hairline and side burns, and one big wave combed up and over to one side
    const ZB = [[-0.12, -0.2], [-0.09, -0.085], [-0.045, -0.05], [-0.03, 0.048], [0.02, 0.058], [0.075, 0.088], [0.135, 0.095], [0.152, 0.2], [0.3, 0.2]];
    const zb = (y) => { let i = 0; while (i < ZB.length - 2 && y > ZB[i + 1][0]) i++; const [y0, z0] = ZB[i], [y1, z1] = ZB[i + 1]; return z0 + (z1 - z0) * clamp((y - y0) / (y1 - y0), 0, 1); };
    const scalp = (x) => { const d = skull(x) - 0.019, p = local(x), top = 0.14 - 1.2 * Math.max(0, Math.abs(p.x) - 0.075) - p.y, back = p.z - zb(p.y), low = -0.115 - p.y; return Math.max(d, Math.min(top, back * 0.75), low); };
    const wave = union(0.026, tube([H(-0.11, 0.15, 0.05), H(-0.05, 0.205, 0.14), H(0.075, 0.29, 0.125), H(0.162, 0.238, 0.07)], [0.018, 0.046, 0.05, 0.012]), ellipsoid(H(0.012, 0.172, 0.02), [0.128, 0.052, 0.115], hq));
    const hair = union(0.022, scalp, wave);
    mesh(hair, [centre, H(0.1, 0.27, 0.12)], 0.25, h * 0.75, COL.hair, "hair", "hair");
    const lay = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => V(...p))).getPoints(22).map((p) => { const from = V(p.x * 0.7, 0.04 + (p.y - 0.04) * 0.7, p.z * 0.7), dir = V(p.x, p.y - 0.04, p.z).normalize().applyQuaternion(hq); return onSurface(hair, H(from.x, from.y, from.z), dir, 0.0016); });
    for (const line of [[[-0.075, 0.175, 0.14], [-0.01, 0.245, 0.135], [0.075, 0.3, 0.1], [0.13, 0.25, 0.05]], [[-0.09, 0.17, 0.09], [-0.03, 0.23, 0.04], [0.05, 0.24, -0.04], [0.12, 0.16, -0.1]], [[-0.095, 0.145, 0.12], [-0.125, 0.17, 0.03], [-0.125, 0.15, -0.08]], [[0.175, 0.09, 0.03], [0.17, 0.06, -0.06], [0.13, 0.03, -0.13]]]) wire(lay(line), 0.0036, COL.hairLine, "hair", "hair");
  } else {
    const dome = union(0.04, ellipsoid(H(0, 0.016, -0.006), [0.198, 0.214, 0.196], hq), ellipsoid(H(0, -0.09, -0.02), [0.168, 0.12, 0.15], hq));
    const helm = (x) => { const d = dome(x), p = local(x), hole = (Math.hypot(p.x / 0.142, (p.y + 0.062) / 0.17) - 1) * 0.142; return Math.max(d, -Math.max(hole, 0.0 - p.z), -(p.y + 0.15)); };
    mesh(helm, [centre], 0.27, h * 0.9, COL.helmet, "helmet", "head");
    const on = (x, y, z, lift) => { const dir = V(x, y, z).normalize().applyQuaternion(hq); return onSurface(dome, H(x * 0.05, y * 0.05, z * 0.05), dir, lift); };
    for (const s of [-1, 1]) {
      mesh(ellipsoid(H(s * 0.192, -0.03, -0.03), [0.032, 0.07, 0.062], hq), [centre], 0.28, h * 0.85, COL.helmetShade, "cup" + s, "head");
      mesh(ellipsoid(H(s * 0.222, -0.03, -0.03), [0.012, 0.018, 0.018], hq), [centre], 0.28, 0.003, COL.metal, "stud", "head");
      const at = on(s * 0.32, 0.7, 0.72, 0.006), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(s * 0.3, 0.62, 0.73).normalize().applyQuaternion(hq));
      mesh(ellipsoid(at, [0.056, 0.042, 0.022], q), [at], 0.08, 0.003, "#4a2a1e", "rim" + s, "head");
      const lens = at.clone().add(V(0, 0, 0.016).applyQuaternion(q)); mesh(ellipsoid(lens, [0.04, 0.028, 0.012], q), [lens], 0.06, 0.0025, COL.lens, "lens" + s, "head", { light: true });
    }
    for (const s of [-1, 1]) wire(Array.from({ length: 9 }, (_, i) => { const a = s * (0.75 + (i / 8) * (Math.PI - 0.75)); return on(Math.sin(a), 0.72 - 0.3 * (1 - Math.cos(a)) * 0.5, Math.cos(a), 0.006); }), 0.0085, COL.webShade, "gstrap", "head");
    wire([H(-0.17, -0.08, 0.0), H(-0.11, -0.18, 0.06), H(0, -0.222, 0.085), H(0.11, -0.18, 0.06), H(0.17, -0.08, 0.0)], 0.011, COL.helmetShade, "chin", "head");
  }

  // jacket: broad shoulders, narrow waist, sleeves grown into the body
  const chestQ = j.chestQ, across = V(1, 0, 0).applyQuaternion(chestQ), frontC = V(0, 0, 1).applyQuaternion(chestQ);
  const torso0 = torsoShape(spine, [0.152, 0.122, 0.146, 0.168, 0.085], [0.116, 0.092, 0.108, 0.108, 0.062], across), hem = spine[0], hemUp = spine[1].clone().sub(spine[0]).normalize();
  const torso = (x) => Math.max(torso0(x), -((x.x - hem.x) * hemUp.x + (x.y - hem.y) * hemUp.y + (x.z - hem.z) * hemUp.z) - 0.008);
  const arms = j.arms.map((a) => { const t = tube(a.pts, [0.062, 0.044, 0.034]), cut = (x) => Math.max(t(x), (x.x - a.ha.x) * a.along.x + (x.y - a.ha.y) * a.along.y + (x.z - a.ha.z) * a.along.z - 0.004); return { ...a, sleeve: cut, curve: t.curve }; });
  const coat = (x) => smin(smin(torso(x), arms[0].sleeve(x), 0.03), arms[1].sleeve(x), 0.03);
  mesh(coat, [...spine, ...arms.flatMap((a) => [a.sh, a.curve.getPoint(0.5), a.ha])], 0.22, h * 1.15, COL.jacket, "coat", "coat");
  arms.forEach((a, i) => { const c = tube([a.curve.getPoint(0.83), a.curve.getPoint(0.91), a.curve.getPoint(0.975)], [0.042, 0.046, 0.044]), cut = (x) => Math.max(c(x), (x.x - a.ha.x) * a.along.x + (x.y - a.ha.y) * a.along.y + (x.z - a.ha.z) * a.along.z - 0.008);
    mesh(cut, [a.curve.getPoint(0.9)], 0.09, h * 0.8, COL.fleece, "cuff" + i, "arm" + i); });

  // things that lie on the jacket are drawn flat (x across, y as in the 2D drawing) and wrapped onto it from front or back
  const samples = torso0.curve.getPoints(80);
  const onChest = (x2, y2, lift, side = 1) => {
    const y = base.y + (-y2 - 238) * U, s = samples.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a)), q = V(s.x, y, s.z).addScaledVector(across, x2 * U);
    for (let k = 0; k < 120 && coat(q) < lift; k++) q.addScaledVector(frontC, 0.0018 * side);
    return q;
  };
  const decal = (flat, colour, name, lift, side = 1) => {
    let tris = THREE.ShapeUtils.triangulateShape(flat, []).map((t) => t.map((i) => flat[i]));
    const mid = (p, q) => new THREE.Vector2((p.x + q.x) / 2, (p.y + q.y) / 2);
    const cut = ([a, b, c]) => { const l = [a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)], m = Math.max(...l); if (m < 4) return [[a, b, c]]; const k = l.indexOf(m), [p, q, r] = k === 0 ? [a, b, c] : k === 1 ? [b, c, a] : [c, a, b], x = mid(p, q); return [...cut([p, x, r]), ...cut([x, q, r])]; };
    tris = tris.flatMap(cut);
    const memo = new Map(), pos = []; for (const t of tris) for (const v of t) { const key = v.x.toFixed(2) + "," + v.y.toFixed(2); if (!memo.has(key)) memo.set(key, onChest(v.x, v.y, lift, side)); const q = memo.get(key); pos.push(q.x, q.y, q.z); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
    return add(geo, colour, name, "torso", { light: true });
  };
  /** a flat band along a path of points [x, y] */
  const band = (pts, w, colour, name, lift, side) => {
    const c = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))), n = 24, L = [], R = [];
    for (let i = 0; i <= n; i++) { const p = c.getPoint(i / n), t = c.getTangent(i / n); L.push(new THREE.Vector2(p.x - (t.y * w) / 2, p.y + (t.x * w) / 2)); R.push(new THREE.Vector2(p.x + (t.y * w) / 2, p.y - (t.x * w) / 2)); }
    return decal([...L, ...R.reverse()], colour, name, lift, side);
  };
  for (const side of [1, -1]) {
    const k = side > 0 ? "F" : "B";
    band([[-31, -153], [-10, -147], [10, -147], [31, -153]], 11, COL.jacketShade, "belt" + k, 0.003, side);
    for (const s of [-1, 1]) {
      band([[s * 27, -236], [s * 24, -210], [s * 15, -186], [s * 5, -163]], 9.5, COL.web, "strap" + k + s, 0.0065 + (s > 0 ? 0.0008 : 0), side);
      band([[s * 5, -158], [s * 14, -142], [s * 24, -130], [s * 33, -122]], 9, COL.web, "legstrap" + k + s, 0.0065 + (s > 0 ? 0.0008 : 0), side);
    }
  }
  band([[0, -224], [1, -200], [0, -170], [0, -121]], 5, COL.metal, "zip", 0.0035);
  band([[-25, -184], [0, -180], [25, -184]], 7, COL.web, "cross", 0.0085);
  for (const s of [-1, 1]) {                                   // the two lift straps, still stitched flat: the proof
    const x = s * 19;
    band([[x + s, -222], [x, -194]], 11.5, COL.webShade, "lift" + s, 0.0105);
    for (const y of [-213, -207, -201]) band([[x - 3.2, y + 2], [x + 3.2, y - 1]], 1.5, COL.cream, "stitch" + s, 0.0125);
    wire(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI; return onChest(x - 9 * Math.cos(a), -195 + 14 * Math.sin(a), 0.019); }), 0.0092, COL.metal, "ring" + s, "torso", true);
  }
  const buckle = onChest(0, -160, 0.012);
  mesh(ellipsoid(buckle, [0.046, 0.046, 0.017], chestQ), [buckle], 0.06, 0.0025, COL.metal, "buckle", "torso", { at: buckle });
  const knob = buckle.clone().addScaledVector(frontC, 0.015);
  mesh(ellipsoid(knob, [0.021, 0.021, 0.01], chestQ), [knob], 0.05, 0.0025, COL.webShade, "button", "torso", { at: buckle });
  // fleece collar: two scalloped lapels that run round from the back of the neck
  const CP = (x, y, z) => V(x, y, z).applyQuaternion(chestQ).add(base);
  const LAP = [[0.018, 0.03, -0.076, 0.034], [0.062, 0.03, -0.062, 0.036], [0.092, 0.022, -0.018, 0.036], [0.106, 0.006, 0.032, 0.036], [0.128, -0.026, 0.064, 0.034], [0.096, -0.014, 0.078, 0.038], [0.092, -0.052, 0.092, 0.03], [0.058, -0.045, 0.106, 0.033], [0.043, -0.008, 0.082, 0.028]];
  for (const s of [-1, 1]) { const f = union(0.009, ...LAP.map(([x, y, z, r]) => ellipsoid(CP(s * x, y, z), [r, r * 0.78, r], chestQ))); mesh(f, [base], 0.19, h * 0.85, COL.fleece, "collar" + s, "torso"); }

  // legs, hips, boots or socks
  const seat = j.hips.clone().add(V(0, -0.025, 0));
  mesh(ellipsoid(seat, [0.112, 0.08, 0.085], j.rootQ), [seat], 0.14, h, COL.trouser, "pelvis", "torso", { at: spine[0] });
  /** a tube's rounded top cut off square at u along the leg curve */
  const square = (f, curve, u) => { const p = curve.getPoint(u), way = curve.getTangent(u); return (x) => Math.max(f(x), -((x.x - p.x) * way.x + (x.y - p.y) * way.y + (x.z - p.z) * way.z)); };
  const legs = j.legs.map((l, i) => {
    const t = tube(l.pts, [0.066, 0.058, 0.047, 0.050, 0.043, 0.032, 0.024]), part = (a, b, radii) => tube([a, (a + b) / 2, b].map((u) => t.curve.getPoint(u)), radii);
    const back = l.s === "R", leg = "leg" + i;
    const { shape, knee, side, fold } = legShape(t, l.fwd, LEG);
    const cut = t.curve.getPoint(o.socks ? 0.81 : 0.76), way = t.curve.getTangent(o.socks ? 0.81 : 0.76), trouser = (x) => Math.max(shape(x), (x.x - cut.x) * way.x + (x.y - cut.y) * way.y + (x.z - cut.z) * way.z);
    mesh(trouser, [spine[0], l.ft, knee], 0.11, h, back ? COL.trouserBack : COL.trouser, "trouser" + i, leg);
    // one short fold under the knee cap, so the knee reads from the front too
    wire(fold, 0.0023, INK, "fold" + i, leg);
    if (o.socks) {
      for (const u of [0.80, 0.832]) { const p = t.curve.getPoint(u), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), t.curve.getTangent(u)); wire(Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * 6.2832; const r = u < 0.82 ? 0.0460 : 0.0433; return V(Math.cos(a) * r, Math.sin(a) * r, 0).applyQuaternion(q).add(p); }), 0.0036, COL.sockTip, "stripe" + i, leg, true); }
      const foot = square(union(0.010, footShape(l.ft, l.fwd, true), part(0.775, 0.97, [0.0465, 0.0345, 0.026])), t.curve, 0.765);
      mesh(foot, [l.ft, t.curve.getPoint(0.78)], 0.18, h * 0.85, back ? COL.sockBack : COL.sock, "foot" + i, "shoe" + i);
      // the red toe is part of the foot, a skin over its tip (not a ball of its own)
      const cap = ellipsoid(l.ft.clone().addScaledVector(l.fwd, 0.168).add(V(0, -0.028, 0)), [0.062, 0.034, 0.044], new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), V(l.fwd.x, 0, l.fwd.z).normalize()));
      const toe = (x) => Math.max(foot(x) - 0.0012, cap(x));
      mesh(toe, [l.ft.clone().addScaledVector(l.fwd, 0.135)], 0.075, h * 0.7, COL.sockTip, "toe" + i, "shoe" + i);
    } else {
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), t.curve.getTangent(0.7).negate()), top = t.curve.getPoint(0.705);
      const fur = union(0.008, ...Array.from({ length: 9 }, (_, k) => { const a = (k / 9) * 6.2832; return ellipsoid(V(Math.cos(a) * 0.043, 0, Math.sin(a) * 0.043).applyQuaternion(q).add(top), [0.027, 0.025, 0.027], q); }));
      mesh(fur, [top], 0.1, h * 0.85, back ? COL.fleeceShade : COL.fleece, "fur" + i, leg);
      const foot = square(union(0.012, footShape(l.ft, l.fwd, false), part(0.7, 0.96, [0.056, 0.049, 0.039])), t.curve, 0.705);
      mesh(foot, [l.ft, t.curve.getPoint(0.7)], 0.2, h, back ? COL.bootBack : COL.boot, "boot" + i, "shoe" + i);
      mesh(soleShape(foot, l.ft), [l.ft.clone().addScaledVector(l.fwd, 0.06)], 0.15, h * 0.8, "#2a1610", "sole" + i, "shoe" + i);
      // the ankle strap runs round the boot like the drawn one, riding up over the instep
      const ring = strapRing(foot, l.ft, l.fwd, side);
      wire(ring.slice(0, -1), 0.0085, COL.web, "ankle" + i, "shoe" + i, true);
      const stud = ring[i ? 5 : 27].clone().addScaledVector(side, i ? 0.006 : -0.006);
      mesh(ellipsoid(stud, [0.014, 0.014, 0.014]), [stud], 0.025, 0.002, COL.metal, "stud" + i, "shoe" + i);
    }
    return { ...l, trouser: t };
  });
  // the drawing's head is big against the body: the head grows about the top of the neck
  const grow = (v, w = 1) => v.sub(end).multiplyScalar(1 + (BIG - 1) * w).add(end);
  for (const p of parts) {
    if (p.bind !== "head" && p.bind !== "hair" && p.bind !== "skin") continue;
    const at = p.geo.attributes.position, v = V();
    for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i); const k = p.bind === "skin" ? clamp((v.y - (end.y - 0.07)) / 0.08, 0, 1) : 1; grow(v, k * k * (3 - 2 * k)); at.setXYZ(i, v.x, v.y, v.z); }
  }
  const anchor = end.clone().sub(centre).applyQuaternion(inv), headScale = new THREE.Matrix4().makeTranslation(anchor).multiply(new THREE.Matrix4().makeScale(BIG, BIG, BIG)).multiply(new THREE.Matrix4().makeTranslation(anchor.clone().negate()));
  headInv.multiplyMatrices(new THREE.Matrix4().compose(centre, hq, V(1, 1, 1)), headScale).invert();
  const bigHead = (x) => head(x.clone().sub(end).divideScalar(BIG).add(end)) * BIG;
  return { parts, B: { rig, j: { ...j, arms: j.arms }, torso, arms, legs, head: bigHead, neck, spine, base, end, centre, hq, headScale } };
}
