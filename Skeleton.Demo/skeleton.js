// A full human skeleton in three.js, every bone built in code, moving inside joint limits.
// Y up, faces +Z, its left side is +X, metres. A study demo: no rig file imports it or is changed by it.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

// ------------------------------------------------------------------ limits, degrees [min, max]
export const LIMITS = {
  shFlex: [-45, 170], shAbd: [-10, 170], shRot: [-60, 80], elbow: [0, 145], twist: [-85, 85], wFlex: [-55, 65], wSide: [-25, 15], curl: [0, 90], clav: [-5, 30],
  hipFlex: [-20, 120], hipAbd: [-10, 45], hipRot: [-40, 40], knee: [0, 135], ankle: [-50, 20], toe: [-10, 60],
  spineBend: [-25, 80], spineSide: [-35, 35], spineTurn: [-45, 45], neckBend: [-60, 50], neckSide: [-40, 40], neckTurn: [-80, 80],
};
const lim = (k, v) => Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], v || 0));
const D = Math.PI / 180;

// ------------------------------------------------------------------ shapes
const BONE = new THREE.MeshStandardMaterial({ color: 0xe3cfa4, roughness: 0.65 });
const DARK = new THREE.MeshStandardMaterial({ color: 0x4a3426, roughness: 0.9 });
const CART = new THREE.MeshStandardMaterial({ color: 0xb98f63, roughness: 0.8 });
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const mesh = (parent, geo, mat = BONE) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; parent.add(m); return m; };
const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
function ball(p, at, r, sx = 1, sy = 1, sz = 1, mat) { const m = mesh(p, new THREE.SphereGeometry(r, 16, 12), mat); m.position.copy(at); m.scale.set(sx, sy, sz); return m; }
/** a long bone from a to b: knobbed ends, a thinner shaft */
function longBone(p, a, b, r, end = 1.7) {
  const dir = b.clone().sub(a), len = dir.length(), pts = [];
  for (let i = 0; i <= 12; i++) { const u = i / 12, k = 1 + (end - 1) * Math.pow(Math.abs(u - 0.5) * 2, 4); pts.push(new THREE.Vector2(r * k * (i === 0 || i === 12 ? 0.6 : 1), (u - 0.5) * len)); }
  const m = mesh(p, new THREE.LatheGeometry(pts, 14));
  m.position.copy(a).addScaledVector(dir, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize()); return m;
}
const tube = (p, pts, r, mat) => mesh(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 7, false), mat);

/** n vertebrae stacked up a spine joint of height h; z0 is how far behind the joint line they sit */
function vertebrae(p, n, h, w, z0 = -0.025) {
  for (let i = 0; i < n; i++) {
    const y = (i + 0.5) * h / n, s = 1 - i * 0.025;
    mesh(p, new THREE.CylinderGeometry(w * s, w * s, h / n * 0.68, 14)).position.set(0, y, z0);
    mesh(p, new THREE.CylinderGeometry(w * s * 0.92, w * s * 0.92, h / n * 0.32, 14), CART).position.set(0, y + h / n * 0.5, z0);
    longBone(p, V(0, y, z0 - w * 0.8), V(0, y - h / n * 0.5, z0 - w * 2.1), w * 0.22, 1.3);
    longBone(p, V(-w * 1.7, y, z0 - w * 0.5), V(w * 1.7, y, z0 - w * 0.5), w * 0.18, 1.5);
  }
}
/** one rib each side, from the backbone round to the front. reach: how close to the breastbone it ends */
function ribs(p, y, wide, deep, drop, reach) {
  for (const s of [1, -1]) {
    const pts = [V(s * 0.016, y, -0.045), V(s * wide * 0.72, y - drop * 0.2, -0.06), V(s * wide, y - drop * 0.55, 0.005), V(s * wide * 0.8, y - drop * 0.9, deep * 0.72)];
    if (reach > 0) pts.push(V(s * (0.018 + (1 - reach) * wide * 0.6), y - drop, deep));
    tube(p, pts, 0.0058);
  }
}

