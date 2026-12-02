// Three base men in 3D (2 December 2026), from the 2D sheet: A the tall thin one with a quiff,
// B the round one, always in a plain base hat, with a moustache, C the darker one with hair in one smooth piece and round glasses.
// Alkemade's method as short4.3d.js (same skeleton, joints, feet, hands): smooth distance shapes, one mesh per colour, ink
// drawn from the picture, the face painted once on the front of the head. Only sizes, colours and clothes change:
// a plain vest, trousers and short boots, bare slim arms, mitten style hands (five finger rig, fingers together).
// Faces: plain black dot eyes that move, no eyelids, no eye whites, brows yes; tiny round nose, ONE nostril
// from the side = no nostril line painted at all; soft blended blush; cartoon, not realistic. Respectful for all three.
import * as THREE from "three";
import { makeRig } from "../../../../Character%20Motion%20Kit/rig_core.js";
import { INK } from "./alkemade2d.js";
import { smin, ellipsoid, tube, union, onSurface, skin, footForm, legShape } from "../../../Code/joints3d.js";
import { BIND, FOOT_DROP, U, jointsFor } from "./soldiers3d.js";

export { BIND, FOOT_DROP, U, jointsFor };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// the plain base boot (short ankle boot): [forward of the ankle, sole, top, half width], metres
const BOOT_ROWS = [[-0.050, 0.020, 0.048, 0.010], [-0.043, 0.007, 0.064, 0.030], [-0.029, 0, 0.076, 0.041], [-0.006, 0, 0.082, 0.048], [0.026, 0, 0.074, 0.050], [0.058, 0.002, 0.064, 0.056], [0.092, 0, 0.066, 0.062], [0.122, 0, 0.064, 0.061], [0.148, 0.002, 0.056, 0.052], [0.166, 0.009, 0.045, 0.037], [0.177, 0.022, 0.033, 0.013]];
const SHARED = { vest: "#d9cdb2", vestShade: "#bfb497", trouser: "#7d6a54", boot: "#3f2e2a", sole: "#2a1d1c", blush: "#e8836f", hat: "#6c5b49", hatBand: "#3a2a22" };
const boots = (wide) => ({ wide, ball: [0.090, 0.015], tip: [0.167, 0.009], edge: 0.059 });

