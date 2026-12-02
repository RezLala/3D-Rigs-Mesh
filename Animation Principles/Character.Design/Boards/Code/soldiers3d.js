// The soldier and Gestapo officer in 3D (28 November 2026), from the approved drawing (soldiers2d.js). Alkemade's
// method (alkemade3d.js): smooth distance shapes on the Character Motion Kit skeleton, one mesh per colour, ink drawn from
// the picture, the face painted once on the front of the head. Joints, feet and knees come from the shared base,
// Code/joints3d.js. New here: the long coat (torso, sleeves and a skirt to the hem that the rig ties to the thighs and
// shins). Nose: its own edge makes the one line, no nostril is painted at any angle.
import * as THREE from "three";
import { makeRig } from "../../../../Character%20Motion%20Kit/rig_core.js";
import { joints } from "./teller3d.js";
import { INK, COL } from "./alkemade2d.js";
import { smin, ellipsoid, tube, union, onSurface, skin, footForm, kneeCurve, legShape } from "../../../Code/joints3d.js";

export const U = 0.004;
export const FOOT_DROP = 0.045;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** a value read off rows [at, value], eased between them */
const table = (rows) => (x) => { let i = 0; while (i < rows.length - 2 && x > rows[i + 1][0]) i++; const [a, p] = rows[i], [b, q] = rows[i + 1]; return p + (q - p) * smooth(a, b, x); };

export const BIND = { yaw: 0, bow: [[0, 0, 0], [0, 0, 0]], wrist: [0, 0], toe: [8, -8], sharp: true,
  bend: { "armR.x": -4, "armR.z": 46, "armL.x": -4, "armL.z": 46, "elbowR": 5, "elbowL": 5, "legL.z": 4, "legR.z": 4, "kneeL": 3, "kneeR": 3 } };

// one jackboot foot: [forward of the ankle, sole, top, half width], metres, sole and top above the floor
const BOOT_ROWS = [[-0.048, 0.020, 0.044, 0.008], [-0.042, 0.007, 0.058, 0.026], [-0.029, 0, 0.068, 0.037], [-0.006, 0, 0.074, 0.044], [0.026, 0, 0.064, 0.047], [0.058, 0.002, 0.054, 0.053], [0.092, 0, 0.056, 0.060], [0.122, 0, 0.052, 0.059], [0.148, 0.002, 0.046, 0.050], [0.165, 0.008, 0.039, 0.035], [0.175, 0.018, 0.030, 0.013]];

// ====================================================================== what each of the two brings: sizes and colours ==
export const SOLDIER = {
  name: "soldier",
  dim: { hip: 0.50, thigh: 0.232, shin: 0.222, spine: 0.31, neck: 0.08, upper: 0.185, fore: 0.175, shoulderW: 0.118, hipW: 0.070 },
  neck: { len: 0.12, drop: -0.145, back: -0.012, r: [0.060, 0.052, 0.052, 0.058] },
  colour: { coat: "#8f8c5c", coatShade: "#75734a", cuff: "#575a38", trouser: "#7b7856", boot: "#38272c", sole: "#241820", shine: "#74555c", glove: "#8a6844" },
  hand: 1.22,
  foot: { wide: 1.2, ball: [0.090, 0.015], tip: [0.165, 0.008], edge: 0.057 },
  leg: { r: [0.062, 0.056, 0.044, 0.045, 0.037, 0.030, 0.024], flesh: { blend: 0.022, cap: [0.012, [0.030, 0.034, 0.030]], calf: [0.012, [0.034, 0.050, 0.034]], fold: 0.006 }, boot: { top: 0.30, r: [0.065, 0.060, 0.049] } },
  torso: { wide: [0.136, 0.130, 0.142, 0.146, 0.072], deep: [0.102, 0.098, 0.108, 0.100, 0.058] },
  skirt: { belt: 0.59, hem: 0.30, wide: [0.134, 0.192], deep: [0.100, 0.132] },
  sleeve: { r: [0.062, 0.046, 0.036], cuff: [0.045, 0.049, 0.047] },
  face: { span: 120 },
};
export const OFFICER = {
  name: "officer",
  dim: { hip: 0.60, thigh: 0.280, shin: 0.266, spine: 0.39, neck: 0.08, upper: 0.220, fore: 0.205, shoulderW: 0.116, hipW: 0.065 },
  neck: { len: 0.095, drop: -0.200, back: -0.014, r: [0.048, 0.037, 0.036, 0.042] },
  colour: { coat: "#4d2f35", coatShade: "#38212a", cuff: "#38212a", trouser: "#38212a", boot: "#38272c", sole: "#241820", shine: "#74555c", glove: "#2f2128" },
  hand: 1.12,
  foot: { wide: 1.2, ball: [0.090, 0.015], tip: [0.165, 0.008], edge: 0.057 },
  leg: { r: [0.052, 0.046, 0.037, 0.038, 0.032, 0.027, 0.022], flesh: { blend: 0.020, cap: [0.010, [0.026, 0.030, 0.026]], calf: [0.010, [0.028, 0.046, 0.028]], fold: 0.005 }, boot: { top: 0.30, r: [0.062, 0.057, 0.048] } },
  torso: { wide: [0.120, 0.114, 0.136, 0.152, 0.066], deep: [0.086, 0.080, 0.096, 0.088, 0.048] },
  skirt: { belt: 0.69, hem: 0.20, wide: [0.118, 0.190], deep: [0.082, 0.122] },
  sleeve: { r: [0.054, 0.039, 0.030], cuff: [0.037, 0.041, 0.039] },
  face: { span: 150 },
};

