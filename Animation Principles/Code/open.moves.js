// SAVED MOVES, OPEN A SOFT PACKAGE: tear it open in the air, change hands, tip it into the palm, toss the empty one down.
// Named by the action. The package (any soft film or pouch), what is inside it and the surface under it are inputs.
//
//
//   const open = openMoves(kit, hands, prop)      kit: act.kit.js; hands: handMoves(kit); prop(geometry, colour, parent) -> mesh
//   const seq = open.openPourToss(inputs)         all four in order, ready to play
// or one at a time, each starting where the one before it ends:
//   const seq = open.start(inputs); seq.tearOpen(); seq.changeHands(); seq.tipIntoPalm(); seq.tossDown(); seq.bake();
// then for each frame f in 0 .. seq.N - 1:
//   const { r, shape, p, where } = seq.apply(f)   poses him, shapes the package, places the contents (draw after this)
//
// inputs (all optional; defaults below):
//   yaw       which way he and the set face, degrees
//   mouth     where the package's top is held, set space [x, y, z]
//   package   { height, width, thickness, film (metres), give (most the film gives under a finger), colours: { film, inside, ends, label } }
//   contents  { length, radius, count, colours: [3], section: [half thickness, half width] of the bundle }  (null: nothing inside)
//   surface   { top: height of what the empty one is tossed on to, land: [x, z] where it comes to rest }
//
// LIMITS, said plainly: only long rigid strands have falling code (chips, grains and liquid need their own).
// Hand places and sizes are Alkemade's. Only the mid air tear is saved here, with this package size.
import * as THREE from "three";
import { V, D, cl, lerp, sm, turnY, mean, sideOf } from "./act.kit.js";
import { shapeNew, mix, SIZE } from "./hand.moves.js";
import { restField, slideAndFall } from "./bundle.pour.js";
import { marker } from "../Character.Design/Boards/Code/teller3d.js";

export const PACKAGE = { height: 0.3, width: 0.104, thickness: 0.021, film: 0.004, give: 0.013, colours: { film: "#f3e3c4", inside: "#cfc3ac", ends: "#d9534f", label: "#2f5f9e" } };
export const STRANDS = { length: 0.235, radius: 0.0016, count: 100, colours: ["#f2cf6a", "#e3b247", "#fbe39a"], section: [0.0125, 0.029] };
export const SURFACE = { top: 0.40, land: [0.1, 0.315] };
// frames each move takes
export const FRAMES = { tearOpen: 33, changeHands: 29, tipIntoPalm: 41, tossDown: 31 };