// ====================================================================== sizes and colours of the three =====================
export const A = {
  name: "A", title: "A: the tall thin one", k: 1,
  dim: { hip: 0.58, thigh: 0.268, shin: 0.258, spine: 0.40, neck: 0.075, upper: 0.222, fore: 0.208, shoulderW: 0.108, hipW: 0.058 },
  neck: { len: 0.030, drop: -0.188, back: -0.008, r: [0.046, 0.040, 0.040, 0.044] },
  colour: { ...SHARED, skin: "#f0c4a0", skinShade: "#e0ad88", hair: "#4a2c20", glove: "#f0c4a0" },
  head: { skull: [0.148, 0.158, 0.150], skullAt: [0, 0.012, -0.012], jaw: [0.120, 0.118, 0.118], jawAt: [0, -0.068, 0.014], ear: 0.150, noseY: -0.040 },
  hand: 1.0, foot: boots(1.0),
  leg: { r: [0.046, 0.040, 0.031, 0.032, 0.029, 0.025, 0.022], flesh: { blend: 0.020, cap: [0.008, [0.022, 0.025, 0.022]], calf: [0.008, [0.022, 0.034, 0.022]], fold: 0.004 }, boot: { top: 0.115, r: [0.042, 0.040, 0.037] } },
  torso: { wide: [0.092, 0.084, 0.102, 0.116, 0.050], deep: [0.062, 0.056, 0.066, 0.062, 0.038] },
  arm: { r: [0.031, 0.026, 0.023] }, seat: { r: [0.082, 0.062, 0.064] },
  face: { span: 150, eye: [15, -6], side: 0.105, eyeX: 15, eyeY: -6, r: 6.4, browY: -23, mouthY: 37, browW: 3.8 },
};
export const B = {
  name: "B", title: "B: the round one, always in a hat", k: 1,
  dim: { hip: 0.50, thigh: 0.240, shin: 0.230, spine: 0.37, neck: 0.050, upper: 0.190, fore: 0.178, shoulderW: 0.150, hipW: 0.082 },
  neck: { len: 0.022, drop: -0.196, back: -0.008, r: [0.072, 0.064, 0.064, 0.068] },
  colour: { ...SHARED, skin: "#d99d68", skinShade: "#c28652", hair: "#2c2018", stache: "#2a1f17", glove: "#d99d68" },
  head: { skull: [0.172, 0.172, 0.168], skullAt: [0, 0.010, -0.010], jaw: [0.152, 0.126, 0.140], jawAt: [0, -0.060, 0.010], ear: 0.170, noseY: -0.034 },
  hand: 1.26, foot: boots(1.26),
  leg: { r: [0.076, 0.068, 0.053, 0.053, 0.047, 0.039, 0.033], flesh: { blend: 0.024, cap: [0.010, [0.030, 0.034, 0.030]], calf: [0.010, [0.032, 0.048, 0.032]], fold: 0.006 }, boot: { top: 0.115, r: [0.062, 0.057, 0.050] } },
  torso: { wide: [0.168, 0.190, 0.216, 0.204, 0.095], deep: [0.128, 0.150, 0.172, 0.150, 0.075] },
  arm: { r: [0.050, 0.043, 0.036] }, seat: { r: [0.150, 0.100, 0.110] },
  face: { span: 150, eye: [17, 2], side: 0.112, eyeX: 17, eyeY: 2, r: 7.2, browY: -14, mouthY: 38, browW: 5.0 },
};
export const C = {
  name: "C", title: "C: the darker one, hair in one piece", k: 1,
  dim: { hip: 0.53, thigh: 0.250, shin: 0.240, spine: 0.385, neck: 0.070, upper: 0.208, fore: 0.194, shoulderW: 0.122, hipW: 0.064 },
  neck: { len: 0.028, drop: -0.192, back: -0.008, r: [0.052, 0.045, 0.045, 0.049] },
  colour: { ...SHARED, skin: "#8e5c3c", skinShade: "#77492c", hair: "#1c1816", glasses: "#2c1c26", glove: "#8e5c3c", blush: "#b8553c" },
  head: { skull: [0.152, 0.162, 0.154], skullAt: [0, 0.012, -0.012], jaw: [0.126, 0.122, 0.122], jawAt: [0, -0.070, 0.014], ear: 0.152, noseY: -0.040 },
  hand: 1.06, foot: boots(1.06),
  leg: { r: [0.054, 0.048, 0.038, 0.039, 0.034, 0.029, 0.025], flesh: { blend: 0.021, cap: [0.009, [0.025, 0.029, 0.025]], calf: [0.009, [0.026, 0.040, 0.026]], fold: 0.005 }, boot: { top: 0.115, r: [0.048, 0.045, 0.040] } },
  torso: { wide: [0.112, 0.102, 0.124, 0.136, 0.058], deep: [0.076, 0.068, 0.082, 0.076, 0.044] },
  arm: { r: [0.037, 0.031, 0.027] }, seat: { r: [0.094, 0.068, 0.070] },
  face: { span: 150, eye: [16, -4], side: 0.108, eyeX: 16, eyeY: -4, r: 6.6, browY: -22, mouthY: 37, browW: 4.2 },
};
// the general: B's body, face and moustache in a khaki jacket, belt and peaked cap
export const G = {
  ...B, name: "G", title: "The general", cap: true, jacketed: true,
  colour: { ...B.colour, vest: "#8a8050", vestShade: "#6f673e", jacket: "#8a8050", cuff: "#5f5835", hat: "#8a8050", hatBand: "#a8322d", peak: "#3a2a22", badge: "#e0b44c", belt: "#4a3322", buckle: "#d8b24a", stache: "#d9d3c8" },
};
export const SPECS = { A, B, C, G };
// funny cartoon proportions: the head stays big,
// the body is short and squat, arms and legs thick and stubby, hands big round mittens, big feet
const TOON = 0.70;
for (const s of Object.values(SPECS)) {
  const d = s.dim; s.dim = { ...d, hip: d.hip * TOON, thigh: d.thigh * TOON, shin: d.shin * TOON, spine: d.spine * 0.78, upper: d.upper * TOON, fore: d.fore * TOON, shoulderW: d.shoulderW * 1.05, hipW: d.hipW * 1.05 };
  s.arm = { r: s.arm.r.map((r) => r * 1.22) }; s.leg = { ...s.leg, r: s.leg.r.map((r) => r * 1.12) }; s.hand *= 1.28;
  s.foot = { ...s.foot, wide: s.foot.wide * 1.1 }; s.torso = { wide: s.torso.wide.map((w, i) => w * (i < 4 ? 1.06 : 1)), deep: s.torso.deep.map((w) => w * 1.08) };
  s.face = { ...s.face, r: s.face.r * 1.3, browW: s.face.browW * 1.25 };
}
for (const s of Object.values(SPECS)) { s.hem = s.dim.hip + (s.jacketed ? -0.075 : 0.005); s.seat = { ...s.seat, at: s.dim.hip - 0.012 }; }