// ====================================================================== the faces, painted once (2D drawing units) =======
/** soldier: eyes "sleepy" | "wide" | "shut", mouth "wavy" | "oh" | "flat". officer: eyes "doubt" | "laugh" | "calm",
 *  mouth "frown" | "laugh" | "flat". o: { eyes, mouth, look, lookY, brow (lift), tilt (one brow up) } */
export function faceTexture(spec, o = {}) {
  const S = 1024, span = spec.face.span, c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d");
  g.translate(S / 2, S / 2); g.scale(S / span, S / span); g.lineCap = "round"; g.lineJoin = "round";
  const line = (d, w, col = INK) => { g.strokeStyle = col; g.lineWidth = w; g.stroke(new Path2D(d)); };
  const oval = (x, y, rx, ry, col) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = col; g.fill(); };
  const open = (d) => { const p = new Path2D(d); g.fillStyle = COL.mouth; g.fill(p); g.strokeStyle = INK; g.lineWidth = 2.7; g.stroke(p); };
  const look = o.look || 0, lookY = o.lookY || 0, brow = o.brow || 0, tilt = o.tilt || 0;
  const eye = (x, y, rx, ry, dx, lid, r) => {
    oval(x, y, rx, ry, COL.cream); oval(x + dx + look, y + 2 + lookY, r, r, INK); oval(x + dx + look + 1.4, y + 0.5 + lookY, r * 0.3, r * 0.3, "#fff");
    if (lid > 0) { g.save(); g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.clip(); g.fillStyle = COL.skin; g.fillRect(x - rx - 2, y - ry - 2, rx * 2 + 4, ry * 2 * lid + 2); g.restore(); }
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke();
    if (lid > 0) { const ly = y - ry + ry * 2 * lid, w = rx * Math.sqrt(Math.max(0, 1 - ((ly - y) / ry) ** 2)); line(`M${x - w - 1} ${ly} L${x + w + 1} ${ly}`, 3.4); }
  };
  const blush = (x, y) => { g.globalAlpha = 0.5; oval(x, y, 8.5, 5, COL.blush); g.globalAlpha = 1; };
  g.save();
  if (spec.name === "soldier") {
    const eyes = o.eyes || "sleepy", lips = o.mouth || "wavy", wide = eyes === "wide", ginger = "#c9772f";
    for (const s of [-1, 1]) {
      if (eyes === "shut") line(`M${s * 16 - 10} 2 Q${s * 16} 9 ${s * 16 + 10} 2`, 4.2);
      else eye(s * 16, 2, 10, wide ? 13 : 11, -s, wide ? 0 : 0.42, wide ? 3.4 : 4.2);
      const up = brow + (s > 0 ? tilt : 0);
      if (wide) line(`M${s * 27} ${-16 - up} Q${s * 16} ${-23 - up} ${s * 5} ${-17 - up}`, 5, ginger);
      else line(`M${s * 27} ${-12 - up} L${s * 6} ${-13 - up}`, 5, ginger);
      blush(s * 30, 24);
      for (const [a, b] of [[31, 21], [25, 25], [34, 27]]) oval(s * a, b, 1.3, 1.3, ginger);
    }
    if (lips === "oh") open("M-7.5 38 C-7.5 26 7.5 26 7.5 38 C7.5 50 -7.5 50 -7.5 38Z");
    else if (lips === "flat") line("M-11 37 L11 37", 3.2);
    else line("M-11 37 C-4 33 2 41 11 35", 3.2);
  } else {
    const eyes = o.eyes || "doubt", lips = o.mouth || "frown", laugh = eyes === "laugh", hair = "#2b1a18";
    for (const s of [-1, 1]) {
      const x = s * 14;
      if (laugh) line(`M${x - 8} -1 Q${x} -11 ${x + 8} -1`, 3.8); else eye(x, -4, 8, 8.5, -s, eyes === "calm" ? 0.3 : 0.45, 3);
      g.globalAlpha = 0.85; line(`M${x - 7} -8 q2 -5 7 -6`, 1.6, "#fff"); g.globalAlpha = 1;
    }
    const up = brow, one = tilt;
    if (laugh) { line(`M-26 ${-22 - up} Q-15 ${-29 - up} -3 ${-22 - up}`, 3.6, hair); line(`M3 ${-22 - up} Q15 ${-29 - up} 26 ${-22 - up}`, 3.6, hair); }
    else { line(`M-26 ${-18 - up} L-4 ${-22 - up}`, 3.6, hair); line(`M4 ${-23 - up - one} Q15 ${-33 - up - one} 27 ${-24 - up - one}`, 3.6, hair); }
    line("M-13 36 Q-7 31 -1.5 33 M1.5 33 Q7 31 12 35", 3, hair);
    if (lips === "laugh") { open("M-13 41 Q0 44 12 40 C10 53 5 57 0 57 C-7 57 -11 51 -13 41Z"); g.fillStyle = COL.cream; g.fill(new Path2D("M-9 43 Q0 46 9 42 L8 46 Q0 49 -8 46Z")); }
    else if (lips === "flat") line("M-9 45 L10 45", 3);
    else line("M-9 45 C-2 43 4 43 10 47", 3);
    line("M-4 57 q4 2 8 0", 2);
  }
  g.restore();
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.userData.span = span * U; return t;
}

