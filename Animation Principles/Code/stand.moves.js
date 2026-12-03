// SAVED MOVES, TEAR IT OPEN ON THE TABLE AND TIP IT INTO THE PALM: the package stands between his hands; pinch, squeeze,
// tear, both let go, the left takes it round the middle, right palm up, tip, the contents slide out and rest.
// Named by the action: any soft package that can stand.
// (open.moves.js is the mid air version, which holds on and changes hands.)
//
//   const seq = standMoves(kit, hands, prop).tearStandingAndPour(inputs);
//   for (let f = 0; f < seq.N; f++) seq.apply(f);         // poses him, shapes the package, places the contents
//
// inputs (all optional, defaults are in STAND): yaw, mouth [x, y, z], film, height, width, thickness, give (metres),
//   length, strand (radius), count. The surface it stands on is returned as `surface` for the page to draw.
// LIMITS: only long rigid strands have falling code. Hand places and sizes are Alkemade's.
import * as THREE from "three";
import { V, D, cl, lerp, sm, turnY, MM, mean, sideOf } from "./act.kit.js";
import { handMoves, shapeNew, mix, SIZE } from "./hand.moves.js";
import { restField, slideAndFall } from "./bundle.pour.js";
import { marker } from "../Character.Design/Boards/Code/teller3d.js";

export const STAND = { yaw: -14, mouth: [-0.042, 0.84, 0.33], film: 0.004, height: 0.3, width: 0.104, thickness: 0.021, give: 0.013, length: 0.235, strand: 0.0016, count: 100 };