const smooth = (a, b, x) => sm(0, 1, cl((x - a) / (b - a)));
const rnd = (n, k) => { const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

export function openMoves(kit, hands, prop) {
  const { T, S0, dress } = kit;
  const { band, closeOn, handDeep, handCloud, reachHands, pinchShape, tearAt } = hands;

  function start(inputs = {}) {
    const YAW = inputs.yaw ?? -14, W = turnY(YAW), inSet = (p) => turnY(-YAW)(p);
    const set = new THREE.Group(); set.rotation.y = YAW * D; T.scene.add(set);
    const MOUTH = V(...(inputs.mouth || [-0.042, 0.84, 0.33]));
    const PK = { ...PACKAGE, ...inputs.package, colours: { ...PACKAGE.colours, ...inputs.package?.colours } };
    const IN = inputs.contents === null ? null : { ...STRANDS, ...inputs.contents };
    const SF = { ...SURFACE, ...inputs.surface };
    const PSI = -30, TIPPED = 115, NU = 24, NV = 60, PV = 0.9;
    // the package's own space: x through its thickness (faces look to -x and +x), y up its length, z across its width
    const BH = PK.height, BW = PK.width, TH = PK.thickness, FILM = PK.film;
    const NB = (p) => turnY(PSI)(p);                                   // package directions -> set directions, standing
    if (IN && IN.length > BH - 0.04) throw new Error("open.moves: the contents are longer than the package holds");

    // frame at which each stage begins; undefined until its move is called
    const at = {};
    let N = 0;
    const need = (name, before) => {
      if (name in at) throw new Error(`open.moves: ${name} is already in this sequence`);
      if (before && !(before in at)) throw new Error(`open.moves: ${name} needs ${before} first`);
      at[name] = N; N += FRAMES[name];
    };

    let state = { open: 0, pinch: null, hold: [0, 0], limp: 0, press: null };
    const bulge = (u, v) => TH * Math.pow(Math.sin(Math.PI * cl(u, 0.001, 0.999)), 0.35) * smooth(0.0, 0.045, v) * (1 - smooth(0.8, 0.9, v));
    const mouthAt = (u, v, open) => open * sm(0.62, 0.97, v) * Math.pow(Math.sin(Math.PI * cl(u, 0.001, 0.999)), 0.8);
    /** how far face s stands out from the middle plane at u (across) v (up) */
    const half = (s, u, v) => {
      const empty = state.limp * smooth(0.66, 0.74, v);
      let h = (bulge(u, v) + 0.0006) * (1 - 0.5 * empty) + mouthAt(u, v, state.open);
      if (state.press) {
        h -= state.press(s, u, v);
        // never pressed into the contents while they are still inside
        if (IN) {
          const z = (u - 0.5) * BW / (IN.section[1] + IN.radius);
          if (state.full && v < 0.84 && Math.abs(z) < 1) h = Math.max(h, IN.section[0] * Math.sqrt(1 - z * z) + IN.radius + 0.0003);
        }
      }
      return h;
    };
    const point = (s, u, v, lift = 0, pinched = true) => {
      const teeth = v > 0.995 || v < 0.005 ? 0.0035 * (Math.round(u * NU) % 2) * (v > 0.5 ? 1 : -1) : 0;
      const p = V(s * (half(s, u, v) + lift), v * BH - BH / 2 + teeth, (u - 0.5) * BW * (1 - 0.1 * (state.open / 0.05) * sm(0.7, 1, v)));
      const hold = pinched && state.pinch ? (state.hold[s < 0 ? 0 : 1] || 0) : 0;
      if (hold > 0) { const k = hold * Math.exp(-(((u - 0.3) / 0.14) ** 2) - (((v - PV) / 0.055) ** 2)); p.lerp(state.pinch[s < 0 ? 0 : 1].clone().add(V(s * lift, (v - PV) * BH * 0.4, (u - 0.3) * BW * 0.12)), k); }
      return p;
    };
    const pack = new THREE.Group(); set.add(pack);
    const grid = (colour, nu, nv, ink = true) => { const g = new THREE.PlaneGeometry(1, 1, nu, nv), m = prop(g, colour, pack); if (!ink) m.userData.mark = marker(250); return { g, m, nu, nv }; };
    const fill = (G, s, u0, u1, v0, v1, lift, pinched = true) => { const a = G.g.attributes.position;
      for (let j = 0; j <= G.nv; j++) for (let i = 0; i <= G.nu; i++) { const p = point(s, lerp(u0, u1, i / G.nu), lerp(v1, v0, j / G.nv), lift, pinched); a.setXYZ(j * (G.nu + 1) + i, p.x, p.y, p.z); }
      a.needsUpdate = true; G.g.computeVertexNormals(); G.g.computeBoundingSphere(); };
    // each face: clear-looking film, crimped ends, a label, the contents showing through it
    const C = PK.colours;
    const faces = [-1, 1].map((s) => ({ s, out: grid(C.film, NU, NV), inside: grid(C.inside, NU, NV), top: grid(C.ends, NU, 4, false), foot: grid(C.ends, NU, 3, false), label: grid(C.label, NU, 8, false),
      seen: IN ? Array.from({ length: 8 }, (_, k) => grid([IN.colours[1], IN.colours[0]][k % 2], 1, 30, false)) : [] }));
    let stripes = 8;
    const shapePackage = () => faces.forEach((f) => {
      fill(f.out, f.s, 0, 1, 0, 1, 0); fill(f.inside, f.s, 0, 1, 0, 1, -0.0009);
      fill(f.top, f.s, 0, 1, 0.945, 1, 0.0007); fill(f.foot, f.s, 0, 1, 0, 0.04, 0.0007);
      fill(f.label, f.s, 0.05, 0.95, 0.54, 0.66, 0.0009);
      f.seen.forEach((G, k) => { const u = 0.17 + 0.094 * k; fill(G, f.s, u, u + 0.045, 0.06, 0.8, 0.0006); G.m.visible = k < stripes; });
    });
    // the contents: long rigid strands, in a sunflower spread across the sleeve (no two closer than a strand)
    const LEN = IN?.length, SR = IN?.radius, COUNT = IN?.count || 0;
    const geo = IN && new THREE.CylinderGeometry(SR, SR, 1, 7);
    const strands = Array.from({ length: COUNT }, (_, n) => { const m = prop(geo, IN.colours[n % IN.colours.length], set); m.userData.mark = marker(250); return m; });
    const slot = Array.from({ length: COUNT }, (_, n) => { const a = n * 2.399963, r = Math.sqrt((n + 0.5) / COUNT); return V(IN.section[0] * r * Math.cos(a), -BH / 2 + 0.016 + LEN / 2 + (rnd(n, 1) - 0.5) * 0.008, IN.section[1] * r * Math.sin(a)); });
    const lenOf = slot.map((_, n) => LEN * (1 - 0.035 * rnd(n, 9)));

    // ---- the grip round the standing package (left hand, palm on the +x face)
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
    // held upright in the air
    const probe = pose(catchR, gripAt(0));
    const c0 = handPoint(probe.frames[1], local), q0 = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), PSI * D);
    const M0 = new THREE.Matrix4().compose(c0, q0, V(1, 1, 1));
    const offset = frameM(probe.frames[1]).invert().multiply(M0);         // the package in the left hand, found at the grip, then rigid
    const inPack = (P, w) => inSet(w).sub(P.c).applyQuaternion(P.qi);
    const standing = { c: c0, q: q0, qi: q0.clone().invert(), axis: V(0, 1, 0) };
    const sdLocal = (l) => { const u = l.z / BW + 0.5, v = l.y / BH + 0.5; if (u < 0 || u > 1 || v < 0 || v > 1) return Math.hypot(Math.max(Math.abs(l.z) - BW / 2, 0), Math.max(Math.abs(l.y) - BH / 2, 0), Math.max(Math.abs(l.x) - 0.002, 0)); return Math.abs(l.x) - half(Math.sign(l.x) || 1, u, v); };
    /** the package as a solid at pose P: world point -> metres (below 0 inside) */
    const solid = (P) => (q) => sdLocal(inPack(P, q));
    const held = closeOn(1, probe.frames[1], shapeNew({ thumb: 0.15, spread: 0.12, cup: 0.35 }), solid(standing), { soft: 0.002 });
    // the film gives wherever a finger or palm presses it; worked out each frame for the package as it is then
    let givenMost = 0;
    const pressFrom = (P, frames, shapes) => {
      state.press = null;
      const cell = new Map(), key = (s, u, v) => (s > 0 ? 100000 : 0) + Math.round(v * NV) * 100 + Math.round(u * NU);
      for (const i of [0, 1]) for (const w of handCloud(i, frames[i], shapes[i])) { const l = inPack(P, w), u = l.z / BW + 0.5, v = l.y / BH + 0.5; if (u < 0 || u > 1 || v < 0 || v > 1) continue; const s = Math.sign(l.x) || 1, d = half(s, u, v) - Math.abs(l.x); if (d <= 0 || d > PK.give) continue;
        givenMost = Math.max(givenMost, d);
        for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const k = key(s, u + b / NU, v + a / NV), x = (d + 0.0004) * Math.exp(-(Math.max(0, Math.hypot(a, b) - 1.5) ** 2)); cell.set(k, Math.max(cell.get(k) || 0, x)); } }
      return (s, u, v) => cell.get(key(s, u, v)) || 0;
    };
    // ---- the two pinches, one on each face
    const grip = [0, 1].map((i) => pinchShape(i, FILM));
    const foldAt = (i, spread, y = 0) => V(sideOf(i) * spread, (PV - 0.5) * BH + y, (0.3 - 0.5) * BW);
    const worldFold = (f) => NB(f).add(c0);
    const turned = [0, 1].map((i) => {
      const s = sideOf(i), tipA = band(i, grip[i].s, 5, 0.043, 0.06), tipB = band(i, grip[i].s, 1, 0.8, 1);
      state = { open: 0, pinch: null, hold: [0, 0], limp: 0, press: null };
      const faceSd = (q) => { const l = inPack(standing, q), u = l.z / BW + 0.5, v = l.y / BH + 0.5; return u < 0 || u > 1 || v < 0 || v > 1 ? 1 : s * l.x - half(s, u, v); };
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

    // ---------------------------------------------------------------- THE MOVES
    /** TEAR IT OPEN: pinch both sides, squeeze, pull, burst. midAir: nothing under it (the only saved case). */
    function tearOpen({ midAir = true } = {}) {
      if (!midAir) throw new Error("open.moves: only the mid air tear is saved");
      need("tearOpen");
    }
    /** CHANGE HANDS: the left leaves its pinch while the right still holds, takes the body, only then the right lets go */
    const changeHands = () => need("changeHands", "tearOpen");
    /** TIP IT INTO THE PALM: right palm up, the held package tips, the contents slide out and rest */
    function tipIntoPalm() {
      if (!IN) throw new Error("open.moves: nothing inside to tip out");
      if ("tossDown" in at) throw new Error("open.moves: it has already been tossed");
      need("tipIntoPalm", "changeHands");
    }
    /** TOSS IT DOWN: thrown from the left hand, lands flat on the surface, never into it */
    const tossDown = () => need("tossDown", "changeHands");

    // ---------------------------------------------------------------- WORKING OUT EVERY FRAME
    const TEAR = FRAMES.tearOpen, TEARN = 39, FLY = 5, SLIDE = 9, DROP = 5, SPREAD = 14;
    const tear = (f) => tearAt(Math.min(f, TEAR) / TEARN);
    const spreadAt = (f) => { const t = tear(f); return 0.046 + 0.012 * t.strain - 0.007 * t.squeeze + t.open; };
    const foldNow = (i, f) => { const t = tear(f); return foldAt(i, spreadAt(f), -0.004 * t.squeeze + 0.006 * smooth(0.48, 0.54, Math.min(f, TEAR) / TEARN)); };
    const mouthOpen = (f) => f <= TEAR ? tear(f).open : lerp(tear(TEAR).open, 0.027, smooth(TEAR, TEAR + 9, f));
    const pinchPose = (i, f) => ({ goal: worldFold(foldNow(i, f)), local: grip[i].mid, dir: turned[i].dir, palm: turned[i].palm.clone().add(V(0, -0.3 * smooth(0.48, 0.54, Math.min(f, TEAR) / TEARN), 0)).normalize(), drop: 0 });
    const mixPose = (a, b, k) => ({ goal: a.goal.clone().lerp(b.goal, k), local: a.local.clone().lerp(b.local, k), dir: a.dir.clone().lerp(b.dir, k).normalize(), palm: a.palm.clone().lerp(b.palm, k).normalize(), drop: lerp(a.drop, b.drop, k) });
    const along = (seq, f) => { let i = 1; while (i < seq.length - 1 && f > seq[i][0]) i++; const [a, p] = seq[i - 1], [b, q] = seq[i]; return mixPose(p, q, sm(0, 1, cl((f - a) / (b - a)))); };
    const outOf = (h, i, d, y = 0) => ({ ...h, goal: h.goal.clone().add(NB(V(sideOf(i) * d, 0, 0))).add(V(0, y, 0)) });

    let poses = null, lie = null, lieAt = null, palmAt = null, field = null, info = null;
    function bake() {
      if (!("tearOpen" in at)) throw new Error("open.moves: call a move before bake");
      const never = Infinity;
      const RREL = "changeHands" in at ? at.changeHands + 18 : never;       // the right hand lets go
      const TIP0 = at.tipIntoPalm ?? never, FALL0 = TIP0 + 12;               // tip starts, contents start to go
      const AWAY = at.tossDown ?? never, WIND = AWAY + 7, REL = AWAY + 13;   // taken aside, wound up, let go
      const tipping = TIP0 < never, tossing = AWAY < never;
      // tip: a small wind up back, then over; it stays over while the contents run out
      const tiltAt = (f) => tipping ? -4 * smooth(TIP0, TIP0 + 4, f) * (1 - smooth(TIP0 + 4, TIP0 + 8, f)) + TIPPED * smooth(TIP0 + 3, FALL0, f) : 0;
      const phiAt = (f) => tiltAt(f) * (1 - (tossing ? 0.8 * smooth(AWAY, WIND, f) : 0));
      // right: keeps its pinch until the left has the body, then out, palm up, and stays under the contents
      const rightKeys = [[TEAR, pinchPose(0, TEAR)]];
      if (RREL < never) rightKeys.push([RREL, pinchPose(0, TEAR)], [RREL + 4, outOf(pinchPose(0, TEAR), 0, 0.022, 0.008)], [at.changeHands + FRAMES.changeHands, waitR]);
      if (tipping) rightKeys.push([TIP0 + 2, waitR], [TIP0 + 10, catchR]);
      rightKeys.push([never, rightKeys[rightKeys.length - 1][1]]);
      const rightAt = (f) => f <= TEAR ? pinchPose(0, f) : along(rightKeys, f);
      // the throw: up and back, then down and forward; the fingers open at REL and the hand draws off
      const side = gripAt(tipping ? 0.2 * TIPPED : 0, 1);
      const thrown = (phi, x, y, z) => ({ ...gripAt(phi, 1), goal: side.goal.clone().add(V(x, y, z)) });
      const leftAt = (f) => {
        if (f <= TEAR) return pinchPose(1, f);
        if (f < Math.min(TIP0, AWAY)) return along([[TEAR, pinchPose(1, TEAR)], [TEAR + 4, outOf(pinchPose(1, TEAR), 1, 0.022, 0.012)], [TEAR + 11, outOf(gripAt(0), 1, 0.05)], [RREL - 2, gripAt(0)]], f);
        if (f <= WIND) return gripAt(phiAt(f), tossing ? smooth(AWAY, WIND, f) : 0);
        return along([[WIND, side], [WIND + 3, thrown(10, 0.02, 0.04, -0.015)], [REL, thrown(48, -0.012, -0.055, 0.055)], [REL + 3, thrown(40, 0.045, -0.04, 0.045)], [REL + 12, thrown(12, 0.055, -0.01, -0.01)], [never, thrown(12, 0.055, -0.01, -0.01)]], f);
      };
      const loose = (i) => mix(grip[i].s, OPEN, 0.45);
      const shapes = (f) => {
        const r = f <= RREL ? grip[0].s : f < RREL + 4 ? mix(grip[0].s, loose(0), smooth(RREL, RREL + 3, f)) : mix(loose(0), OPEN, smooth(RREL + 4, RREL + 10, f));
        const l = f <= TEAR ? grip[1].s : f < TEAR + 6 ? mix(grip[1].s, loose(1), smooth(TEAR, TEAR + 3, f)) : f < RREL - 5 ? mix(loose(1), OPEN, smooth(TEAR + 6, TEAR + 10, f)) : f < REL ? mix(OPEN, held.shape, smooth(RREL - 5, RREL - 2, f)) : mix(held.shape, OPEN, smooth(REL - 1, REL + 2, f));
        return [r, l];
      };
      /** the film at frame f */
      const stateAt = (f) => ({ open: tossing ? lerp(mouthOpen(f), 0.007, smooth(REL, REL + FLY + 2, f)) : mouthOpen(f), pinch: [0, 1].map((i) => foldNow(i, f)), hold: [RREL < never ? 1 - smooth(RREL + 1, RREL + 4, f) : 1, RREL < never ? 1 - smooth(TEAR + 1, TEAR + 4, f) : 1], limp: tipping ? smooth(FALL0 + 23, FALL0 + 30, f) : 0, press: null, full: f < FALL0 + 4 });
      const posed = Array.from({ length: N }, (_, f) => ({ r: pose(rightAt(f), leftAt(f), tossing ? smooth(AWAY, REL, f) : 0), shape: shapes(f) }));
      const heldPack = (f) => { const M = frameM(posed[f].r.frames[1]).multiply(offset), c = V(), q = new THREE.Quaternion(); M.decompose(c, q, V()); return { c, q }; };
      const done = ({ c, q }) => ({ c, q, qi: q.clone().invert(), axis: V(0, 1, 0).applyQuaternion(q) });
      // every point of both faces, package space, as the film is now
      const points = () => { const out = []; for (const s of [-1, 1]) for (let u = 0; u <= 1.001; u += 0.0833) for (let v = 0; v <= 1.001; v += 0.025) out.push(point(s, Math.min(1, u), Math.min(1, v))); return out; };
      // where the thrown one comes down: flat on a face, mouth toward the way it already leaned
      let flying = null;
      if (tossing) {
        const letGo = heldPack(REL), lean = V(0, 1, 0).applyQuaternion(letGo.q); lean.y = 0; lean.normalize();
        const flatQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 1, 0), lean, V(0, 1, 0).cross(lean)));
        const LAND = V(SF.land[0], 0, SF.land[1]);
        /** the lowest its centre may be so no part of it is in the surface */
        const floorFor = (f, q) => { state = stateAt(f); return SF.top + 0.0012 - Math.min(...points().map((p) => p.applyQuaternion(q).y)); };
        flying = (f) => {
          const t = cl((f - REL) / FLY), slid = smooth(REL + FLY, REL + FLY + 5, f), q = letGo.q.clone().slerp(flatQ, sm(0, 1, t));
          const c = letGo.c.clone().lerp(LAND, t).addScaledVector(lean, 0.018 * slid);
          c.y = Math.max(lerp(letGo.c.y, floorFor(f, flatQ), t * t) + 0.025 * Math.sin(Math.PI * t), floorFor(f, q));
          return { c, q };
        };
      }
      poses = posed.map((p, f) => ({ u: f / N, r: p.r, shape: p.shape, p: f < RREL - 2 ? standing : done(f <= REL ? heldPack(f) : flying(f)) }));

      // ---------- where every strand comes to rest: laid one by one on his hand, each on those before it ----------
      let contactsLeast = 99, steep = 0, way = null, palmUp = null, fingers = null;
      if (tipping) {
        const END = poses[FALL0 + 1];
        dress(END.r.j, END.shape, END.r.frames, [0, 0], 0);
        field = restField(SR);
        palmAt = inSet(PALM.clone().multiplyScalar(SIZE).applyMatrix4(END.r.frames[0].H));
        for (const m of T.meshes.filter((x) => /^(hand0|cuff0|coat)$/.test(x.userData.name))) {
          if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals();
          const a = m.geometry.attributes.position, n = m.geometry.attributes.normal, P = new Float32Array(a.count * 3), Q = new Float32Array(a.count * 3);
          for (let k = 0; k < a.count; k++) { inSet(V().fromBufferAttribute(a, k)).toArray(P, k * 3); inSet(V().fromBufferAttribute(n, k)).normalize().toArray(Q, k * 3); }
          // the right hand and its arm are what the contents can lie on (never the left hand above them)
          const idx = m.geometry.index ? m.geometry.index.array : Array.from({ length: a.count }, (_, k) => k);
          field.addMesh(P, Q, idx, (p) => p.distanceTo(palmAt) < 0.17 && p.y < palmAt.y + 0.06, m.userData.name);
        }
        const axisEnd = END.p.axis, across = V();
        way = V(axisEnd.x, 0, axisEnd.z).normalize(); across.set(-way.z, 0, way.x);
        fingers = inSet(V().setFromMatrixColumn(END.r.frames[0].H, 1)).normalize();
        palmUp = inSet(V().setFromMatrixColumn(END.r.frames[0].H, 2)).normalize();
        // order of leaving: the strands lowest in the tipped sleeve first, and they are the first laid down
        const tipQ = END.p.q;
        const order = slot.map((s, n) => ({ n, h: V(s.x, 0, s.z).applyQuaternion(tipQ).y, side: V(s.x, 0, s.z).applyQuaternion(tipQ).dot(across) })).sort((a, b) => a.h - b.h);
        lie = new Array(COUNT);
        lieAt = palmAt.clone().addScaledVector(V(fingers.x, 0, fingers.z).normalize(), 0.028);   // toward the finger roots: across palm and fingers
        order.forEach((o, k) => {
          const stray = k >= COUNT - 2, w = stray ? (k % 2 ? 0.006 : -0.006) : o.side * 0.9 + (rnd(o.n, 2) - 0.5) * 0.024;
          const turn = (stray ? (k % 2 ? 11 : -10) : (rnd(o.n, 3) - 0.5) * 0.8) * D;
          const c = lieAt.clone().addScaledVector(across, w).addScaledVector(way, 0.004 + (rnd(o.n, 4) - 0.5) * 0.016);
          const r = stray ? field.rest(c, way.clone().applyAxisAngle(V(0, 1, 0), turn), lenOf[o.n]) : field.settle(c, way.clone().applyAxisAngle(V(0, 1, 0), turn), lenOf[o.n]);
          lie[o.n] = { ...r, k };
          contactsLeast = Math.min(contactsLeast, r.contacts); steep += r.steep ? 1 : 0;
        });
      }
      info = { TEAR, RREL, TIP0, FALL0, AWAY, WIND, REL, contactsLeast, steep, fingers, palmUp, way, allDown: tipping ? Math.ceil(FALL0 + SPREAD + SLIDE + DROP) : null };
      Object.assign(seq, { N, info, field, palmAt, lieAt, points, apply, strandAt, stateAt, poses });
      return seq;
    }

    /** strand n at frame f, set space. phase 0: still inside; 1 sliding; 2 falling; 3 at rest */
    function strandAt(n, f) {
      const { FALL0 } = info, P = poses[f], start = lie ? FALL0 + (SPREAD * lie[n].k) / (COUNT - 1) : Infinity;
      const L = lie ? poses[Math.min(f, Math.ceil(start))] : P;
      const sit = (P2) => P2.p.c.clone().add(V(slot[n].x, slot[n].y - (LEN - lenOf[n]) / 2, slot[n].z).applyQuaternion(P2.p.q));
      if (f <= start) return { p: sit(P), d: P.p.axis.clone(), phase: 0 };
      const s = slideAndFall(f - start, { from: sit(L), axis: L.p.axis, slide: BH / 2 - (slot[n].y - (LEN - lenOf[n]) / 2) + lenOf[n] / 2 + 0.006, slideFrames: SLIDE, fallFrames: DROP, to: lie[n] });
      if (s.phase >= 2 && s.phase < 3) s.p.y += field.lift(s.p, s.d, lenOf[n]);   // only once it is out of the package
      return s;
    }
    const place = (f) => strands.map((m, n) => { const s = strandAt(n, f); m.position.copy(s.p); m.quaternion.setFromUnitVectors(V(0, 1, 0), s.d); m.scale.set(1, lenOf[n], 1); m.visible = true; return s; });

    /** poses him, the package and the contents at frame f. -> { r, shape, p: package pose, where: strands, givenMost (metres, so far) } */
    function apply(f) {
      const P = poses[f], r = P.r, { FALL0 } = info;
      T.scene.updateMatrixWorld(true);
      pack.position.copy(P.p.c); pack.quaternion.copy(P.p.q);
      state = seq.stateAt(f);
      state.press = pressFrom(P.p, r.frames, P.shape);
      const where = place(f);
      stripes = lie ? Math.round(8 * (1 - smooth(FALL0 + 4, FALL0 + SPREAD + 4, f))) : 8;
      shapePackage();
      dress(r.j, P.shape, r.frames, [0, 0], f);
      set.updateMatrixWorld(true);
      return { r, shape: P.shape, p: P.p, where, givenMost };
    }

    // what a film needs to draw round the moves, and what a check page needs to measure them
    const seq = {
      tearOpen, changeHands, tipIntoPalm, tossDown, bake,
      set, YAW, W, inSet, standing, solid, point, half, handPoint, foldNow, worldFold, foldAt, grip, turned, held, lenOf,
      package: PK, contents: IN, surface: SF, PALM,
    };
    return seq;
  }

  /** OPEN IT, EMPTY IT AND THROW IT AWAY: the four in order */
  function openPourToss(inputs) {
    const seq = start(inputs);
    seq.tearOpen(); seq.changeHands(); seq.tipIntoPalm(); seq.tossDown();
    return seq.bake();
  }
  return { start, openPourToss };
}