// ------------------------------------------------------------------ the skeleton
export function buildSkeleton() {
  const root = new THREE.Group(), hips = group(root, 0, 0.95, 0);
  // pelvis
  for (const s of [1, -1]) {
    const wing = new THREE.Shape(); wing.moveTo(0, 0); wing.bezierCurveTo(0.03, 0.09, 0.1, 0.12, 0.13, 0.075); wing.bezierCurveTo(0.14, 0.03, 0.1, 0, 0.09, -0.02); wing.lineTo(0, -0.02);
    const w = mesh(hips, new THREE.ExtrudeGeometry(wing, { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006 }));
    w.position.set(s * 0.015, 0.0, -0.045); w.rotation.y = s > 0 ? -0.45 : Math.PI + 0.45;
    tube(hips, [V(s * 0.09, -0.01, -0.02), V(s * 0.07, -0.07, -0.01), V(s * 0.035, -0.085, 0.025), V(s * 0.008, -0.045, 0.055)], 0.011);
    tube(hips, [V(s * 0.1, 0.015, 0.0), V(s * 0.05, -0.025, 0.045), V(s * 0.008, -0.045, 0.055)], 0.01);
    ball(hips, V(s * 0.09, -0.02, 0), 0.028);
  }
  const sacrum = mesh(hips, new THREE.ConeGeometry(0.042, 0.11, 4)); sacrum.position.set(0, 0.0, -0.055); sacrum.rotation.set(Math.PI, Math.PI / 4, 0); sacrum.scale.z = 0.45;

  // spine: 4 joints above the pelvis, then 3 in the neck
  const spine1 = group(hips, 0, 0.045, -0.02); vertebrae(spine1, 3, 0.1, 0.027);
  const spine2 = group(spine1, 0, 0.1, 0); vertebrae(spine2, 4, 0.11, 0.025);
  const chest1 = group(spine2, 0, 0.11, 0); vertebrae(chest1, 5, 0.12, 0.022, -0.03);
  const chest2 = group(chest1, 0, 0.12, 0); vertebrae(chest2, 5, 0.12, 0.019, -0.03);
  ribs(spine2, 0.095, 0.115, 0.075, 0.07, 0); ribs(spine2, 0.06, 0.105, 0.045, 0.055, 0);
  [[0.108, 0.135, 0.085, 0.09, 0.5], [0.082, 0.142, 0.095, 0.085, 0.65], [0.056, 0.145, 0.1, 0.08, 0.85], [0.03, 0.143, 0.1, 0.072, 1], [0.004, 0.138, 0.098, 0.065, 1]].forEach((r) => ribs(chest1, ...r));
  [[0.1, 0.07, 0.055, 0.035, 1], [0.074, 0.1, 0.075, 0.048, 1], [0.046, 0.118, 0.085, 0.052, 1], [0.018, 0.13, 0.092, 0.06, 1]].forEach((r) => ribs(chest2, ...r));
  longBone(chest2, V(0, 0.075, 0.085), V(0, -0.115, 0.102), 0.013, 1.5);

  const neck1 = group(chest2, 0, 0.12, -0.012); vertebrae(neck1, 2, 0.032, 0.016, -0.012);
  const neck2 = group(neck1, 0, 0.032, 0.004); vertebrae(neck2, 3, 0.045, 0.015, -0.012);
  const neck3 = group(neck2, 0, 0.045, 0.004); vertebrae(neck3, 2, 0.03, 0.015, -0.012);
  const head = group(neck3, 0, 0.03, 0.004);
  ball(head, V(0, 0.095, 0.0), 0.082, 0.92, 0.95, 1.1);
  ball(head, V(0, 0.048, 0.052), 0.05, 1.05, 0.9, 0.8);
  for (const s of [1, -1]) { ball(head, V(s * 0.03, 0.073, 0.081), 0.02, 1, 0.92, 0.6, DARK); tube(head, [V(s * 0.065, 0.07, 0.02), V(s * 0.06, 0.04, 0.07), V(s * 0.032, 0.045, 0.085)], 0.008); }
  const nose = mesh(head, new THREE.ConeGeometry(0.011, 0.026, 3), DARK); nose.position.set(0, 0.044, 0.093);
  const jaw = group(head, 0, 0.045, 0.0);
  tube(jaw, [V(0.058, 0.025, -0.004), V(0.052, -0.02, 0.022), V(0.026, -0.036, 0.074), V(0, -0.038, 0.084), V(-0.026, -0.036, 0.074), V(-0.052, -0.02, 0.022), V(-0.058, 0.025, -0.004)], 0.0105);
  for (let i = -4; i <= 4; i++) { const x = i * 0.0072, z = 0.087 - i * i * 0.0011; mesh(head, new THREE.BoxGeometry(0.0062, 0.012, 0.005)).position.set(x, 0.022, z); mesh(jaw, new THREE.BoxGeometry(0.006, 0.011, 0.005)).position.set(x, -0.026, z - 0.004); }

  const J = { root, hips, spine: [spine1, spine2, chest1, chest2], neck: [neck1, neck2, neck3], head, arm: {}, leg: {}, slices: [], contacts: [] };

  for (const [side, s] of [["L", 1], ["R", -1]]) {
    // ---------------- shoulder girdle and arm
    const clav = group(chest2, s * 0.02, 0.07, 0.06);
    tube(clav, [V(0, 0, 0.015), V(s * 0.055, 0.012, 0.022), V(s * 0.11, 0.022, -0.045), V(s * 0.155, 0.028, -0.055)], 0.0085);
    const blade = new THREE.Shape(); blade.moveTo(0, 0); blade.lineTo(s * 0.085, 0.012); blade.lineTo(s * 0.012, -0.125); blade.lineTo(0, 0);
    const bm = mesh(clav, new THREE.ExtrudeGeometry(blade, { depth: 0.006, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.004 })); bm.position.set(s * 0.058, 0.012, -0.155);
    longBone(clav, V(s * 0.07, -0.005, -0.157), V(s * 0.158, 0.028, -0.06), 0.007, 1.4);
    const arm = group(clav, s * 0.165, 0.002, -0.06); arm.rotation.order = "ZXY";
    ball(arm, V(), 0.025);
    longBone(arm, V(0, 0, 0), V(0, -0.305, 0), 0.0125, 1.8);
    const elbow = group(arm, 0, -0.305, 0);
    ball(elbow, V(0, 0, -0.016), 0.014);
    longBone(elbow, V(-s * 0.008, 0.008, -0.008), V(-s * 0.002, -0.25, -0.016), 0.0085, 1.6);      // ulna: stays with the elbow
    // the turning axis runs from the head of the radius to the head of the ulna; the radius and hand ride on it
    const top = V(s * 0.008, -0.012, 0.008), end = V(-s * 0.002, -0.25, -0.016), axis = end.clone().sub(top).normalize();
    const roller = group(elbow, top.x, top.y, top.z);
    const rel = (v) => v.clone().sub(top);
    longBone(roller, rel(V(s * 0.008, -0.012, 0.008)), rel(V(0, -0.25, 0.018)), 0.0085, 1.9);     // radius
    const wrist = group(roller, ...rel(V(0, -0.258, 0.002)).toArray()); wrist.rotation.order = "XZY";
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) ball(wrist, V(0, -0.008 - r * 0.014, 0.021 - c * 0.014), 0.0085);
    const fingers = [];
    [[0.027, 0.064, 0.04, 0.025, 0.02], [0.009, 0.062, 0.044, 0.029, 0.022], [-0.009, 0.058, 0.041, 0.027, 0.021], [-0.026, 0.052, 0.032, 0.022, 0.019]].forEach(([z, palm, a, b, c]) => {
      const from = V(0, -0.028, z * 0.7), to = V(0, -0.028 - palm, z);
      longBone(wrist, from, to, 0.0043, 1.6);
      const chain = []; let parent = wrist, at = to;
      for (const len of [a, b, c]) { const j = group(parent, at.x, at.y, at.z); longBone(j, V(0, -0.002, 0), V(0, -len + 0.002, 0), 0.0036, 1.6); chain.push(j); parent = j; at = V(0, -len, 0); }
      fingers.push(chain);
    });
    const thumb0 = group(wrist, -s * 0.006, -0.014, 0.028); thumb0.rotation.x = -0.62;
    longBone(thumb0, V(), V(0, -0.044, 0), 0.0052, 1.6);
    const thumb1 = group(thumb0, 0, -0.044, 0); longBone(thumb1, V(), V(0, -0.03, 0), 0.0044, 1.6);
    const thumb2 = group(thumb1, 0, -0.03, 0); longBone(thumb2, V(), V(0, -0.023, 0), 0.0042, 1.5);
    J.arm[side] = { s, clav, arm, elbow, roller, axis, wrist, fingers, thumb: [thumb0, thumb1, thumb2] };

    // ---------------- leg
    const leg = group(hips, s * 0.09, -0.02, 0); leg.rotation.order = "ZXY";
    ball(leg, V(), 0.024);
    longBone(leg, V(0, 0, 0), V(s * 0.04, -0.035, -0.004), 0.014, 1.2);
    ball(leg, V(s * 0.045, -0.04, -0.006), 0.022);
    longBone(leg, V(s * 0.04, -0.035, -0.004), V(0, -0.43, 0), 0.0165, 1.9);
    ball(leg, V(0, -0.425, 0.036), 0.02, 1, 1.15, 0.6);
    const knee = group(leg, 0, -0.43, 0);
    longBone(knee, V(-s * 0.006, -0.012, 0.004), V(0, -0.4, 0), 0.015, 2);
    longBone(knee, V(s * 0.028, -0.035, -0.012), V(s * 0.022, -0.412, -0.008), 0.006, 2);
    const foot = group(knee, 0, -0.41, 0);
    ball(foot, V(0, -0.004, 0.008), 0.022, 1, 0.85, 1.2);
    longBone(foot, V(s * 0.004, -0.018, 0), V(s * 0.008, -0.038, -0.045), 0.014, 1.5);
    const toes = [];
    for (let i = 0; i < 5; i++) {
      const x = -s * 0.026 + s * i * 0.013, z = 0.11 - i * 0.008, r = i === 0 ? 0.0075 : 0.005;
      longBone(foot, V(x * 0.4, -0.015, 0.032), V(x, -0.043, z), r, 1.6);
      const t = group(foot, x, -0.043, z); longBone(t, V(), V(0, -0.003, 0.045 - i * 0.006), r * 0.85, 1.6); toes.push(t);
    }
    const mark = (p, x, y, z) => { const o = group(p, x, y, z); J.contacts.push(o); return o; };
    mark(foot, s * 0.008, -0.053, -0.052); mark(foot, -s * 0.026, -0.052, 0.11); mark(foot, s * 0.026, -0.05, 0.078); mark(toes[0], 0, -0.011, 0.045);
    J.leg[side] = { s, leg, knee, foot, toes };

    // ---------------- the study's four twist slices, shown as bands: each turns its share of the joint's turn
    const bands = (parent, from, to, r, shares, key) => shares.forEach((share, i) => {
      const u = (i + 0.5) / shares.length, g = group(parent, ...from.clone().lerp(to, u).toArray()), h = from.distanceTo(to) / shares.length * 0.82;
      const skin = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.94, h, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x4f9d8c, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.008, h, 0.008), new THREE.MeshStandardMaterial({ color: 0xd8572f })); stripe.position.set(0, 0, r);
      g.add(skin, stripe); g.visible = false; J.slices.push({ g, share, key, side });
    });
    // order in each list: from the near end of the segment to its far end
    bands(elbow, V(0, -0.02, 0), V(0, -0.25, 0), 0.036, [0.1, 0.33, 0.66, 1], "twist");
    bands(arm, V(0, -0.045, 0), V(0, -0.29, 0), 0.044, [0.9, 0.67, 0.34, 0], "shRot");
    bands(leg, V(0, -0.1, 0), V(0, -0.4, 0), 0.058, [0.9, 0.67, 0.34, 0], "hipRot");
    bands(knee, V(0, -0.04, 0), V(0, -0.38, 0), 0.043, [0, 0.33, 0.66, 1], "footRot");
  }
  return J;
}