// ====================================================================== the faces, painted once (2D drawing units) =======
/** returns { map, eyes, span }: mouth and blush on map, dot eyes and brows on eyes (so the eyes can turn on their own).
 *  o: { mood: calm | strain | shock | focus | glad, look (dots right +), lookY (down +), brow (lift) } */
export function faceTexture(spec, o = {}) {
  const S = 2048, span = spec.face.span, F = spec.face;
  const [c, ce] = [0, 1].map(() => { const x = document.createElement("canvas"); x.width = x.height = S; const q = x.getContext("2d"); q.translate(S / 2, S / 2); q.scale(S / span, S / span); q.scale(spec.k, spec.k); q.lineCap = "round"; q.lineJoin = "round"; return x; });
  const face = c.getContext("2d"), eyeSheet = ce.getContext("2d");
  let g = face;
  const onEyes = (fn) => (...args) => { const was = g; g = eyeSheet; fn(...args); g = was; };
  const line = (d, w, col = INK) => { g.strokeStyle = col; g.lineWidth = w; g.stroke(new Path2D(d)); };
  const oval = (x, y, rx, ry, col) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = col; g.fill(); };
  const both = (fn) => { for (const m of [-1, 1]) { g.save(); g.scale(m, 1); fn(); g.restore(); } };
  // soft blended blush: a round blob that fades to nothing at its edge
  const blob = (x, y, rx, ry, a) => { g.save(); g.translate(x, y); g.scale(rx, ry); const r = g.createRadialGradient(0, 0, 0, 0, 0, 1), hx = parseInt(spec.colour.blush.slice(1), 16), rgb = { r: hx >> 16, g: (hx >> 8) & 255, b: hx & 255 }; r.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${a})`); r.addColorStop(0.55, `rgba(${rgb.r},${rgb.g},${rgb.b},${a * 0.5})`); r.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`); g.fillStyle = r; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); };
  const look = o.look || 0, lookY = o.lookY || 0, lift = o.brow || 0, mood = o.mood || "calm";
  const dots = onEyes((r, spread = 1, dy = 0) => { if (spec.whiteEyes) { const rx = F.r * 1.2, ry = F.r * 1.42, cl2 = (v, a) => Math.max(-a, Math.min(a, v));
    for (const m of [-1, 1]) { const x = m * F.eyeX * spread, y = F.eyeY + dy; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = "#fffdf4"; g.fill(); g.strokeStyle = INK; g.lineWidth = 2.4; g.stroke();
      g.save(); g.beginPath(); g.ellipse(x, y, rx - 1, ry - 1, 0, 0, 7); g.clip(); g.fillStyle = INK; g.beginPath(); g.arc(x + cl2(look, rx * 0.45) - m * 0.6, y + cl2(lookY - 2.2, ry * 0.45), r * 0.78, 0, 7); g.fill(); g.restore(); } return; }
    for (const m of [-1, 1]) { g.fillStyle = INK; g.beginPath(); g.arc(m * F.eyeX * spread + look * 1.0, F.eyeY + dy + lookY * 1.0, r, 0, 7); g.fill(); } });
  const brows = onEyes((d, w) => { g.save(); g.translate(0, -lift); both(() => line(d, w)); g.restore(); });
  const y = F.browY, w = F.browW, ex = F.eyeX, m = F.mouthY;
  const bro = (a, b, c2, d2) => `M${ex + a} ${y + b} Q${ex + c2} ${y + d2} ${ex - a * -1} ${y}`;   // not used directly
  void bro;
  if (mood === "shock") { dots(F.r * 1.3); brows(`M${-ex - 12} ${y - 7} Q${-ex} ${y - 15} ${-ex + 12} ${y - 7}`, w); line(`M-7 ${m + 2} C-7 ${m - 8} 7 ${m - 8} 7 ${m + 2} C7 ${m + 16} -7 ${m + 16} -7 ${m + 2}Z`, 2.2); g.fillStyle = "#6a2030"; g.fill(new Path2D(`M-7 ${m + 2} C-7 ${m - 8} 7 ${m - 8} 7 ${m + 2} C7 ${m + 16} -7 ${m + 16} -7 ${m + 2}Z`)); }
  else if (mood === "strain") {
    dots(F.r * 0.95, 0.96, 1); brows(`M${-ex - 12} ${y - 5} L${-ex + 11} ${y + 5}`, w + 0.6);
    g.fillStyle = "#fffaf0"; g.fill(new Path2D(`M-16 ${m + 5} C-14 ${m - 4} -8 ${m - 8} 0 ${m - 8} C8 ${m - 8} 14 ${m - 4} 16 ${m + 5} C10 ${m + 2} 5 ${m + 1} 0 ${m + 1} C-5 ${m + 1} -10 ${m + 2} -16 ${m + 5}Z`)); line(`M-16 ${m + 5} C-14 ${m - 4} -8 ${m - 8} 0 ${m - 8} C8 ${m - 8} 14 ${m - 4} 16 ${m + 5}`, 2.4);
  } else if (mood === "focus") { dots(F.r * 0.95, 1, 1); brows(`M${-ex - 12} ${y - 2} L${-ex + 11} ${y + 3}`, w + 0.4); line(`M-9 ${m} Q0 ${m - 1} 9 ${m}`, 3.0); }
  else if (mood === "glad" && !spec.openSmile) { dots(F.r, 1, 0); brows(`M${-ex - 11} ${y + 2} Q${-ex} ${y - 6} ${-ex + 11} ${y + 1}`, w); line(`M-14 ${m - 4} Q0 ${m + 9} 14 ${m - 4}`, 3.2); }
  else if (spec.openSmile) { dots(F.r); const d = `M-11 ${m - 2} Q0 ${m + 3} 11 ${m - 2} Q9 ${m + 9} 0 ${m + 10} Q-9 ${m + 9} -11 ${m - 2}Z`; g.fillStyle = "#7a2030"; g.fill(new Path2D(d)); g.save(); g.clip(new Path2D(d)); g.fillStyle = "#e8788a"; g.beginPath(); g.ellipse(0, m + 9, 5.5, 3.2, 0, 0, 7); g.fill(); g.restore(); line(d, 2.5); }
  else { dots(F.r); brows(`M${-ex - 11} ${y + 1} Q${-ex} ${y - 4} ${-ex + 11} ${y}`, w); line(`M-14 ${m - 2} Q0 ${m + 9} 14 ${m - 2}`, 3.2); }
  if (spec.paintNose !== false) { const nx = parseInt(spec.colour.skinShade.slice(1), 16); g.save(); g.globalAlpha = 0.85; if (spec.noseOutline) { const ny = spec.head.noseY * -250 + 1; g.globalAlpha = 1; oval(0, ny, 7.4, 6.4, spec.colour.skinShade); g.beginPath(); g.ellipse(0, ny, 7.4, 6.4, 0, 0, 7); g.strokeStyle = INK; g.lineWidth = 2.2; g.stroke(); oval(-2, ny - 2, 2, 1.6, "#fbe2cf"); } else oval(0, spec.head.noseY * -250 - 1, 6.2, 5.2, spec.colour.skinShade); g.globalAlpha = 1; g.restore(); void nx; }
  blob(-30, F.eyeY + 17, 11, 7, 0.55); blob(30, F.eyeY + 17, 11, 7, 0.55);
  const [map, eyesMap] = [c, ce].map((x) => { const t = new THREE.CanvasTexture(x); t.anisotropy = 8; return t; });
  return { map, eyes: eyesMap, span: span * U };
}