// ====================================================================== joints: the kit's skeleton, with his own neck ====
export function jointsFor(spec, rig, P, was) {
  const j = joints(rig, P, was), { base, chestUp, hq, headUp } = j, n = spec.neck, midUp = chestUp.clone().add(headUp).normalize();
  const end = base.clone().addScaledVector(midUp, n.len), centre = end.clone().sub(V(0, n.drop, n.back).applyQuaternion(hq));
  const neckPts = [base.clone().addScaledVector(chestUp, -0.07), base.clone().addScaledVector(chestUp, 0.045), end.clone().addScaledVector(headUp, -0.045), end];
  const legs = j.legs.map((l) => (P.sharp ? kneeCurve(rig.J, l) : l));
  // where the thighs and shins are now: the coat's skirt rides on these
  const bones = Object.fromEntries(["legR", "legL", "kneeR", "kneeL"].map((k) => [k, rig.J[k].matrixWorld.clone()]));
  return { ...j, end, centre, neckPts, legs, bones };
}

/** a rounded body along the spine, wider across than it is deep */
function torsoShape(pts, wide, deep, across) {
  const curve = new THREE.CubicBezierCurve3(...pts), n = 36, P = curve.getPoints(n);
  const at = (list, i) => { const x = (i / n) * (list.length - 1), j = Math.min(list.length - 2, Math.floor(x)), k = x - j, s = k * k * (3 - 2 * k); return list[j] + (list[j + 1] - list[j]) * (0.5 * k + 0.5 * s); };
  const R = P.map((_, i) => [at(wide, i), at(deep, i)]), d = V(), q = V();
  const f = (x) => { let best = 1e9; for (let i = 0; i < n; i++) { const a = P[i], b = P[i + 1]; d.subVectors(b, a); q.subVectors(x, a); const t = clamp(q.dot(d) / (d.lengthSq() || 1e-9)); q.addScaledVector(d, -t); const w = R[i][0] + (R[i + 1][0] - R[i][0]) * t, h = R[i][1] + (R[i + 1][1] - R[i][1]) * t, l = q.dot(across), r = Math.sqrt(Math.max(0, q.lengthSq() - l * l)), e = (Math.hypot(l / w, r / h) - 1) * Math.min(w, h); if (e < best) best = e; } return best; };
  f.curve = curve; return f;
}
/** the coat below the belt: an upright oval that flares to a flat hem */
const skirtShape = (mid, { belt, hem, wide, deep }) => {
  const top = belt + 0.04;
  return (x) => { const t = clamp((top - x.y) / (top - hem)), s = t ** 1.15, w = wide[0] + (wide[1] - wide[0]) * s, d = deep[0] + (deep[1] - deep[0]) * s, e = (Math.hypot((x.x - mid.x) / w, (x.z - mid.z) / d) - 1) * Math.min(w, d); return Math.max(e, hem - x.y, x.y - top); };
};
/** a box with round edges, turned by q */
const roundBox = (c, [a, b, d], r, q) => { const qi = q.clone().invert(), p = V(); return (x) => { p.copy(x).sub(c).applyQuaternion(qi); const X = Math.abs(p.x) - a + r, Y = Math.abs(p.y) - b + r, Z = Math.abs(p.z) - d + r; return Math.hypot(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) + Math.min(Math.max(X, Y, Z), 0) - r; }; };
/** a round rope through a list of points */
const rope = (pts, r) => { const list = pts.slice(1).map((b, i) => tube([pts[i], b], [r, r], 1)); return union(0.008, ...list); };