// ------------------------------------------------------------------ posing
/** P: flat pose in degrees. Side channels end in L or R; every value is held to LIMITS */
export function pose(J, P) {
  const q = new THREE.Quaternion(), used = {};
  const g = (k, side = "") => { const v = lim(k, P[k + side]); used[k + side] = v; return v * D; };
  const sb = g("spineBend"), ss = g("spineSide"), st = g("spineTurn");
  J.spine.forEach((j, i) => j.rotation.set(sb * [0.34, 0.3, 0.2, 0.16][i], st * [0.1, 0.15, 0.35, 0.4][i], -ss * [0.3, 0.3, 0.22, 0.18][i]));
  const nb = g("neckBend"), ns = g("neckSide"), nt = g("neckTurn");
  [...J.neck, J.head].forEach((j, i) => j.rotation.set(nb * [0.2, 0.25, 0.25, 0.3][i], nt * [0.15, 0.15, 0.25, 0.45][i], -ns * [0.25, 0.3, 0.25, 0.2][i]));
  J.hips.rotation.set((P.pelvisTip || 0) * D, (P.pelvisTurn || 0) * D, 0);

  for (const side of ["L", "R"]) {
    const A = J.arm[side], s = A.s, abd = g("shAbd", side), flex = g("shFlex", side);
    // the shoulder blade and collar bone rise once the arm passes 60 degrees
    const raise = Math.max(Math.abs(abd), Math.max(0, flex)) / D;
    A.clav.rotation.set(0, 0, s * lim("clav", (P["clav" + side] || 0) + Math.max(0, raise - 60) * 0.27) * D);
    A.arm.rotation.set(-flex, s * g("shRot", side), s * (abd + 8 * D) - A.clav.rotation.z);
    A.elbow.rotation.x = -g("elbow", side);
    A.roller.quaternion.copy(q.setFromAxisAngle(A.axis, -s * g("twist", side)));
    A.wrist.rotation.set(-g("wSide", side), 0, -s * g("wFlex", side));
    const curl = g("curl", side);
    A.fingers.forEach((chain, i) => { const c = curl * (1 + (i - 1.5) * 0.05); chain[0].rotation.z = -s * c; chain[1].rotation.z = -s * c * 1.1; chain[2].rotation.z = -s * c * 0.72; });
    A.thumb[0].rotation.z = -s * curl * 0.45; A.thumb[1].rotation.set(curl * 0.25, 0, -s * curl * 0.5); A.thumb[2].rotation.z = -s * curl * 0.6;

    const G = J.leg[side];
    G.leg.rotation.set(-g("hipFlex", side), G.s * g("hipRot", side), G.s * g("hipAbd", side));
    G.knee.rotation.x = g("knee", side);
    G.foot.rotation.set(-g("ankle", side), G.s * (P["footRot" + side] || 0) * D, 0);
    const toe = g("toe", side); G.toes.forEach((t) => (t.rotation.x = -toe));
  }
  for (const b of J.slices) {
    const v = b.key === "footRot" ? (P["footRot" + b.side] || 0) : used[b.key + b.side];
    const A = J.arm[b.side], s = A.s;
    // bands inside the turned part take the rest of the turn back; bands inside the unturned part add it
    const own = b.key === "twist" || b.key === "footRot" ? b.share : b.share - 1;
    b.g.rotation.y = (b.key === "twist" ? -s : s) * v * D * own;
  }
  // stand the figure on the floor; keep the feet where they are unless it is walking
  J.root.position.set(0, 0, 0); J.root.updateMatrixWorld(true);
  const w = V(); let low = Infinity, z = 0;
  for (const c of J.contacts) { c.getWorldPosition(w); low = Math.min(low, w.y); z += w.z / J.contacts.length; }
  J.root.position.set(0, -low, P.walk ? 0 : 0.025 - z);
  return used;
}