// ====================================================================== shapes ============================================
function torsoShape(pts, wide, deep, across) {
  const curve = new THREE.CubicBezierCurve3(...pts), n = 36, P = curve.getPoints(n);
  const at = (list, i) => { const x = (i / n) * (list.length - 1), j = Math.min(list.length - 2, Math.floor(x)), k = x - j, s = k * k * (3 - 2 * k); return list[j] + (list[j + 1] - list[j]) * (0.5 * k + 0.5 * s); };
  const R = P.map((_, i) => [at(wide, i), at(deep, i)]), d = V(), q = V();
  const f = (x) => { let best = 1e9; for (let i = 0; i < n; i++) { const a = P[i], b = P[i + 1]; d.subVectors(b, a); q.subVectors(x, a); const t = clamp(q.dot(d) / (d.lengthSq() || 1e-9)); q.addScaledVector(d, -t); const w = R[i][0] + (R[i + 1][0] - R[i][0]) * t, h = R[i][1] + (R[i + 1][1] - R[i][1]) * t, l = q.dot(across), r = Math.sqrt(Math.max(0, q.lengthSq() - l * l)), e = (Math.hypot(l / w, r / h) - 1) * Math.min(w, h); if (e < best) best = e; } return best; };
  f.curve = curve; return f;
}
const rope = (pts, r, k = 0.008) => union(k, ...pts.slice(1).map((b, i) => tube([pts[i], b], [Array.isArray(r) ? r[i] : r, Array.isArray(r) ? r[i + 1] : r], 1)));
const smax = (a, b, k) => -smin(-a, -b, k);

