// SAVED MOVES, PULL THE LID OFF AND TIP IT INTO THE PALM: the left hand wraps a long sleeve, the right pinches the lid's tab,
// pulls the lid off and drops it, turns palm up; the sleeve tips and the long contents slide out and rest on his hand.
// Named by the action: any capped tube or sleeve.
//
//   const seq = lidMoves(kit, hands, prop).pullLidAndPour(inputs);
//   for (let f = 0; f < seq.N; f++) seq.apply(f);          // poses him, the sleeve, the lid and the contents
//
// inputs (all optional, defaults are in LID): yaw, radius, height (the sleeve), mouth [x, y, z], film (tab thickness),
//   length, strand (radius), count (the contents), surface (height the dropped lid lands on; the page draws it)
// LIMITS: only long rigid strands have falling code. Hand places and sizes are Alkemade's.
import * as THREE from "three";
import { V, D, cl, lerp, sm, turnY, MM, mean, sideOf } from "./act.kit.js";
import { handMoves, shapeNew, mix, SIZE } from "./hand.moves.js";
import { restField, slideAndFall } from "./bundle.pour.js";
import { marker } from "../Character.Design/Boards/Code/teller3d.js";

export const LID = { yaw: 12, radius: 0.028, height: 0.255, mouth: [-0.042, 0.84, 0.33], film: 0.004, length: 0.235, strand: 0.0016, count: 100, surface: 0.57 };