// ====================================================================== the heads =========================================
function soldierHead({ H, hq, local, centre, mesh, wire, ribbon }) {
  const skull = union(0.05, ellipsoid(H(0, 0.008, -0.006), [0.178, 0.186, 0.17], hq), ellipsoid(H(0, -0.085, 0.035), [0.146, 0.12, 0.125], hq));
  const nose = union(0.018, tube([H(0, -0.03, 0.138), H(0, -0.064, 0.19)], [0.012, 0.031]), ellipsoid(H(0, -0.065, 0.188), [0.042, 0.036, 0.038], hq));
  const ears = { x: 0.204, y: -0.028, z: -0.002, r: [0.040, 0.056, 0.032] };
  const dress = (head) => {
    // the steel helmet: a deep dome whose edge flares out, high over the brows and low over the neck
    const dome = ellipsoid(V(0, 0.055, -0.012), [0.2, 0.222, 0.208]), q = V();
    const edge = table([[-0.2, -0.082], [-0.1, -0.078], [-0.05, -0.01], [-0.005, 0.040], [0.06, 0.050], [0.11, 0.064], [0.25, 0.068]]);
    const helm = (x) => { const p = local(x), low = edge(p.z), s = 1 + 0.15 * smooth(low + 0.09, low, p.y); q.set(p.x / s, p.y, (p.z + 0.012) / s - 0.012); return Math.max(dome(q), low - p.y); };
    mesh(helm, [H(0, 0.08, -0.012)], 0.29, 0.0036, "#706c46", "helmet", "hat");
    const on = (a, y, lift = 0.002) => onSurface(helm, H(0, y, -0.012), V(Math.sin(a), 0, Math.cos(a)).applyQuaternion(hq), lift);
    const brim = table([[0, 0.108], [0.8, 0.088], [1.6, 0.062], [2.4, 0.01], [3.1416, -0.012]]);
    wire(Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * 6.28318 - 3.14159; return on(a, brim(Math.abs(a)), 0.0016); }), 0.0042, "#57542f", "hrim", "hat", true);
    const arc = [[-0.84, 0.14, 0.003], [-0.8, 0.168, 0.009], [-0.7, 0.2, 0.011], [-0.52, 0.226, 0.009], [-0.28, 0.24, 0.003]];   // [round, height, half width]
    ribbon([-1, 1].map((s) => new THREE.CatmullRomCurve3(arc.map(([a, y, w]) => V(a - s * w * 1.7, y + s * w * 0.8, 0))).getPoints(32).map((p) => on(p.x, p.y, 0.0012))), "#98935f", "hshine", "hat");
    for (const s of [-1, 1]) { const at = on(s * 0.95, 0.128, 0.002); mesh(ellipsoid(at, [0.012, 0.012, 0.012]), [at], 0.025, 0.002, "#57542f", "rivet", "hat"); }
    // the strap from under the helmet round the chin
    const strap = (x, y, z) => { const from = H(0, -0.03, 0); return onSurface(head, from, H(x, y, z).sub(from).normalize(), 0.0045); };
    wire([[-0.19, 0.04, 0.02], [-0.168, -0.075, 0.07], [-0.11, -0.16, 0.115], [0, -0.2, 0.12], [0.11, -0.16, 0.115], [0.168, -0.075, 0.07], [0.19, 0.04, 0.02]].map((p) => strap(...p)), 0.0048, "#4a3030", "chin", "head");
  };
  return { skull, nose, ears, dress };
}
function officerHead({ H, hq, local, centre, mesh, wire, ribbon }) {
  const skull = union(0.06, ellipsoid(H(0, 0.045, -0.008), [0.14, 0.168, 0.146], hq), ellipsoid(H(0, -0.068, 0.015), [0.118, 0.14, 0.118], hq), ellipsoid(H(0, -0.19, 0.05), [0.062, 0.062, 0.064], hq));
  const nose = union(0.016, tube([H(0, 0.03, 0.098), H(0, -0.03, 0.18), H(0, -0.082, 0.248)], [0.008, 0.019, 0.0105]), tube([H(0, -0.078, 0.232), H(0, -0.072, 0.118)], [0.012, 0.027]));
  const ears = { x: 0.15, y: -0.008, z: -0.012, r: [0.028, 0.049, 0.031] };
  const dress = (head) => {
    // black hair, short at the back and sides
    const back = table([[-0.12, -0.2], [-0.095, -0.1], [-0.06, -0.062], [-0.02, -0.048], [0.025, 0.028], [0.065, 0.062], [0.105, 0.105], [0.135, 0.2], [0.3, 0.2]]);
    const hair = (x) => { const p = local(x); return Math.max(skull(x) - 0.015, (p.z - back(p.y)) * 0.75, -0.1 - p.y); };
    mesh(hair, [H(0, 0.04, 0)], 0.22, 0.0033, "#2b1a18", "hair", "head");
    // round glasses, with the bridge and the two arms back to the ears
    const forward = V(0, 0, 1).applyQuaternion(hq), turnBack = hq.clone().invert();
    const rest = (f, x, y, lift) => onSurface(f, H(x, y, 0), forward, lift).sub(centre).applyQuaternion(turnBack).z;
    const G = (x, y) => H(x, y, rest(skull, x, y, 0.0018));                        // half sunk, so the picture inks no shadow round it
    for (const s of [-1, 1]) {
      wire(Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * 6.28318; return G(s * 0.056 + 0.046 * Math.cos(a), 0.016 + 0.046 * Math.sin(a)); }), 0.0046, INK, "glass", "head", true);
      wire([G(s * 0.102, 0.02), H(s * 0.146, 0.018, 0.045), H(s * 0.158, 0.012, -0.004)], 0.0032, INK, "spec", "head");
    }
    wire([G(-0.012, 0.024), H(0, 0.032, rest(head, 0, 0.032, 0.004)), G(0.012, 0.024)], 0.0032, INK, "bridge", "head");
    // the peaked cap: band, a crown that rises at the front, the peak, a pin (no badge)
    const y0 = 0.14, y1 = 0.208, lean = 0.11;
    const band = (x) => { const p = local(x), y = p.y - lean * p.z, e = (Math.hypot(p.x / 0.142, (p.z + 0.006) / 0.156) - 1) * 0.14; return Math.max(e, y0 - y, y - y1); };
    const top = ellipsoid(V(0, 0.28, -0.004), [0.196, 0.09, 0.192], new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -0.12));
    const crown = (x) => { const p = local(x); return Math.max(top(p), y1 - 0.012 - (p.y - lean * p.z)); };
    const visor = ellipsoid(V(0, 0.146, 0.148), [0.132, 0.011, 0.094], new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.46));
    const peak = (x) => { const p = local(x); return Math.max(visor(p), 0.085 - p.z); };
    mesh((x) => smin(crown(x), band(x), 0.012), [H(0, 0.24, 0)], 0.25, 0.0036, "#4a3a3c", "crown", "hat");
    mesh((x) => band(x) - 0.0035, [H(0, 0.17, 0)], 0.2, 0.003, "#2f2128", "capband", "hat");
    mesh(peak, [H(0, 0.13, 0.17)], 0.15, 0.0028, "#2f2128", "peak", "hat");
    const pin = onSurface(crown, H(0, 0.28, 0), V(0, 0.08, 1).normalize().applyQuaternion(hq), 0.002);
    mesh(ellipsoid(pin, [0.019, 0.019, 0.012], hq), [pin], 0.035, 0.002, COL.metal, "pin", "hat");
    const up = V(0, 1, 0).applyQuaternion(hq);
    ribbon([-1, 1].map((s) => Array.from({ length: 25 }, (_, i) => { const t = i / 12 - 1, x = t * 0.088, z = 0.2 - x * x * 2.6 + s * 0.012 * (1 - 0.75 * t * t); return onSurface(peak, H(x, 0.146 - (z - 0.148) * 0.49, z), up, 0.0012); })), "#7d535a", "pshine", "hat");
  };
  return { skull, nose, ears, dress };
}