// ====================================================================== building one of them ==============================
export function figure(spec) {
  const P = BIND, rig = makeRig(spec.dim), J = rig.J, parts = [], Cc = spec.colour, soft = [], thin = [];
  for (const [c, v] of Object.entries(P.bend)) rig.setChannel(c, v);
  rig.place([0, 0, 0], P.yaw); rig.object.updateMatrixWorld(true);
  rig.setChannel("root.y", 0.046 - Math.min(J.footL.getWorldPosition(V()).y, J.footR.getWorldPosition(V()).y)); rig.object.updateMatrixWorld(true);
  const j = jointsFor(spec, rig, P), { base, spine, hq, centre, chestQ } = j;
  const H = (x, y, z) => V(x, y, z).multiplyScalar(spec.k).applyQuaternion(hq).add(centre);
  const inv = hq.clone().invert(), lp = V(), local = (x) => lp.copy(x).sub(centre).applyQuaternion(inv).divideScalar(spec.k);
  const add = (geo, colour, name, bind, extra = {}) => { if (!geo.attributes.sub) geo.setAttribute("sub", new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count), 1)); const p = { geo, colour, name, bind, id: parts.length + 1, ...extra }; parts.push(p); return p; };
  const box = (pts, pad) => { const b = new THREE.Box3().setFromPoints(pts); b.expandByScalar(pad); return [b.min, b.max]; };
  const mesh = (f, pts, pad, h, colour, name, bind, extra) => add(skin(f, ...box(pts, pad), h), colour, name, bind, extra);
  const wire = (pts, r, colour, name, bind, closed = false, extra = {}) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), 64, r, 8, closed), colour, name, bind, { light: true, ...extra });
  const h = 0.0040, D = spec.head, front = new THREE.Vector3(0, 0, 1).applyQuaternion(hq);

  // ---- head and neck, the face painted on ----
  const skull = union(0.05, ellipsoid(H(...D.skullAt), D.skull, hq), ellipsoid(H(...D.jawAt), D.jaw, hq));
  const toFront = (x, y, lift = 0, from = 0.0) => onSurface(skull, H(x, y, from), front, lift);
  const nose = (() => { const p = toFront(0, D.noseY, 0), c = p.clone().addScaledVector(front, 0.001); return ellipsoid(c, [0.028, 0.026, 0.028], hq); })();
  const ears = [-1, 1].map((s) => ellipsoid(H(s * D.ear, -0.012, -0.012), [0.017, 0.036, 0.028], hq));
  const head = union(0.016, skull, nose, ...ears), neck = tube(j.neckPts, spec.neck.r), skinShape = union(0.014, head, neck);
  const tex = faceTexture(spec), headInv = new THREE.Matrix4().compose(centre, hq, V(1, 1, 1)).invert();
  { const body = skin(skinShape, ...box([centre, base.clone().addScaledVector(j.chestUp, -0.08)], 0.31), 0.0022), at = body.attributes.position, q = V();
    body.setAttribute("sub", new THREE.Float32BufferAttribute(Float32Array.from({ length: at.count }, (_, i) => { q.fromBufferAttribute(at, i); return head(q) <= neck(q) + 0.002 ? 1 : 0; }), 1));
    add(body, Cc.skin, "skin", "skin", { face: { ...tex, inv: headInv } }); }

  // hair: a shell over the skull above a hairline that rises at the front and stays clear of the ear
  const hairline = (z, front0) => -0.07 + 0.11 * smooth(-0.08, -0.03, z) + (front0 - 0.04) * smooth(0.03, 0.12, z);
  const shell = (t, front0) => (x) => { const p = local(x); return Math.max(skull(x) - t, hairline(p.z, front0) - p.y); };
  if (spec.pillbox) {   // Mae look: one piece hair with a bun at the back, a red pillbox hat with a gold button
    const cap = shell(0.024, 0.088), bun = ellipsoid(H(0, -0.075, -0.205), spec.noBun ? [0.001, 0.001, 0.001] : [0.078, 0.078, 0.078], hq);
    mesh(union(0.04, cap, bun), [H(0, 0.1, 0), H(0, -0.01, -0.22)], 0.3, 0.0032, Cc.hair, "hair", "head");
    const rr = 0.016, tilt = 0.28, box = (x) => { const w = local(x), p = V(w.x, w.y * Math.cos(tilt) - (w.z - 0.02) * Math.sin(tilt) - 0.0, (w.y - 0.19) * Math.sin(tilt) + (w.z - 0.02) * Math.cos(tilt) + 0.02 + 0.19 * 0 ), q0 = Math.hypot(p.x, p.z - 0.01) - 0.118 + rr, q1 = Math.abs(p.y - 0.205) - 0.052 + rr; return Math.hypot(Math.max(q0, 0), Math.max(q1, 0)) + Math.min(Math.max(q0, q1), 0) - rr; };
    mesh(box, [H(0, 0.2, 0)], 0.3, 0.0034, Cc.hat, "hat", "hat");
    const gold = H(0, 0.222, 0.128); mesh(ellipsoid(gold, [0.024, 0.024, 0.014], new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -0.25).premultiply(hq)), [gold], 0.06, 0.0022, Cc.badge, "button", "hat");
    soft.push(["button", "hat"]);
  } else if (spec.name === "A") {   // the quiff
    const cap = shell(0.017, 0.095), swoop = ellipsoid(H(0, 0.178, 0.066), [0.088, 0.058, 0.118], new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(1, 0, 0), V(0, 1, 0), V(0, 0, 1))).premultiply(hq));
    mesh(union(0.034, cap, (x) => Math.max(swoop(x), hairline(local(x).z, 0.095) - local(x).y - 0.03)), [H(0, 0.1, 0)], 0.3, 0.0032, Cc.hair, "hair", "head");
  } else if (spec.name === "C") {   // one smooth piece
    const cap = shell(0.024, 0.088);
    mesh(cap, [H(0, 0.1, 0)], 0.3, 0.0032, Cc.hair, "hair", "head");
  } else {   // B and the general: the plain base hat or the cap: dome and brim in one piece, a band, riding on the head so it stays on when the head turns
    if (spec.cap) {   // the peaked cap: band, a crown that flares over it, the visor, a badge
      const band = (x) => { const p = local(x), e = (Math.hypot(p.x / 0.188, (p.z + 0.010) / 0.188) - 1) * 0.16; return Math.max(e, 0.092 - p.y, p.y - 0.142); };
      const flare = ellipsoid(H(0, 0.170, 0.004), [0.214, 0.046, 0.206], hq), crown = ellipsoid(H(0, 0.138, -0.008), [0.186, 0.080, 0.186], hq);
      const top = (x) => { const p = local(x); return Math.max(union(0.022, crown, flare)(x), 0.134 - p.y); };
      mesh(top, [H(0, 0.18, 0)], 0.3, 0.0034, Cc.hat, "crown", "hat");
      mesh((x) => band(x) - 0.0035, [H(0, 0.12, -0.01)], 0.25, 0.003, Cc.hatBand, "capband", "hat");
      const visor = ellipsoid(H(0, 0.098, 0.178), [0.150, 0.012, 0.100], new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.22).premultiply(hq));
      mesh((x) => Math.max(visor(x), 0.060 - local(x).z), [H(0, 0.10, 0.22)], 0.2, 0.0027, Cc.peak, "peak", "hat");
      const pin = onSurface(band, H(0, 0.118, 0.1), V(0, 0, 1).applyQuaternion(hq), 0.008);
      mesh(ellipsoid(pin, [0.028, 0.026, 0.012], hq), [pin], 0.05, 0.0022, Cc.badge, "badge", "hat");
      soft.push(["capband", "crown"], ["badge", "capband"]);
    } else {
    const dome = ellipsoid(H(0, 0.088, -0.010), [0.194, 0.142, 0.194], hq), brim = ellipsoid(H(0, 0.094, 0.000), [0.300, 0.0125, 0.300], hq);
    const hat = (x) => { const p = local(x); return smin(Math.max(dome(x), 0.094 - p.y), brim(x), 0.012); };
    mesh(hat, [H(0, 0.18, 0)], 0.34, 0.0034, Cc.hat, "hat", "hat");
    const ring = (y, lift) => Array.from({ length: 56 }, (_, i) => { const a = (i / 56) * 6.28318; return onSurface(hat, H(0, y, -0.01), V(Math.sin(a), 0, Math.cos(a)).applyQuaternion(hq), lift); });
    wire(ring(0.130, 0.004), 0.0120, Cc.hatBand, "hband", "hat", true);
    soft.push(["hband", "hat"]); thin.push("hband");
    }
    // moustache: two full tufts above the mouth
    const half = (s) => rope([toFront(s * 0.004, -0.098, 0.010), toFront(s * 0.046, -0.105, 0.008), toFront(s * 0.088, -0.122, 0.002), toFront(s * 0.112, -0.146, -0.004)], [0.020, 0.025, 0.018, 0.008], 0.012);
    mesh(union(0.006, half(-1), half(1)), [H(0, -0.12, 0.14)], 0.12, 0.0026, Cc.stache, "stache", "head");
  }
  if (spec.name === "C") {   // round glasses: a rim round each eye on the face, a bridge, arms to the ears
    const ey = spec.face.eyeY * -0.004, ex = spec.face.eyeX * 0.004, R = 0.052;
    for (const s of [-1, 1]) {
      const rim = Array.from({ length: 30 }, (_, i) => { const a = (i / 30) * 6.28318; return toFront(s * ex + Math.cos(a) * R, ey + Math.sin(a) * R, 0.0085, 0.0); });
      wire(rim, 0.0042, Cc.glasses, "rim" + s, "head", true);
      const edge = toFront(s * (ex + R), ey, 0.006, 0.0), ear = H(s * (D.ear - 0.004), ey + 0.004, -0.030);
      wire([edge, H(s * (ex + R + 0.014), ey + 0.004, 0.040), H(s * (D.ear - 0.004), ey + 0.004, 0.0), ear], 0.0036, Cc.glasses, "arm" + s, "head");
      thin.push("arm" + s);
    }
    wire([toFront(-ex + R * 0.92, ey + 0.004, 0.0085, 0.0), toFront(0, ey + 0.012, 0.016, 0.0), toFront(ex - R * 0.92, ey + 0.004, 0.0085, 0.0)], 0.0040, Cc.glasses, "bridge", "head");
    thin.push("bridge");
  }

  // ---- the vest: the torso down to the hip, bare slim arms, trousers ----
  const across = V(1, 0, 0).applyQuaternion(chestQ);
  const upper = torsoShape(spine, spec.torso.wide, spec.torso.deep, across);
  const vest = (x) => smax(upper(x), spec.hem - x.y, 0.012);
  mesh(vest, [...spine, V(spec.torso.wide[0], spec.hem, spec.torso.deep[0]), V(-spec.torso.wide[0], spec.hem, -spec.torso.deep[0])], 0.1, h, Cc.vest, "vest", "cloth");
  const arms = j.arms.map((a, i) => {
    const t = tube(a.pts, spec.arm.r), cut = (x) => Math.max(t(x), (x.x - a.ha.x) * a.along.x + (x.y - a.ha.y) * a.along.y + (x.z - a.ha.z) * a.along.z - 0.004);
    mesh(cut, [a.sh, t.curve.getPoint(0.5), a.ha], 0.08, h * 0.8, Cc.skin, "arm" + i, "arm" + i);
    if (spec.jacketed) {   // the jacket sleeve down to a cuff above the wrist
      const sl = tube(a.pts, spec.arm.r.map((r) => r + 0.011)), at = (u) => [sl.curve.getPoint(u), sl.curve.getTangent(u)], [e, w] = at(0.84), [e2, w2] = at(0.74);
      const stop = (f, p, way) => (x) => Math.max(f(x), (x.x - p.x) * way.x + (x.y - p.y) * way.y + (x.z - p.z) * way.z);
      mesh(stop(sl, e2, w2), [a.sh, sl.curve.getPoint(0.4), e2], 0.08, h * 0.8, Cc.jacket, "sleeve" + i, "arm" + i);
      const cf = tube([sl.curve.getPoint(0.72), sl.curve.getPoint(0.85)], [spec.arm.r[2] + 0.017, spec.arm.r[2] + 0.017]);
      mesh(stop((x) => cf(x), e, w), [sl.curve.getPoint(0.8)], 0.08, h * 0.7, Cc.cuff, "cuff" + i, "arm" + i);
      soft.push(["sleeve" + i, "cuff" + i], ["sleeve" + i, "vest"]);
    }
    return { ...a, sleeve: cut, curve: t.curve };
  });
  if (spec.jacketed) {   // belt round the jacket and a buckle
    const beltY = spec.dim.hip + 0.015, ring = (x) => Math.max(Math.abs(upper(x) - 0.006) - 0.0055, Math.abs(x.y - beltY) - 0.022);
    mesh(ring, [V(0, beltY, 0)], 0.3, 0.0030, Cc.belt, "belt", "cloth");
    const bp = onSurface((x) => upper(x), V(0, beltY, 0).add(j.hips.clone().setY(0)), V(0, 0, 1).applyQuaternion(chestQ), 0.012);
    mesh(ellipsoid(bp, [0.030, 0.026, 0.010], chestQ), [bp], 0.05, 0.0022, Cc.buckle, "buckle", "cloth", { at: bp });
    soft.push(["belt", "vest"]);
  }
  const seatAt = V(j.hips.x, spec.seat.at, j.hips.z - 0.002);
  mesh(ellipsoid(seatAt, spec.seat.r), [seatAt], 0.13, h, Cc.trouser, "seat", "cloth");

  const rows = BOOT_ROWS.map(([z, a, b, w]) => [z, a, b, w * spec.foot.wide]), k = spec.foot.wide;
  const FORM = { profile: rows, drop: FOOT_DROP, ankle: { at: [0.008, 0.045, 0.078], r: [0.039 * k, 0.039 * k, 0.041 * k] }, blend: 0.018 };
  const square = (f, curve, u) => { const p = curve.getPoint(u), way = curve.getTangent(u); return (x) => Math.max(f(x), -((x.x - p.x) * way.x + (x.y - p.y) * way.y + (x.z - p.z) * way.z)); };
  const legs = j.legs.map((l, i) => {
    const t = tube(l.pts, spec.leg.r), { shape } = legShape(t, l.fwd, spec.leg.flesh), leg = "leg" + i;
    let top = 0; while (top < 0.95 && t.curve.getPoint(top).y > spec.leg.boot.top) top += 0.005;
    const cutAt = Math.min(0.95, top + 0.07), cut = t.curve.getPoint(cutAt), way = t.curve.getTangent(cutAt);
    const trouser = (x) => Math.max(shape(x), (x.x - cut.x) * way.x + (x.y - cut.y) * way.y + (x.z - cut.z) * way.z);
    mesh(trouser, [spine[0], t.curve.getPoint(0.5), cut], 0.1, h, Cc.trouser, "trouser" + i, leg);
    const part = tube([top, (top + 0.96) / 2, 0.96].map((u) => t.curve.getPoint(u)), spec.leg.boot.r);
    const boot = square(union(0.012, footForm(FORM, l.ft, l.fwd), part), t.curve, top + 0.006);
    mesh(boot, [l.ft, l.ft.clone().addScaledVector(l.fwd, 0.17), t.curve.getPoint(top)], 0.1, h * 0.85, Cc.boot, "boot" + i, "shoe" + i);
    const sole = (x) => Math.max(boot(x) - 0.0018, x.y - (l.ft.y - FOOT_DROP + 0.017));
    mesh(sole, [l.ft.clone().addScaledVector(l.fwd, 0.06)], 0.15, h * 0.75, Cc.sole, "sole" + i, "shoe" + i);
    return { ...l, trouser: t };
  });
  const headScale = new THREE.Matrix4();
  const hipY = (J.legR.getWorldPosition(V()).y + J.legL.getWorldPosition(V()).y) / 2, kneeY = (J.kneeR.getWorldPosition(V()).y + J.kneeL.getWorldPosition(V()).y) / 2;
  soft.push(["seat", "trouser0"], ["seat", "trouser1"]);
  return { parts, soft, thin, B: { rig, j, torso: vest, arms, legs, head, neck, spine, base, end: j.end, centre, hq, headScale, skirt: { mid: j.hips.x, midZ: j.hips.z, hipY, kneeY } } };
}