export function lidMoves(kit, hands, prop) {
  const { T, S0, dress } = kit;
  const { band, closeOn, handDeep, reachHands, pinchShape } = hands;
  const box = (w, h, d, colour, at, parent) => { const m = prop(new THREE.BoxGeometry(w, h, d), colour, parent); if (at) m.position.set(...at); return m; };

  function pullLidAndPour(inputs = {}) {
    const o = { ...LID, ...inputs }, notes = {};
  const YAW = o.yaw, W = turnY(YAW), inSet = (p) => turnY(-YAW)(p);
  const set = new THREE.Group(); set.rotation.y = YAW * D; T.scene.add(set);
  const tableTop = o.surface;
  const FILM = o.film;
  const grab = pinchShape(0, FILM);
  notes["right pinch, tip centres apart (mm, 31 = touching)"] = MM(grab.apart);
  const R = o.radius, H = o.height, MOUTH = V(...o.mouth), PSI = -30, TIPPED = 115;
  // the packet: a long narrow sleeve with a flat bottom; its top is a lid with a pull tab
  const pack = new THREE.Group(); set.add(pack);
  prop(new THREE.CylinderGeometry(R, R, H, 36, 1, true), "#3f6fb5", pack);
  prop(new THREE.CylinderGeometry(R + 0.0012, R + 0.0012, 0.08, 36, 1, true), "#f6e7b0", pack);
  const bottom = prop(new THREE.CylinderGeometry(R, R, 0.003, 36), "#335a96", pack); bottom.position.y = -H / 2;
  const lid = new THREE.Group(); set.add(lid);
  prop(new THREE.CylinderGeometry(R + 0.001, R + 0.001, 0.003, 36), "#d9dde6", lid);
  const tab = box(FILM, 0.054, 0.024, "#d9534f", [0, 0.027, 0], lid);
  // the spaghetti: 100 straight strands, longer than his hand
  const LEN = o.length, SR = o.strand, COUNT = o.count;
  if (LEN > H - 0.015) throw new Error("lid.moves: the contents are longer than the package holds");
  const rnd = (n, k) => { const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  const geo = new THREE.CylinderGeometry(SR, SR, 1, 7);
  const strands = Array.from({ length: COUNT }, (_, n) => { const m = prop(geo, ["#f2cf6a", "#e3b247", "#fbe39a"][n % 3], set); m.userData.mark = marker(250); return m; });
  // their places in the sleeve's cross section (a sunflower spread, no two closer than a strand), the lowest first
  const slot = Array.from({ length: COUNT }, (_, n) => { const a = n * 2.399963, r = 0.0212 * Math.sqrt((n + 0.5) / COUNT); return V(r * Math.cos(a), (rnd(n, 1) - 0.5) * 0.008 - 0.004, r * Math.sin(a)); });
  const lenOf = slot.map((_, n) => LEN * (1 - 0.035 * rnd(n, 9)));
  // the left hand's grip on the sleeve, found once, upright
  const local = V(0, 0.056, 0.019 + (R + 0.006) / SIZE);
  const rz = (a) => (v) => v.clone().applyAxisAngle(V(0, 0, 1), a * D), ry = (a) => (v) => v.clone().applyAxisAngle(V(0, 1, 0), a * D);
  const leftHand = (phi, aside = 0) => { const t = (v) => ry(PSI)(rz(phi)(v)).normalize(), up = ry(PSI)(V(-Math.sin(phi * D), Math.cos(phi * D), 0)); return { goal: W(MOUTH.clone().addScaledVector(up, -H / 2).add(V(0.13 * aside, 0.025 * aside, -0.02 * aside))), local, dir: W(t(V(-0.12, 0, 1))), palm: W(t(V(-1, 0, -0.12))) }; };
  const PALM = V(0, 0.045, 0.018);
  const OPEN = shapeNew({ joints: [[1, 2, 1], [1, 2, 1], [1, 3, 2], [2, 3, 2]], thumb: 0, thumbJoints: [0, 0], spread: 0.3 });
  const restR = { goal: V(-0.16, 0.72, 0.25), local: PALM, dir: V(0.35, -0.1, 0.93).normalize(), palm: V(1, -0.2, -0.3).normalize(), drop: 0 };
  const catchR = { goal: V(-0.14, 0.725, 0.262), local: PALM, dir: V(0.33, 0, 0.944).normalize(), palm: V(0, 1, 0), drop: 65 };
  const waitR = { ...catchR, goal: catchR.goal.clone().add(V(-0.075, -0.03, 0)) };
  const pose = (right, phi, aside = 0) => reachHands(() => ({ ...S0({ "head.x": 13, "head.y": -6 }, YAW), drop: [right.drop, 0] }), [{ goal: W(right.goal), local: right.local, dir: W(right.dir), palm: W(right.palm) }, leftHand(phi, aside)]);
  const packetAt = (frame) => ({ c: inSet(local.clone().multiplyScalar(SIZE).applyMatrix4(frame.H)), axis: inSet(V().setFromMatrixColumn(frame.H, 0)).normalize() });
  // upright first: which way the thumb side runs, and the grip
  const first = pose(restR, 0), flip = packetAt(first.frames[1]).axis.y < 0 ? -1 : 1;
  const packet = (frame) => { const p = packetAt(frame); p.axis.multiplyScalar(flip); return p; };
  const p0 = packet(first.frames[1]);
  const tube = (p) => (q) => { const l = inSet(q).sub(p.c), y = l.dot(p.axis), dr = l.addScaledVector(p.axis, -y).length() - R, dy = Math.abs(y) - H / 2; return Math.min(Math.max(dr, dy), 0) + Math.hypot(Math.max(dr, 0), Math.max(dy, 0)); };
  const held = closeOn(1, first.frames[1], shapeNew({ thumb: 0.15, spread: 0.12, cup: 0.35 }), tube(p0));
  const top0 = p0.c.clone().addScaledVector(p0.axis, H / 2 + 0.002);
  const tabAt = top0.clone().addScaledVector(p0.axis, 0.04);
  // the pinch that keeps the whole hand out of the sleeve and its lid, thumb and finger either side of the upright tab
  let pinchAim = null;
  {
    const lidSd = (q) => { const l = inSet(q).sub(top0), y = l.dot(p0.axis), dr = l.addScaledVector(p0.axis, -y).length() - R - 0.001; return Math.hypot(Math.max(dr, 0), Math.max(y - 0.002, 0)) + Math.min(Math.max(dr, y - 0.002), 0); };
    const solid = (q) => Math.min(tube(p0)(q), lidSd(q));
    const A = band(0, grab.s, 5, 0.043, 0.06), C = band(0, grab.s, 1, 0.8, 1);
    let best = null;
    for (const yawIn of [0.1, 0.5, 0.9, 1.6]) for (const dy of [-1.4, -0.9, -0.5, -0.2]) for (const roll of [-70, -40, -10, 20, 50, 80]) {
      const dir = V(yawIn, dy, 0.6).normalize(), palm = V(0.2, -0.3, -1).applyAxisAngle(dir, roll * D); palm.addScaledVector(dir, -palm.dot(dir)).normalize();
      const r = pose({ goal: tabAt, local: grab.mid, dir, palm, drop: 0 }, 0);
      const axis = inSet(A.clone().applyMatrix4(r.frames[0].H).sub(C.clone().applyMatrix4(r.frames[0].H))).normalize();
      const deep = handDeep(0, r.frames[0], grab.s, solid), cost = deep + r.miss[0] + Math.abs(axis.y) * 0.02;
      if (!best || cost < best.cost) best = { cost, dir, palm, deep };
    }
    pinchAim = { dir: best.dir, palm: best.palm };
    notes["pinch found, right hand inside packet or lid (mm)"] = MM(best.deep);
  }
  const pinchR = (goal) => ({ goal, local: grab.mid, ...pinchAim, drop: 0 });
  const at1 = pose(pinchR(tabAt), 0);
  const pinchLine = (() => { const a = band(0, grab.s, 5, 0.043, 0.06), c = band(0, grab.s, 1, 0.8, 1); return inSet(a.applyMatrix4(at1.frames[0].H).sub(c.applyMatrix4(at1.frames[0].H))).normalize(); })();
  tab.rotation.y = Math.atan2(-pinchLine.z, pinchLine.x);
  const away = tabAt.clone().add(V(-0.11, 0.035, -0.01)), dropAt = V(-0.23, tabAt.y, 0.3);
  const N = 102, ACT_END = 87, AWAY = 83;            // after the last strand is down the empty packet is taken aside
  const mixPose = (a, b, k) => ({ goal: a.goal.clone().lerp(b.goal, k).add(V(0, 0.018 * Math.sin(Math.PI * k) * (a.goal.distanceTo(b.goal) > 0.03 ? 1 : 0), 0)), local: a.local.clone().lerp(b.local, k), dir: a.dir.clone().lerp(b.dir, k).normalize(), palm: a.palm.clone().lerp(b.palm, k).normalize(), drop: lerp(a.drop, b.drop, k) });
  const rightAt = (u) => {
    const seq = [[0, restR], [0.09, pinchR(tabAt.clone().add(V(-0.02, 0.035, 0)))], [0.14, pinchR(tabAt)], [0.18, pinchR(tabAt)],
      [0.2, pinchR(tabAt.clone().add(V(0.004, -0.003, 0)))], [0.25, pinchR(away)], [0.31, pinchR(dropAt)], [0.34, pinchR(dropAt)], [0.43, waitR], [0.45, waitR], [0.53, catchR], [1, catchR]];
    let i = 1; while (i < seq.length - 1 && u > seq[i][0]) i++;
    const [a, p] = seq[i - 1], [b, q] = seq[i];
    return mixPose(p, q, sm(0, 1, cl((u - a) / (b - a))));
  };
  const rightShape = (u) => { const loose = shapeNew({ ...grab.s, thumb: 0.1, joints: [[18, 24, 14], [40, 55, 35], [48, 62, 40], [55, 68, 45]] });
    if (u < 0.09) return mix(OPEN, loose, sm(0, 0.09, u)); if (u < 0.31) return mix(loose, grab.s, sm(0.1, 0.14, u)); if (u < 0.36) return mix(grab.s, loose, sm(0.31, 0.34, u)); return mix(loose, OPEN, sm(0.36, 0.47, u)); };
  // the packet: a small wind up back, then over; it stays over while the bundle runs out
  const phiAt = (u) => -6 * sm(0.15, 0.2, u) * (1 - sm(0.2, 0.25, u)) - 8 * sm(0.45, 0.51, u) * (1 - sm(0.51, 0.57, u)) + TIPPED * sm(0.49, 0.62, u);
  const poses = Array.from({ length: N }, (_, f) => { const u = Math.min(1, f / ACT_END), aside = sm(AWAY, N - 3, f); const r = pose(rightAt(u), phiAt(u) * (1 - 0.8 * aside), aside); return { u, r, shape: rightShape(u), p: packet(r.frames[1]) }; });

  // ---------- where every strand comes to rest: laid one by one on his hand, each on those before it ----------
  const FALL0 = Math.round(0.63 * ACT_END), END = poses[FALL0 + 1];
  dress(END.r.j, [END.shape, held.shape], END.r.frames, [0, 0], 0);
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
  const tipQ = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), axisEnd);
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
  const SLIDE = 8, DROP = 5, SPREAD = 14;
  /** strand n at frame f, set space */
  const strandAt = (n, f) => {
    const P = poses[f], q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), P.p.axis);
    const start = FALL0 + (SPREAD * lie[n].k) / (COUNT - 1);
    // inside the sleeve it sits on its own place; it keeps the place it left from while it falls
    const L = poses[Math.min(f, Math.ceil(start))], ql = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), L.p.axis);
    const sit = (P2, q2) => P2.p.c.clone().add(V(slot[n].x, slot[n].y - (LEN - lenOf[n]) / 2, slot[n].z).applyQuaternion(q2));
    if (f <= start) return { p: sit(P, q), d: P.p.axis.clone(), phase: 0 };
    const s = slideAndFall(f - start, { from: sit(L, ql), axis: L.p.axis, slide: H / 2 + lenOf[n] / 2 - slot[n].y + 0.003, slideFrames: SLIDE, fallFrames: DROP, to: lie[n] });
    if (s.phase >= 1 && s.phase < 3) s.p.y += field.lift(s.p, s.d, lenOf[n]);
    return s;
  };
  notes["all strands down by frame"] = Math.ceil(FALL0 + SPREAD + SLIDE + DROP);
  // the torn lid: on the sleeve, then in the fingers, then falling flat to the table
  const lidAt = (f) => {
    const P = poses[f], u = P.u, axisQ = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), P.p.axis);
    if (u <= 0.2) return { p: P.p.c.clone().addScaledVector(P.p.axis, H / 2 + 0.002), q: axisQ };
    const inHand = (P2) => inSet(grab.mid.clone().multiplyScalar(SIZE).applyMatrix4(P2.r.frames[0].H)).add(V(0, -0.026, 0));
    if (u <= 0.32) return { p: inHand(P), q: new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.25 * sm(0.2, 0.26, u)) };
    const f0 = Math.floor(0.32 * ACT_END), from = inHand(poses[f0]), t = (f - f0) * 0.07, y = Math.max(tableTop + 0.003, from.y - 0.5 * 3.2 * t * t), k = cl((from.y - y) / (from.y - tableTop));
    return { p: V(from.x - 0.03 * k, y, from.z + 0.01 * k), q: new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.25 + 0.5 * Math.sin(k * 7) * (1 - k) - 0.25 * k) };
  };
  const place = (f) => strands.map((m, n) => { const s = strandAt(n, f); m.position.copy(s.p); m.quaternion.setFromUnitVectors(V(0, 1, 0), s.d); m.scale.set(1, lenOf[n], 1); m.visible = true; return s; });
    /** poses him, the sleeve, the lid and the contents at frame f. -> { r, shape, p, where } */
    function apply(f) {
    const P = poses[f], r = P.r;
    T.scene.updateMatrixWorld(true);
    pack.position.copy(P.p.c); pack.quaternion.setFromUnitVectors(V(0, 1, 0), P.p.axis);
    const L = lidAt(f); lid.position.copy(L.p); lid.quaternion.copy(L.q);
    const where = place(f);
    dress(r.j, [P.shape, held.shape], r.frames, [0, 0], f);
      return { r, shape: P.shape, p: P.p, where };
    }
    return { N, apply, notes, set, W, inSet, poses, strandAt, strands, lenOf, held, tube, field, palmAt, lieAt, END, PALM, FALL0, inputs: o };
  }
  return { pullLidAndPour };
}