// ------------------------------------------------------------------ the moves
const ease = (u) => u * u * (3 - 2 * u);
/** value through [seconds, value] keys */
function k(t, ...keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, x] = keys[i - 1], [b, y] = keys[i]; return x + (y - x) * ease((t - a) / (b - a)); }
  return keys[keys.length - 1][1];
}
const both = (P, key, v) => { P[key + "L"] = v; P[key + "R"] = v; };

export const MOVES = [
  { name: "Arms", note: "Shoulder up to 170, collar bone rises with it, elbow to 145, elbows kept out", length: 12, at(t) {
    const P = {};
    both(P, "shFlex", k(t, [0, 0], [1.5, 170], [3, 0], [6, 0], [7.5, 45], [9, 45], [10, 0]));
    both(P, "shAbd", k(t, [3, 0], [4.5, 165], [6, 0], [7.5, 55], [9, 55], [10, 0]));
    both(P, "elbow", k(t, [0, 8], [6.5, 8], [7.8, 145], [9, 60], [10, 145], [11.6, 8]));
    both(P, "shRot", k(t, [6.5, 0], [8, 45], [10, 45], [11.5, 0]));
    both(P, "curl", 15); return P; } },
  { name: "Wrists and hands", note: "The radius turns round the ulna and carries the hand: 85 each way, never a full turn", length: 14, at(t) {
    const P = {};
    both(P, "elbow", k(t, [0, 8], [1, 90], [13, 90], [14, 8])); both(P, "shAbd", k(t, [0, 0], [1, 14], [13, 14], [14, 0]));
    both(P, "twist", k(t, [1, 0], [2.2, 85], [3.8, -85], [5, 0]));
    both(P, "wFlex", k(t, [5, 0], [6, 65], [7.2, -55], [8, 0]));
    both(P, "wSide", k(t, [8, 0], [8.7, 15], [9.8, -25], [10.4, 0]));
    both(P, "curl", k(t, [0, 10], [10.4, 8], [11.4, 90], [12.2, 90], [13, 5])); return P; } },
  { name: "Legs", note: "Hip, knee and ankle in turn, then a squat with the feet flat", length: 15, at(t) {
    const P = {};
    P.hipFlexR = k(t, [0, 0], [1.2, 95], [2.4, 95], [3.4, -18], [4.4, 0]); P.kneeR = k(t, [0, 0], [1.2, 95], [2, 10], [2.4, 10], [3.4, 80], [4.4, 0]);
    P.ankleR = k(t, [1.2, 0], [1.7, -45], [2.2, 18], [3, 0]); P.toeR = k(t, [2.4, 0], [3, 40], [4, 0]);
    P.hipAbdL = k(t, [4.6, 0], [5.8, 42], [7, 0]); P.hipFlexL = k(t, [7, 0], [8, 70], [9.4, 0]); P.kneeL = k(t, [7, 0], [8, 110], [9.4, 0]);
    const kn = k(t, [10, 0], [11.8, 105], [12.8, 105], [14.5, 0]), hip = kn * 0.85;
    if (t > 10) { both(P, "knee", kn); both(P, "hipFlex", hip); both(P, "ankle", Math.min(20, kn - hip)); P.pelvisTip = kn * 0.1; P.spineBend = kn * 0.25; both(P, "hipAbd", kn * 0.08); }
    both(P, "shFlex", k(t, [10, 0], [11.8, 75], [12.8, 75], [14.5, 0])); both(P, "shAbd", k(t, [0, 12], [10, 12], [11, 0])); both(P, "elbow", 12); both(P, "curl", 20); return P; } },
  { name: "Back bends", note: "The bend is shared over four spine joints: most low down, the turn mostly in the chest", length: 14, at(t) {
    const P = { spineBend: k(t, [0, 0], [1.8, 80], [3.2, 0], [4.4, -25], [5.6, 0]), spineSide: k(t, [5.6, 0], [6.8, 35], [8.4, -35], [9.6, 0]), spineTurn: k(t, [9.6, 0], [10.8, 45], [12.4, -45], [13.6, 0]) };
    // the arms hang by their own weight as the back leans
    both(P, "shFlex", Math.max(0, P.spineBend)); P.shAbdL = 16 + Math.max(0, P.spineSide); P.shAbdR = 16 + Math.max(0, -P.spineSide); both(P, "elbow", 15); both(P, "curl", 15); P.neckBend = -P.spineBend * 0.15; return P; } },
  { name: "Neck twists", note: "Turn 80 each way, nod, tilt, shared over three neck joints and the head", length: 12, at(t) {
    const P = { neckTurn: k(t, [0, 0], [1.2, 80], [3, -80], [4.2, 0]), neckBend: k(t, [4.2, 0], [5.2, 50], [6.6, -55], [7.6, 0]), neckSide: k(t, [7.6, 0], [8.4, 38], [9.8, -38], [10.8, 0]) };
    both(P, "curl", 15); both(P, "elbow", 8); return P; } },
  { name: "Limb twists", note: "Switch on the twist slices: the far slice turns fully, the near one hardly at all", length: 12, at(t) {
    const P = {};
    both(P, "shAbd", k(t, [0, 0], [1, 45], [11, 45], [12, 0])); both(P, "twist", k(t, [1, 0], [2.4, 85], [4, -85], [5, 0]));
    both(P, "shRot", k(t, [5, 0], [6, 75], [7.4, -60], [8.4, 0])); both(P, "hipRot", k(t, [8.4, 0], [9.2, 40], [10.4, -40], [11.2, 0]));
    both(P, "footRot", k(t, [1, 0], [2.4, 25], [4, -25], [5, 0])); both(P, "hipAbd", 6); both(P, "curl", 10); both(P, "elbow", 10); return P; } },
  { name: "Walk", note: "Arms swing against the legs, hips and chest turn against each other", length: 9.6, at(t) {
    const P = { walk: true }, w = t * Math.PI * 2 / 1.2;
    for (const [side, ph] of [["L", 0], ["R", Math.PI]]) {
      const a = w + ph, swing = Math.max(0, Math.cos(a));
      P["hipFlex" + side] = 4 + 24 * Math.sin(a); P["knee" + side] = 6 + 58 * swing * swing + 10 * Math.max(0, Math.sin(a - 1.9)) ;
      P["ankle" + side] = 6 * Math.sin(a + 1.4) - 8 * Math.max(0, -Math.sin(a + 0.5)); P["toe" + side] = 30 * Math.max(0, -Math.sin(a - 0.3));
      P["shFlex" + side] = -18 * Math.sin(a) + 3; P["elbow" + side] = 18 + 14 * Math.max(0, -Math.sin(a)); P["shAbd" + side] = 2; P["curl" + side] = 25;
    }
    P.pelvisTurn = -6 * Math.sin(w); P.spineTurn = 10 * Math.sin(w); P.neckTurn = -4 * Math.sin(w); P.spineBend = 4; return P; } },
];