// ====================================================================== the clothes =======================================
function soldierDress(K) {
  const { base, chestQ, coat, onChest, decal, band, wire, mesh, ring, seam, spec } = K, belt = "#4a3030", metal = COL.metal;
  seam([[1, -212], [3, -180], [0, -120], [2, -78]]);
  for (const s of [-1, 1]) band([[s * 27, -224], [s * 26, -195], [s * 23, -170], [s * 21.5, -150]], 6.5, belt, "strap" + s, 0.0065);
  ring(spec.skirt.belt, 0.022, 0.0075, belt, "belt");
  const q = (x) => chestQ.clone().premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), x * 3.2));
  const buckle = onChest(1, -147, 0.012);
  mesh(roundBox(buckle, [0.034, 0.034, 0.011], 0.006, chestQ), [buckle], 0.06, 0.0024, metal, "buckle", "cloth", { at: buckle });
  const hole = buckle.clone().add(V(0, 0, 0.012));
  mesh(ellipsoid(hole, [0.013, 0.013, 0.006]), [hole], 0.025, 0.0018, belt, "bhole", "cloth", { at: buckle });
  for (const s of [-1, 1]) {
    const x = s * 22.5, at = onChest(x, -144, 0.014), turn = q(x * U);
    mesh(roundBox(at, [0.044, 0.054, 0.022], 0.012, turn), [at], 0.09, 0.0028, "#5d4034", "pouch" + s, "cloth", { at });
    for (const dx of [-0.015, 0.015]) wire([-0.04, 0, 0.04].map((y) => V(dx, y, 0.0225).applyQuaternion(turn).add(at)), 0.0023, INK, "pline" + s, "cloth", false, { at });
  }
  for (const [i, [x, y]] of [[-11, -193], [13, -193], [-11, -171], [13, -171], [-12, -118], [15, -118]].entries()) { const at = onChest(x, y, 0.004); mesh(ellipsoid(at, [0.016, 0.016, 0.011]), [at], 0.03, 0.002, metal, "button" + i, "cloth", { at }); }
  // collar points, the knitted scarf round the neck and its one tail
  for (const s of [-1, 1]) decal([[s * 3, -214], [s * 30, -224], [s * 31, -207], [s * 10, -199]].map(([x, y]) => new THREE.Vector2(x, y)), spec.colour.cuff, "lapel" + s, 0.009);
  const loop = Array.from({ length: 19 }, (_, i) => { const a = (i / 18) * 6.28318, front = Math.max(0, Math.cos(a)); return V(Math.sin(a) * 0.080, 0.036 - 0.03 * front * front, Math.cos(a) * 0.076 + 0.008).applyQuaternion(chestQ).add(base); });
  mesh(rope(loop, 0.029), [base], 0.17, 0.0032, "#b8553c", "scarf", "cloth", { at: base });
  wire([-1.0, -0.5, 0, 0.5, 1.0].map((a) => V(Math.sin(a) * 0.080, 0.036 - 0.03 * Math.cos(a) ** 2, Math.cos(a) * 0.076 + 0.038).applyQuaternion(chestQ).add(base)), 0.0028, "#94402d", "knit", "cloth", false, { at: base });
  band([[-12, -218], [-19, -205], [-22, -192], [-20, -176]], 17, "#94402d", "tail", 0.017);
  for (const y of [-190, -182]) band([[-27, y], [-15, y + 1]], 4.4, COL.cream, "stripe" + y, 0.0195);
  // the slung rifle, behind his right shoulder
  const R = (x, y, z) => V(x * U, -y * U, z), hang = base.clone().add(V(0, -0.1, 0));
  mesh(tube([R(-61, -354, -0.235), R(-42, -252, -0.185)], [0.016, 0.019]), [R(-61, -354, -0.235), R(-42, -252, -0.185)], 0.04, 0.003, "#55484c", "gun", "back", { at: hang });
  mesh(tube([R(-43, -258, -0.188), R(-30, -170, -0.172), R(-24, -112, -0.176)], [0.024, 0.027, 0.045]), [R(-43, -258, -0.188), R(-24, -112, -0.176)], 0.07, 0.0034, "#96592f", "stock", "back", { at: hang });
  const sight = R(-57, -333, -0.224);
  mesh(roundBox(sight, [0.03, 0.007, 0.012], 0.005, new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.18)), [sight], 0.05, 0.0024, "#2f2128", "sight", "back", { at: hang });
}
function officerDress(K) {
  const { base, chestQ, onChest, decal, band, wire, mesh, ring, seam, spec } = K, shade = "#38212a", leather = spec.colour.coat, shine = "#7d535a";
  const poly = (pts, colour, name, lift) => decal(pts.map(([x, y]) => new THREE.Vector2(x, y)), colour, name, lift);
  seam([[1, -208], [4, -170], [-2, -110], [2, -54]]);
  poly([[-16, -263], [16, -263], [1, -208]], "#f3e6cf", "shirt", 0.004);
  poly([[-5, -258], [6, -258], [3, -249], [7, -220], [1, -212], [-5, -221], [-2, -249]], "#8a2f3a", "tie", 0.008);
  poly([[-13, -265], [-31, -256], [-23, -247], [-31, -240], [1, -205], [-7, -232]], leather, "lapelR", 0.011);
  poly([[15, -265], [31, -256], [23, -247], [30, -240], [1, -205], [8, -232]], leather, "lapelL", 0.0114);
  // the upright collar round the back of the neck
  const C = (x, y, z) => V(x, y, z).applyQuaternion(chestQ).add(base);
  const turn = rope([[-0.05, -0.018, 0.0], [-0.038, -0.002, -0.036], [0, 0.006, -0.048], [0.038, -0.002, -0.036], [0.05, -0.018, 0.0]].map((p) => C(...p)), 0.015);
  mesh(turn, [base], 0.12, 0.0028, leather, "collar", "cloth", { at: base });
  for (const [i, [x, y]] of [[12, -198], [13, -146], [12, -118]].entries()) { const at = onChest(x, y, 0.004); mesh(ellipsoid(at, [0.017, 0.017, 0.011]), [at], 0.03, 0.002, shine, "button" + i, "cloth", { at }); }
  ring(spec.skirt.belt, 0.022, 0.0075, shade, "belt");
  const buckle = onChest(1, -172.5, 0.012);
  mesh(roundBox(buckle, [0.038, 0.034, 0.011], 0.005, chestQ), [buckle], 0.065, 0.0024, COL.metal, "buckle", "cloth", { at: buckle });
  const hole = buckle.clone().add(V(0, 0, 0.012));
  mesh(roundBox(hole, [0.016, 0.016, 0.005], 0.003, chestQ), [hole], 0.03, 0.0018, shade, "bhole", "cloth", { at: buckle });
  for (const s of [-1, 1]) band([[s * 26, -134], [s * 11, -127]], 4.2, shade, "pocket" + s, 0.0065);
  band([[27, -232], [24, -216], [19, -198], [17, -182]], 3.2, shine, "gloss0", 0.0024);
  band([[17, -160], [19, -126], [22, -94], [24, -66]], 3.2, shine, "gloss1", 0.0024);
}