export function standMoves(kit, hands, prop) {
  const { T, S0, dress } = kit;
  const { band, closeOn, handDeep, handCloud, reachHands, pinchShape, tearAt } = hands;

  function tearStandingAndPour(inputs = {}) {
    const o = { ...STAND, ...inputs }, notes = {};
  const YAW = o.yaw, W = turnY(YAW), inSet = (p) => turnY(-YAW)(p);
  const set = new THREE.Group(); set.rotation.y = YAW * D; T.scene.add(set);
  const MOUTH = V(...o.mouth), PSI = -30, TIPPED = 115, FILM = o.film;
  // the bag's own space: x through its thickness (faces look to -x and +x), y up its length, z across its width
  const BH = o.height, BW = o.width, TH = o.thickness, NU = 24, NV = 60, PV = 0.9;
  const NB = (p) => turnY(PSI)(p);                                   // bag's directions -> set directions, standing
  const smooth = (a, b, x) => sm(0, 1, cl((x - a) / (b - a)));
  let state = { open: 0, pinch: null, hold: 0, limp: 0, press: null };
  const bulge = (u, v) => TH * Math.pow(Math.sin(Math.PI * cl(u, 0.001, 0.999)), 0.35) * smooth(0.0, 0.045, v) * (1 - smooth(0.8, 0.9, v));
  const mouthAt = (u, v, open) => open * sm(0.62, 0.97, v) * Math.pow(Math.sin(Math.PI * cl(u, 0.001, 0.999)), 0.8);
  /** how far face s stands out from the middle plane at u (across) v (up) */
  const half = (s, u, v) => {
    const empty = state.limp * smooth(0.66, 0.74, v);
    let h = (bulge(u, v) + 0.0006) * (1 - 0.5 * empty) + mouthAt(u, v, state.open);
    if (state.press) {
      h -= state.press(s, u, v);
      // never pressed into the spaghetti while it is still in the bag
      const z = (u - 0.5) * BW / 0.0306;
      if (state.full && v < 0.84 && Math.abs(z) < 1) h = Math.max(h, 0.0125 * Math.sqrt(1 - z * z) + 0.0019);
    }
    return h;
  };
  const point = (s, u, v, lift = 0, pinched = true) => {
    const teeth = v > 0.995 || v < 0.005 ? 0.0035 * (Math.round(u * NU) % 2) * (v > 0.5 ? 1 : -1) : 0;
    const p = V(s * (half(s, u, v) + lift), v * BH - BH / 2 + teeth, (u - 0.5) * BW * (1 - 0.1 * (state.open / 0.05) * sm(0.7, 1, v)));
    if (pinched && state.pinch && state.hold > 0) { const k = state.hold * Math.exp(-(((u - 0.3) / 0.14) ** 2) - (((v - PV) / 0.055) ** 2)); p.lerp(state.pinch[s < 0 ? 0 : 1].clone().add(V(s * lift, (v - PV) * BH * 0.4, (u - 0.3) * BW * 0.12)), k); }
    return p;
  };
  const pack = new THREE.Group(); set.add(pack);
  const grid = (colour, nu, nv, ink = true) => { const g = new THREE.PlaneGeometry(1, 1, nu, nv), m = prop(g, colour, pack); if (!ink) m.userData.mark = marker(250); return { g, m, nu, nv }; };
  const fill = (G, s, u0, u1, v0, v1, lift, pinched = true) => { const a = G.g.attributes.position;
    for (let j = 0; j <= G.nv; j++) for (let i = 0; i <= G.nu; i++) { const p = point(s, lerp(u0, u1, i / G.nu), lerp(v1, v0, j / G.nv), lift, pinched); a.setXYZ(j * (G.nu + 1) + i, p.x, p.y, p.z); }
    a.needsUpdate = true; G.g.computeVertexNormals(); G.g.computeBoundingSphere(); };
  // each face: clear-looking film, red crimped ends, a label, the spaghetti showing through it
  const faces = [-1, 1].map((s) => ({ s, out: grid("#f3e3c4", NU, NV), inside: grid("#cfc3ac", NU, NV), top: grid("#d9534f", NU, 4, false), foot: grid("#d9534f", NU, 3, false), label: grid("#2f5f9e", NU, 8, false),
    seen: Array.from({ length: 8 }, (_, k) => grid(["#e3b247", "#f2cf6a"][k % 2], 1, 30, false)) }));
  let stripes = 8;
  const shapeBag = () => faces.forEach((f) => {
    fill(f.out, f.s, 0, 1, 0, 1, 0); fill(f.inside, f.s, 0, 1, 0, 1, -0.0009);
    fill(f.top, f.s, 0, 1, 0.945, 1, 0.0007); fill(f.foot, f.s, 0, 1, 0, 0.04, 0.0007);
    fill(f.label, f.s, 0.05, 0.95, 0.54, 0.66, 0.0009);
    f.seen.forEach((G, k) => { const u = 0.17 + 0.094 * k; fill(G, f.s, u, u + 0.045, 0.06, 0.8, 0.0006); G.m.visible = k < stripes; });
  });
    // the spaghetti: 100 straight strands, longer than his hand
  const LEN = o.length, SR = o.strand, COUNT = o.count;
  if (LEN > BH - 0.04) throw new Error("stand.moves: the contents are longer than the package holds");
  const rnd = (n, k) => { const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  const geo = new THREE.CylinderGeometry(SR, SR, 1, 7);
  const strands = Array.from({ length: COUNT }, (_, n) => { const m = prop(geo, ["#f2cf6a", "#e3b247", "#fbe39a"][n % 3], set); m.userData.mark = marker(250); return m; });
  // their places in the sleeve's cross section (a sunflower spread, no two closer than a strand), the lowest first
  const slot = Array.from({ length: COUNT }, (_, n) => { const a = n * 2.399963, r = Math.sqrt((n + 0.5) / COUNT); return V(0.0125 * r * Math.cos(a), -BH / 2 + 0.016 + LEN / 2 + (rnd(n, 1) - 0.5) * 0.008, 0.029 * r * Math.sin(a)); });   // a flat bundle, 4 cm of air above it
  const lenOf = slot.map((_, n) => LEN * (1 - 0.035 * rnd(n, 9)));
  // ---- left hand's grip round the standing bag (as lid.moves.js holds the packet, here palm on the +x face)
  const local = V(0, 0.056, 0.019 + (TH + 0.006) / SIZE);
  const rz = (a) => (v) => v.clone().applyAxisAngle(V(0, 0, 1), a * D), ry = (a) => (v) => v.clone().applyAxisAngle(V(0, 1, 0), a * D);
  const gripAt = (phi, aside = 0) => { const t = (v) => ry(PSI)(rz(phi)(v)).normalize(), up = ry(PSI)(V(-Math.sin(phi * D), Math.cos(phi * D), 0)); return { goal: MOUTH.clone().addScaledVector(up, -BH / 2).add(V(0.13 * aside, 0.025 * aside, -0.02 * aside)), local, dir: t(V(-0.12, 0, 1)), palm: t(V(-1, 0, -0.12)), drop: 0 }; };
  const PALM = V(0, 0.045, 0.018);
  const OPEN = shapeNew({ joints: [[1, 2, 1], [1, 2, 1], [1, 3, 2], [2, 3, 2]], thumb: 0, thumbJoints: [0, 0], spread: 0.3 });
  const catchR = { goal: V(-0.14, 0.725, 0.262), local: PALM, dir: V(0.33, 0, 0.944).normalize(), palm: V(0, 1, 0), drop: 65 };
  const waitR = { ...catchR, goal: catchR.goal.clone().add(V(-0.075, -0.03, 0)) };
  const pose = (right, left, look = 0) => reachHands(() => ({ ...S0({ "head.x": 13 - 3 * look, "head.y": -6 * (1 - look) }, YAW), drop: [right.drop, left.drop] }), [right, left].map((h) => ({ goal: W(h.goal), local: h.local, dir: W(h.dir), palm: W(h.palm) })));
  const handPoint = (frame, p) => inSet(p.clone().multiplyScalar(SIZE).applyMatrix4(frame.H));
  /** a hand frame as a rigid matrix in set space */
  const frameM = (frame) => { const o = handPoint(frame, V()), x = inSet(V().setFromMatrixColumn(frame.H, 0)).normalize(), y = inSet(V().setFromMatrixColumn(frame.H, 1)); y.addScaledVector(x, -y.dot(x)).normalize(); return new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)).setPosition(o); };
  // standing on the table, upright, under the place lid.moves.js pours from
  const probe = pose(catchR, gripAt(0));
  const c0 = handPoint(probe.frames[1], local), q0 = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), PSI * D);
  const tableTop = c0.y - BH / 2 - 0.004; 
  const M0 = new THREE.Matrix4().compose(c0, q0, V(1, 1, 1));
  const offset = frameM(probe.frames[1]).invert().multiply(M0);         // the bag in the left hand, found at the grip, then rigid
  const inBag = (P, w) => inSet(w).sub(P.c).applyQuaternion(P.qi);
  const standing = { c: c0, q: q0, qi: q0.clone().invert(), axis: V(0, 1, 0) };
  const sdLocal = (l) => { const u = l.z / BW + 0.5, v = l.y / BH + 0.5; if (u < 0 || u > 1 || v < 0 || v > 1) return Math.hypot(Math.max(Math.abs(l.z) - BW / 2, 0), Math.max(Math.abs(l.y) - BH / 2, 0), Math.max(Math.abs(l.x) - 0.002, 0)); return Math.abs(l.x) - half(Math.sign(l.x) || 1, u, v); };
  const solid = (P) => (q) => sdLocal(inBag(P, q));
  const held = closeOn(1, probe.frames[1], shapeNew({ thumb: 0.15, spread: 0.12, cup: 0.35 }), solid(standing), { soft: 0.002 });
  // the film gives wherever a finger or palm presses it (13 mm at most); worked out each frame for the bag as it is then
  const GIVE = o.give;
  let givenMost = 0;
  const pressFrom = (P, frames, shapes) => {
    state.press = null;
    const cell = new Map(), key = (s, u, v) => (s > 0 ? 100000 : 0) + Math.round(v * NV) * 100 + Math.round(u * NU);
    for (const i of [0, 1]) for (const w of handCloud(i, frames[i], shapes[i])) { const l = inBag(P, w), u = l.z / BW + 0.5, v = l.y / BH + 0.5; if (u < 0 || u > 1 || v < 0 || v > 1) continue; const s = Math.sign(l.x) || 1, d = half(s, u, v) - Math.abs(l.x); if (d <= 0 || d > GIVE) continue;
      givenMost = Math.max(givenMost, d);
      for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const k = key(s, u + b / NU, v + a / NV), x = (d + 0.0004) * Math.exp(-(Math.max(0, Math.hypot(a, b) - 1.5) ** 2)); cell.set(k, Math.max(cell.get(k) || 0, x)); } }
    return (s, u, v) => cell.get(key(s, u, v)) || 0;
  };
  // ---- the two pinches of tear.moves.js, one on each face
  const grip = [0, 1].map((i) => pinchShape(i, FILM));
  notes["right and left pinch, tip centres apart (mm, 31 = touching)"] = grip.map((g) => MM(g.apart));
  const foldAt = (i, spread, y = 0) => V(sideOf(i) * spread, (PV - 0.5) * BH + y, (0.3 - 0.5) * BW);
  const worldFold = (f) => NB(f).add(c0);
  const turned = [0, 1].map((i) => {
    const s = sideOf(i), tipA = band(i, grip[i].s, 5, 0.043, 0.06), tipB = band(i, grip[i].s, 1, 0.8, 1);
    state = { open: 0, pinch: null, hold: 0, limp: 0, press: null };
    const faceSd = (q) => { const l = inBag(standing, q), u = l.z / BW + 0.5, v = l.y / BH + 0.5; return u < 0 || u > 1 || v < 0 || v > 1 ? 1 : s * l.x - half(s, u, v); };
    let best = null;
    for (const yawIn of [0.1, 0.35, 0.65, 1]) for (const dy of [-0.6, -0.35, -0.1, 0.15]) for (const roll of [-60, -35, -10, 15, 40, 65]) {
      const dir = NB(V(-s * yawIn, dy, 1).normalize()), palm = NB(V(-s, 0, 0)).applyAxisAngle(dir, roll * D); palm.addScaledVector(dir, -palm.dot(dir)).normalize();
      const aim = { goal: worldFold(foldAt(i, 0.046)), local: grip[i].mid, dir, palm, drop: 0 };
      const r = i ? pose(catchR, aim) : pose(aim, gripAt(0));
      const axis = handPoint(r.frames[i], tipA.clone().divideScalar(SIZE)).sub(handPoint(r.frames[i], tipB.clone().divideScalar(SIZE))).normalize();
      const deep = handDeep(i, r.frames[i], grip[i].s, faceSd);
      const cost = deep + r.miss[i] + (1 - Math.abs(axis.dot(NB(V(1, 0, 0))))) * 0.012;
      if (!best || cost < best.cost) best = { cost, dir, palm, deep };
    }
    return best;
  });
  // ---- timing, in frames
  const TEAR = 33, TIP0 = 52, FALL0 = 64, AWAY = 93, N = 108, TEARN = 39;
  const tear = (f) => tearAt(Math.min(f, TEAR) / TEARN);
  const spreadAt = (f) => { const t = tear(f); return 0.046 + 0.012 * t.strain - 0.007 * t.squeeze + t.open; };
  const foldNow = (i, f) => { const t = tear(f); return foldAt(i, spreadAt(f), -0.004 * t.squeeze + 0.006 * smooth(0.48, 0.54, Math.min(f, TEAR) / TEARN)); };
  const mouthOpen = (f) => f <= TEAR ? tear(f).open : lerp(tear(TEAR).open, 0.027, smooth(TEAR, TEAR + 9, f));
  const pinchPose = (i, f) => ({ goal: worldFold(foldNow(i, f)), local: grip[i].mid, dir: turned[i].dir, palm: turned[i].palm.clone().add(V(0, -0.3 * smooth(0.48, 0.54, Math.min(f, TEAR) / TEARN), 0)).normalize(), drop: 0 });
  const mixPose = (a, b, k) => ({ goal: a.goal.clone().lerp(b.goal, k), local: a.local.clone().lerp(b.local, k), dir: a.dir.clone().lerp(b.dir, k).normalize(), palm: a.palm.clone().lerp(b.palm, k).normalize(), drop: lerp(a.drop, b.drop, k) });
  const along = (seq, f) => { let i = 1; while (i < seq.length - 1 && f > seq[i][0]) i++; const [a, p] = seq[i - 1], [b, q] = seq[i]; return mixPose(p, q, sm(0, 1, cl((f - a) / (b - a)))); };
  const outOf = (h, i, d, y = 0) => ({ ...h, goal: h.goal.clone().add(NB(V(sideOf(i) * d, 0, 0))).add(V(0, y, 0)) });
  // tip: a small wind up back, then over; it stays over while the bundle runs out, then the empty bag is taken aside
  const phiAt = (f) => (-4 * smooth(TIP0, TIP0 + 4, f) * (1 - smooth(TIP0 + 4, TIP0 + 8, f)) + TIPPED * smooth(TIP0 + 3, FALL0, f)) * (1 - 0.8 * smooth(AWAY, N - 3, f));
  const rightAt = (f) => f <= TEAR ? pinchPose(0, f) : along([[TEAR, pinchPose(0, TEAR)], [TEAR + 4, outOf(pinchPose(0, TEAR), 0, 0.022, 0.008)], [TEAR + 12, waitR], [TIP0 + 2, waitR], [TIP0 + 10, catchR], [N, catchR]], f);
  const leftAt = (f) => f <= TEAR ? pinchPose(1, f) : f < TIP0 ? along([[TEAR, pinchPose(1, TEAR)], [TEAR + 4, outOf(pinchPose(1, TEAR), 1, 0.022, 0.012)], [TEAR + 11, outOf(gripAt(0), 1, 0.05)], [TIP0 - 1, gripAt(0)]], f) : gripAt(phiAt(f), smooth(AWAY, N - 3, f));
  const loose = (i) => mix(grip[i].s, OPEN, 0.45);
  const shapes = (f) => {
    const r = f <= TEAR ? grip[0].s : f < TEAR + 6 ? mix(grip[0].s, loose(0), smooth(TEAR, TEAR + 3, f)) : mix(loose(0), OPEN, smooth(TEAR + 6, TEAR + 12, f));
    const l = f <= TEAR ? grip[1].s : f < TEAR + 6 ? mix(grip[1].s, loose(1), smooth(TEAR, TEAR + 3, f)) : f < TIP0 - 5 ? mix(loose(1), OPEN, smooth(TEAR + 6, TEAR + 10, f)) : mix(OPEN, held.shape, smooth(TIP0 - 5, TIP0 - 1, f));
    return [r, l];
  };
  const poses = Array.from({ length: N }, (_, f) => {
    const r = pose(rightAt(f), leftAt(f)), shape = shapes(f);
    let p = standing;
    if (f >= TIP0) { const M = frameM(r.frames[1]).multiply(offset), c = V(), q = new THREE.Quaternion(); M.decompose(c, q, V()); p = { c, q, qi: q.clone().invert(), axis: V(0, 1, 0).applyQuaternion(q) }; }
    return { u: f / N, r, shape, p };
  });
  /** the film at frame f */
  const stateAt = (f) => ({ open: mouthOpen(f), pinch: [0, 1].map((i) => foldNow(i, f)), hold: 1 - smooth(TEAR + 1, TEAR + 4, f), limp: smooth(FALL0 + 23, FALL0 + 30, f), press: null, full: f < FALL0 + 4 });

  // ---------- where every strand comes to rest: laid one by one on his hand, each on those before it ----------
  const END = poses[FALL0 + 1];
  dress(END.r.j, END.shape, END.r.frames, [0, 0], 0);
  const field = restField(SR), palmAt = inSet(PALM.clone().multiplyScalar(SIZE).applyMatrix4(END.r.frames[0].H));
  for (const m of T.meshes.filter((x) => /^(hand0|cuff0|coat)$/.test(x.userData.name))) {
    if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals();
    const a = m.geometry.attributes.position, n = m.geometry.attributes.normal, P = new Float32Array(a.count * 3), Q = new Float32Array(a.count * 3);
    for (let k = 0; k < a.count; k++) { inSet(V().fromBufferAttribute(a, k)).toArray(P, k * 3); inSet(V().fromBufferAttribute(n, k)).normalize().toArray(Q, k * 3); }
    // the right hand and its arm are what the bundle can lie on (never the left hand above it)
    const idx = m.geometry.index ? m.geometry.index.array : Array.from({ length: a.count }, (_, k) => k);
    field.addMesh(P, Q, idx, (p) => p.distanceTo(palmAt) < 0.17 && p.y < palmAt.y + 0.06, m.userData.name);
  }
  const axisEnd = END.p.axis, way = V(axisEnd.x, 0, axisEnd.z).normalize(), across = V(-way.z, 0, way.x);
  const fingers = inSet(V().setFromMatrixColumn(END.r.frames[0].H, 1)).normalize(), palmUp = inSet(V().setFromMatrixColumn(END.r.frames[0].H, 2)).normalize();
  notes["palm faces up (1 = flat up)"] = +palmUp.y.toFixed(2);
  notes["bundle slant across the fingers (degrees)"] = Math.round(Math.acos(Math.abs(way.dot(V(fingers.x, 0, fingers.z).normalize()))) / D);
  // order of leaving: the strands lowest in the tipped sleeve first, and they are the first laid down
  const tipQ = END.p.q;
  const order = slot.map((s, n) => ({ n, h: V(s.x, 0, s.z).applyQuaternion(tipQ).y, side: V(s.x, 0, s.z).applyQuaternion(tipQ).dot(across) })).sort((a, b) => a.h - b.h);
  const lie = new Array(COUNT);
  const lieAt = palmAt.clone().addScaledVector(V(fingers.x, 0, fingers.z).normalize(), 0.028);   // toward the finger roots: across palm and fingers
  let contactsLeast = 99, steep = 0;
  order.forEach((o, k) => {
    const stray = k >= COUNT - 2, w = stray ? (k % 2 ? 0.006 : -0.006) : o.side * 0.9 + (rnd(o.n, 2) - 0.5) * 0.024;
    const turn = (stray ? (k % 2 ? 11 : -10) : (rnd(o.n, 3) - 0.5) * 0.8) * D;
    const c = lieAt.clone().addScaledVector(across, w).addScaledVector(way, 0.004 + (rnd(o.n, 4) - 0.5) * 0.016);
    const r = stray ? field.rest(c, way.clone().applyAxisAngle(V(0, 1, 0), turn), lenOf[o.n]) : field.settle(c, way.clone().applyAxisAngle(V(0, 1, 0), turn), lenOf[o.n]);
    lie[o.n] = { ...r, k };
    contactsLeast = Math.min(contactsLeast, r.contacts); steep += r.steep ? 1 : 0;
  });
  notes["strands"] = COUNT; notes["strand length (cm)"] = +(LEN * 100).toFixed(1);
  notes["fewest touching points of a laid strand"] = contactsLeast; notes["strands with nothing under them"] = steep;
  const SLIDE = 9, DROP = 5, SPREAD = 14;
  /** strand n at frame f, set space */
  const strandAt = (n, f) => {
    const P = poses[f], start = FALL0 + (SPREAD * lie[n].k) / (COUNT - 1), L = poses[Math.min(f, Math.ceil(start))];
    const sit = (P2) => P2.p.c.clone().add(V(slot[n].x, slot[n].y - (LEN - lenOf[n]) / 2, slot[n].z).applyQuaternion(P2.p.q));
    if (f <= start) return { p: sit(P), d: P.p.axis.clone(), phase: 0 };
    const s = slideAndFall(f - start, { from: sit(L), axis: L.p.axis, slide: BH / 2 - (slot[n].y - (LEN - lenOf[n]) / 2) + lenOf[n] / 2 + 0.006, slideFrames: SLIDE, fallFrames: DROP, to: lie[n] });
    if (s.phase >= 2 && s.phase < 3) s.p.y += field.lift(s.p, s.d, lenOf[n]);   // only once it is out of the bag
    return s;
  };
  notes["all strands down by frame"] = Math.ceil(FALL0 + SPREAD + SLIDE + DROP);
  const place = (f) => strands.map((m, n) => { const s = strandAt(n, f); m.position.copy(s.p); m.quaternion.setFromUnitVectors(V(0, 1, 0), s.d); m.scale.set(1, lenOf[n], 1); m.visible = true; return s; });
    /** poses him, the package and the contents at frame f. -> { r, shape, p, where, givenMost } */
    function apply(f) {
    const P = poses[f], r = P.r;
    T.scene.updateMatrixWorld(true);
    pack.position.copy(P.p.c); pack.quaternion.copy(P.p.q);
    state = stateAt(f);
    state.press = pressFrom(P.p, r.frames, P.shape);
    const where = place(f);
    stripes = Math.round(8 * (1 - smooth(FALL0 + 4, FALL0 + SPREAD + 4, f)));
    shapeBag();
    dress(r.j, P.shape, r.frames, [0, 0], f);
    set.updateMatrixWorld(true);
      return { r, shape: P.shape, p: P.p, where, givenMost };
    }
    return { N, apply, notes, set, W, inSet, standing, c0, solid, point, half, handPoint, foldNow, worldFold, grip, turned, held, poses, strandAt, strands, lenOf, field, palmAt, lieAt, END, TEAR, TIP0, surface: tableTop, inputs: o };
  }
  return { tearStandingAndPour };
}