// ------------------------------------------------------------------ the page
function page() {
  const view = document.getElementById("view");
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.shadowMap.enabled = true; view.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x3b2f47);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 30); camera.position.set(2.1, 1.38, 3.5);
  const orbit = new OrbitControls(camera, renderer.domElement); orbit.target.set(0, 1.02, 0); orbit.enableDamping = true; orbit.enablePan = false; orbit.minDistance = 0.5; orbit.maxDistance = 6;
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x4a3a60, 1.5));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.2); sun.position.set(2, 4, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -1.5, right: 1.5, top: 2.2, bottom: -1 }); sun.shadow.bias = -0.0005; scene.add(sun);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(1.3, 64), new THREE.MeshStandardMaterial({ color: 0xcdb894, roughness: 1 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.002; floor.receiveShadow = true; scene.add(floor);
  const J = buildSkeleton(); scene.add(J.root);

  let move = 0, t = 0, run = true, all = true, speed = 1, from = null, blend = 1, last = performance.now(), shown = {};
  const bar = document.getElementById("moves"), note = document.getElementById("note"), read = document.getElementById("read");
  const buttons = ["Play all", ...MOVES.map((m) => m.name)].map((name, i) => {
    const b = document.createElement("button"); b.textContent = name; bar.appendChild(b);
    b.onclick = () => { all = i === 0; start(all ? 0 : i - 1); run = true; document.getElementById("pause").textContent = "Pause"; }; return b;
  });
  function start(i) {
    from = shown; blend = 0; move = i; t = 0; note.textContent = MOVES[i].note;
    buttons.forEach((b, n) => b.classList.toggle("on", all ? n === 0 || n === i + 1 : n === i + 1));
  }
  document.getElementById("pause").onclick = (e) => { run = !run; e.target.textContent = run ? "Pause" : "Play"; };
  document.getElementById("speed").oninput = (e) => { speed = +e.target.value; };
  document.getElementById("slices").onchange = (e) => J.slices.forEach((b) => (b.g.visible = e.target.checked));
  const NAMES = { shFlex: "Shoulder forward", shAbd: "Shoulder out", elbow: "Elbow", twist: "Forearm turn", wFlex: "Wrist bend", curl: "Finger curl", hipFlex: "Hip", knee: "Knee", ankle: "Ankle", spineBend: "Back bend", spineSide: "Back side", spineTurn: "Back turn", neckTurn: "Neck turn", neckBend: "Neck nod" };

  function draw(dt) {
    if (run) { t += dt * speed; blend = Math.min(1, blend + dt * 2); if (t >= MOVES[move].length) { if (all) start((move + 1) % MOVES.length); else t = 0; } }
    const P = MOVES[move].at(t), M = {};
    for (const key of new Set([...Object.keys(P), ...Object.keys(from || {})])) { const a = (from && +from[key]) || 0, b = +P[key] || 0; M[key] = blend < 1 ? a + (b - a) * ease(blend) : b; }
    M.walk = P.walk; shown = M;
    const used = pose(J, M);
    read.textContent = Object.keys(NAMES).map((n) => { const v = used[n] ?? used[n + "R"] ?? 0; return Math.abs(v) >= 3 ? NAMES[n] + " " + Math.round(v) : null; }).filter(Boolean).join("\n");
    orbit.update(); renderer.render(scene, camera);
  }
  function size() { const w = view.clientWidth, h = view.clientHeight; renderer.setSize(w, h, true); camera.aspect = w / h; camera.fov = w / h < 0.8 ? 42 : 32; camera.updateProjectionMatrix(); }
  start(0); new ResizeObserver(() => { size(); renderer.render(scene, camera); }).observe(view); size();
  renderer.setAnimationLoop((now) => { const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; draw(dt); });
  // solid check: wrist, finger tips and elbows against the skull, rib cage and pelvis through every move
  window.check = () => {
    const w = V(), hits = {};
    const solids = [["skull", J.head, V(0, 0.085, 0.012), V(0.078, 0.095, 0.1)], ["ribs", J.spine[2], V(0, 0.07, 0.015), V(0.14, 0.15, 0.1)], ["pelvis", J.hips, V(0, 0, -0.01), V(0.14, 0.09, 0.07)]];
    MOVES.forEach((m, i) => { for (let s = 0; s < m.length; s += 0.1) {
      pose(J, m.at(s)); J.root.updateMatrixWorld(true);
      for (const side of ["L", "R"]) { const A = J.arm[side];
        for (const o of [A.wrist, A.elbow, ...A.fingers.map((c) => c[2]), A.thumb[2]]) {
          o.getWorldPosition(w);
          for (const [name, joint, c, r] of solids) { const p = joint.worldToLocal(w.clone()).sub(c).divide(r); if (p.length() < 1) { const key = m.name + " " + side + " " + name; hits[key] = Math.min(hits[key] ?? 1, +p.length().toFixed(2)); } }
        } } } });
    return JSON.stringify(hits);
  };
  // for checking stills: show move i at a given second
  window.still = (i, sec, bands) => { renderer.setAnimationLoop(null); all = false; start(i); blend = 1; t = sec; run = false; if (bands !== undefined) J.slices.forEach((b) => (b.g.visible = bands)); draw(0); };
  window.look = (x, y, z, ty = 0.88) => { camera.position.set(x, y, z); orbit.target.set(0, ty, 0); orbit.update(); renderer.render(scene, camera); };
}
page();