// ====================================================================== building one of them ==============================
export function figure(spec) {
  const P = BIND, rig = makeRig(spec.dim), J = rig.J, parts = [], C = spec.colour;
  for (const [c, v] of Object.entries(P.bend)) rig.setChannel(c, v);
  rig.place([0, 0, 0], P.yaw); rig.object.updateMatrixWorld(true);
  rig.setChannel("root.y", 0.046 - Math.min(J.footL.getWorldPosition(V()).y, J.footR.getWorldPosition(V()).y)); rig.object.updateMatrixWorld(true);
  const j = jointsFor(spec, rig, P), { base, spine, hq, end, centre, chestQ } = j;
  const H = (x, y, z) => V(x, y, z).applyQuaternion(hq).add(centre);
  const inv = hq.clone().invert(), lp = V(), local = (x) => lp.copy(x).sub(centre).applyQuaternion(inv);
  const add = (geo, colour, name, bind, extra = {}) => { if (!geo.attributes.sub) geo.setAttribute("sub", new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count), 1)); const p = { geo, colour, name, bind, id: parts.length + 1, ...extra }; parts.push(p); return p; };
  const box = (pts, pad) => { const b = new THREE.Box3().setFromPoints(pts); b.expandByScalar(pad); return [b.min, b.max]; };
  const mesh = (f, pts, pad, h, colour, name, bind, extra) => add(skin(f, ...box(pts, pad), h), colour, name, bind, extra);
  const h = 0.0042;
  const wire = (pts, r, colour, name, bind, closed = false, extra = {}) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), 64, r, 8, closed), colour, name, bind, { light: true, ...extra });

  /** a strip between two rows of points */
  const ribbon = ([a, b], colour, name, bind) => {
    const n = a.length, geo = new THREE.BufferGeometry(), idx = [];
    geo.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b].flatMap((p) => [p.x, p.y, p.z]), 3));
    for (let i = 0; i < n - 1; i++) idx.push(i, i + 1, n + i + 1, i, n + i + 1, n + i);
    geo.setIndex(idx); geo.computeVertexNormals(); return add(geo, colour, name, bind, { light: true });
  };
  // head, neck and ears, with the face painted on
  const tools = { H, hq, local, centre, mesh, wire, ribbon };
  const face = (spec.name === "soldier" ? soldierHead : officerHead)(tools);
  const head = union(0.015, face.skull, face.nose), neck = tube(j.neckPts, spec.neck.r), skinShape = union(0.014, head, neck);
  const tex = faceTexture(spec), headInv = new THREE.Matrix4().compose(centre, hq, V(1, 1, 1)).invert();
  { const body = skin(skinShape, ...box([centre, base.clone().addScaledVector(j.chestUp, -0.08)], 0.28), h * 0.75), at = body.attributes.position, q = V();
    body.setAttribute("sub", new THREE.Float32BufferAttribute(Float32Array.from({ length: at.count }, (_, i) => { q.fromBufferAttribute(at, i); return head(q) <= neck(q) + 0.002 ? 1 : 0; }), 1));
    add(body, COL.skin, "skin", "skin", { face: { map: tex, inv: headInv, span: tex.userData.span } }); }
  for (const s of [-1, 1]) {
    const e = face.ears, ear = ellipsoid(H(s * e.x, e.y, e.z), e.r, hq); mesh(ear, [H(s * e.x, e.y, e.z)], 0.085, h * 0.75, COL.skin, "ear" + s, "head");
    wire([[0.01, 0.01], [0.018, 0.02], [0.014, -0.004], [0, -0.008]].map(([y, z]) => onSurface(ear, H(s * (e.x + 0.002), e.y + y, e.z + z - 0.008), V(s, 0, 0.35).applyQuaternion(hq).normalize(), 0.0036)), 0.003, INK, "earline" + s, "head");
  }
  face.dress(head);

  // the long coat: torso and skirt in one, sleeves grown into the shoulders
  const across = V(1, 0, 0).applyQuaternion(chestQ), frontC = V(0, 0, 1).applyQuaternion(chestQ);
  const upper = torsoShape(spine, spec.torso.wide, spec.torso.deep, across), lower = skirtShape(j.hips, spec.skirt);
  const hemUpper = spec.skirt.belt - 0.08;
  const body = (x) => smin(Math.max(upper(x), hemUpper - x.y), lower(x), 0.024);
  const arms = j.arms.map((a) => { const t = tube(a.pts, spec.sleeve.r), cut = (x) => Math.max(t(x), (x.x - a.ha.x) * a.along.x + (x.y - a.ha.y) * a.along.y + (x.z - a.ha.z) * a.along.z - 0.004); return { ...a, sleeve: cut, curve: t.curve }; });
  const coat = (x) => smin(smin(body(x), arms[0].sleeve(x), 0.028), arms[1].sleeve(x), 0.028);
  mesh(coat, [...spine, V(spec.skirt.wide[1], spec.skirt.hem, spec.skirt.deep[1]), V(-spec.skirt.wide[1], spec.skirt.hem, -spec.skirt.deep[1]), ...arms.flatMap((a) => [a.sh, a.curve.getPoint(0.5), a.ha])], 0.1, h * 1.15, C.coat, "coat", "coat");
  arms.forEach((a, i) => { const c = tube([a.curve.getPoint(0.82), a.curve.getPoint(0.9), a.curve.getPoint(0.975)], spec.sleeve.cuff), cut = (x) => Math.max(c(x), (x.x - a.ha.x) * a.along.x + (x.y - a.ha.y) * a.along.y + (x.z - a.ha.z) * a.along.z - 0.008);
    mesh(cut, [a.curve.getPoint(0.9)], 0.1, h * 0.75, C.cuff, "cuff" + i, "arm" + i); });

  // things that lie on the coat are drawn flat (x across, y as in the 2D drawing) and wrapped onto it from the front
  const samples = upper.curve.getPoints(80);
  const middle = (y) => { if (y < samples[0].y) return V(j.hips.x, y, j.hips.z); const s = samples.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a)); return V(s.x, y, s.z); };
  const onChest = (x2, y2, lift) => { const q = middle(-y2 * U).addScaledVector(across, x2 * U); for (let k = 0; k < 160 && coat(q) < lift; k++) q.addScaledVector(frontC, 0.0018); return q; };
  const decal = (flat, colour, name, lift) => {
    let tris = THREE.ShapeUtils.triangulateShape(flat, []).map((t) => t.map((i) => flat[i]));
    const mid = (p, q) => new THREE.Vector2((p.x + q.x) / 2, (p.y + q.y) / 2);
    const cut = ([a, b, c]) => { const l = [a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)], m = Math.max(...l); if (m < 4) return [[a, b, c]]; const k = l.indexOf(m), [p, q, r] = k === 0 ? [a, b, c] : k === 1 ? [b, c, a] : [c, a, b], x = mid(p, q); return [...cut([p, x, r]), ...cut([x, q, r])]; };
    tris = tris.flatMap(cut);
    const memo = new Map(), pos = []; for (const t of tris) for (const v of t) { const key = v.x.toFixed(2) + "," + v.y.toFixed(2); if (!memo.has(key)) memo.set(key, onChest(v.x, v.y, lift)); const q = memo.get(key); pos.push(q.x, q.y, q.z); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
    return add(geo, colour, name, "cloth", { light: true });
  };
  /** a flat band along a path of points [x, y] */
  const band = (pts, w, colour, name, lift) => {
    const c = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))), n = 24, L = [], R = [];
    for (let i = 0; i <= n; i++) { const p = c.getPoint(i / n), t = c.getTangent(i / n); L.push(new THREE.Vector2(p.x - (t.y * w) / 2, p.y + (t.x * w) / 2)); R.push(new THREE.Vector2(p.x + (t.y * w) / 2, p.y - (t.x * w) / 2)); }
    return decal([...L, ...R.reverse()], colour, name, lift);
  };
  /** a belt or hem line that runs right round the coat at height y */
  const round = (y, a, lift) => onSurface(body, middle(y), V(Math.sin(a), 0, Math.cos(a)), lift);
  const ring = (y, half, lift, colour, name) => {
    const n = 96, rows = [-1, -0.5, 0, 0.5, 1], pos = [], nor = [], idx = [];
    for (const r of rows) for (let i = 0; i <= n; i++) { const a = (i / n) * 6.28318, q = round(y + r * half, a, lift); pos.push(q.x, q.y, q.z); nor.push(Math.sin(a), 0, Math.cos(a)); }
    for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n; i++) { const k = r * (n + 1) + i; idx.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); geo.setIndex(idx);
    return add(geo, colour, name, "cloth", { light: true });
  };
  /** the front opening: one ink line down the coat */
  const seam = (pts) => { const c = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))); wire(c.getPoints(40).map((p) => onChest(p.x, p.y, 0.0012)), 0.0027, INK, "open", "cloth"); };
  wire(Array.from({ length: 64 }, (_, i) => round(spec.skirt.hem + 0.022, (i / 64) * 6.28318, 0.001)), 0.0024, INK, "hem", "cloth", true);
  (spec.name === "soldier" ? soldierDress : officerDress)({ base, chestQ, coat, onChest, decal, band, wire, mesh, ring, seam, spec });

  // legs and jackboots
  const rows = BOOT_ROWS.map(([z, a, b, w]) => [z, a, b, w * spec.foot.wide]), k = spec.foot.wide;
  const FORM = { profile: rows, drop: FOOT_DROP, ankle: { at: [0.008, 0.045, 0.078], r: [0.039 * k, 0.039 * k, 0.041 * k] }, blend: 0.018 };
  /** a tube's rounded top cut off square at u along the leg curve */
  const square = (f, curve, u) => { const p = curve.getPoint(u), way = curve.getTangent(u); return (x) => Math.max(f(x), -((x.x - p.x) * way.x + (x.y - p.y) * way.y + (x.z - p.z) * way.z)); };
  const legs = j.legs.map((l, i) => {
    const t = tube(l.pts, spec.leg.r), { shape } = legShape(t, l.fwd, spec.leg.flesh), leg = "leg" + i;
    let top = 0; while (top < 0.95 && t.curve.getPoint(top).y > spec.leg.boot.top) top += 0.005;
    const cutAt = Math.min(0.95, top + 0.07), cut = t.curve.getPoint(cutAt), way = t.curve.getTangent(cutAt);
    const trouser = (x) => Math.max(shape(x), (x.x - cut.x) * way.x + (x.y - cut.y) * way.y + (x.z - cut.z) * way.z);
    mesh(trouser, [spine[0], t.curve.getPoint(0.5), cut], 0.1, h, C.trouser, "trouser" + i, leg);
    const part = tube([top, (top + 0.96) / 2, 0.96].map((u) => t.curve.getPoint(u)), spec.leg.boot.r);
    const boot = square(union(0.012, footForm(FORM, l.ft, l.fwd), part), t.curve, top + 0.006);
    mesh(boot, [l.ft, l.ft.clone().addScaledVector(l.fwd, 0.17), t.curve.getPoint(top)], 0.1, h * 0.9, C.boot, "boot" + i, "shoe" + i);
    const sole = (x) => Math.max(boot(x) - 0.0016, x.y - (l.ft.y - FOOT_DROP + 0.015));
    mesh(sole, [l.ft.clone().addScaledVector(l.fwd, 0.06)], 0.15, h * 0.8, C.sole, "sole" + i, "shoe" + i);
    const side = V(0, 1, 0).cross(l.fwd).normalize(), out = i ? 1 : -1;
    const dir = (a) => l.fwd.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)).normalize();
    wire(Array.from({ length: 9 }, (_, n) => onSurface(boot, t.curve.getPoint(top + 0.04 + (0.84 - top - 0.04) * (n / 8)), dir(out * 0.55), 0.0008)), 0.0042, C.shine, "shine" + i, "shoe" + i);
    wire(Array.from({ length: 11 }, (_, n) => { const a = (n / 10 - 0.5) * 3.6; return onSurface(boot, l.ft.clone().add(V(0, 0.05 - 0.008 * Math.cos(a), 0)), dir(a), 0.001); }), 0.0022, INK, "seam" + i, "shoe" + i);
    return { ...l, trouser: t };
  });
  const headScale = new THREE.Matrix4();
  const hipY = (J.legR.getWorldPosition(V()).y + J.legL.getWorldPosition(V()).y) / 2, kneeY = (J.kneeR.getWorldPosition(V()).y + J.kneeL.getWorldPosition(V()).y) / 2;
  return { parts, B: { rig, j, torso: body, arms, legs, head, neck, spine, base, end, centre, hq, headScale, skirt: { mid: j.hips.x, hipY, kneeY } } };
}
