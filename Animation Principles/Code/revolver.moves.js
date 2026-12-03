// SAVED MOVE, LOAD AND FIRE A REVOLVER, TWO HANDS: the right hand holds it; the left swings the CYLINDER out to the side,
// slides the cartridges in one by one (the cylinder turns a chamber each time), pushes it shut, PULLS THE HAMMER BACK,
// then the right aims and the TRIGGER finger fires. With the hammer forward the trigger does not move (cock: false).
// 
//
//   const seq = revolverMoves(kit, hands, held).loadCockFire(inputs);     // held: holdMoves(kit, hands).held
//   for (let f = 0; f < seq.N; f++) seq.apply(f);
//
// inputs: yaw, gun (REVOLVER), cock. LIMITS: Alkemade's hand places and sizes; right hand holds, left hand loads.
import * as THREE from "three";
import { V, D, cl, lerp, sm, turnY } from "./act.kit.js";
import { shapeNew, RELAX, mix, SIZE } from "./hand.moves.js";
import { sdRod } from "./solids.js";
import { sdShape } from "./revolver.shape.js";
import { depthInBody, forearmPoints } from "./body.rules.js";

// the places and sizes of the revolver (its outlines: revolver.shape.js). Gun space, metres, origin at the middle of the grip: x across (to the palm), y up, z along the barrel.
export const REVOLVER = {
  grip: { w: 0.03, d: 0.044, top: 0.082, bottom: -0.078, corner: 0.012 },
  frame: { w: 0.024, bottom: 0.081, top: 0.082 + 0.012, z0: -0.022, z1: 0.074 },
  back: { w: 0.024, top: 0.126, z0: -0.016, z1: 0.007 },
  cylinder: { r: 0.025, y: 0.107, z0: 0.009, z1: 0.062, chambers: 6 },
  crane: { y: 0.062, open: 90 },                                                   // the hinge the cylinder swings out on
  barrel: { r: 0.012, y: 0.119, z0: 0.066, z1: 0.165 },
  guard: { r: 0.0032, front: 0.078, low: 0.04 },
  trigger: { z: 0.046, low: 0.05, r: 0.0042, travel: 0.004 },
  hammer: { pivot: [0, 0.07, -0.028], length: 0.077, r: 0.0055, rest: 4, cocked: -36 },
  cartridge: { r: 0.0048, length: 0.034 },
};

/** the swing of the cylinder, `a` degrees out, as a matrix in gun space */
export const swingOf = (g, a) => new THREE.Matrix4().makeTranslation(0, g.crane.y, 0).multiply(new THREE.Matrix4().makeRotationZ(-a * D)).multiply(new THREE.Matrix4().makeTranslation(0, -g.crane.y, 0));
/** the hammer's three points at `cocked` 0..1: pivot, top, the tip of its comb */
export function hammerAt(g, cocked) {
  const h = g.hammer, a = lerp(h.rest, h.cocked, cocked) * D, pivot = V(...h.pivot), top = pivot.clone().add(V(0, h.length * Math.cos(a), h.length * Math.sin(a)));
  return { pivot, top, tip: top.clone().add(V(0, -0.002 - 0.006 * cocked, -0.014)) };
}
/** signed distance to the revolver, point in gun space. s: { trig metres, swing degrees, cocked 0..1 or null = no hammer } */
export function sdRevolver(p, g = REVOLVER, s = {}) {
  const { frame, cylinder: y, barrel, trigger } = g, trig = s.trig || 0;
  const q = s.swing ? p.clone().applyMatrix4(swingOf(g, s.swing).invert()) : p;
  const a = Math.hypot(q.x, q.y - y.y) - y.r, b = Math.max(y.z0 - q.z, q.z - y.z1), drum = Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0);
  const tube = sdRod(p, V(0, barrel.y, barrel.z0), V(0, barrel.y, barrel.z1), barrel.r);
  let d = Math.min(sdShape(p, g), drum, tube, sdRod(p, V(0, frame.bottom, trigger.z - trig), V(0, trigger.low, trigger.z - 0.004 - trig), trigger.r));
  if (s.cocked !== undefined && s.cocked !== null) { const h = hammerAt(g, s.cocked); d = Math.min(d, sdRod(p, h.pivot, h.top, g.hammer.r), sdRod(p, h.top, h.tip, g.hammer.r)); }
  return d;
}

export function revolverMoves(kit, hands, held) {
  const { T, S0, dress } = kit;
  const { band, closeOn, handDeep, reachHands, pinchShape } = hands;

  function loadCockFire(inputs = {}) {
    const o = { yaw: -34, gun: REVOLVER, cock: true, ...inputs }, g = o.gun, cy = g.cylinder, YAW = o.yaw, W = turnY(YAW);
    const local = V(0, 0.056, 0.019 + (g.grip.w / 2 + 0.002) / SIZE);
    T.pose(S0({}, YAW));
    const shR = turnY(-YAW)(T.rig.J.armR.getWorldPosition(V()));
    // ---------------------------------------------------------------- the right hand: three places
    const aimAt = (pitch) => { const dir = V(0, Math.sin(pitch * D), Math.cos(pitch * D)); return { goal: shR.clone().add(V(0.012, -0.012, 0)).addScaledVector(dir, 0.482), dir, palm: V(1, 0, 0) }; };
    const world = (h) => h && { goal: h.world ? h.goal : W(h.goal), local: h.local, dir: h.world ? h.dir : W(h.dir), palm: h.world ? h.palm : W(h.palm) };
    const body = (look) => () => ({ ...S0({ "head.x": 3 + 12 * look.down, "head.y": 5 * look.aim, "armL.z": 15 }, YAW), hips: [0, 0] });
    const pose = (right, left, look) => reachHands(body(look), [world(right), world(left)]);
    const LOAD = { goal: V(-0.05, 0.735, 0.325), dir: V(0.1, -0.1, 1).normalize(), palm: V(1, 0, 0) };
    // straight wrist while loading: the fingers lie along the forearm the reach really gives, the muzzle a little down
    for (let it = 0; it < 4; it++) {
      const r = pose({ ...LOAD, local }, null, { down: 1, aim: 0 }), a = turnY(-YAW)(r.j.arms[0].along).normalize(), flat = Math.hypot(a.x, a.z);
      LOAD.dir.lerp(V((a.x / flat) * 0.995, -0.1, (a.z / flat) * 0.995), 0.8).normalize();
      LOAD.palm = V(0, 1, 0).cross(LOAD.dir).normalize();
    }
    const LOW = aimAt(-50);
    const between = (a, b, k) => ({ goal: a.goal.clone().lerp(b.goal, k), dir: a.dir.clone().lerp(b.dir, k).normalize(), palm: a.palm.clone().lerp(b.palm, k).normalize() });
    // ---------------------------------------------------------------- the grip, rigid in the hand
    const probe = pose({ ...aimAt(0), local }, null, { down: 0, aim: 1 }), at0 = held(probe.frames[0], local);
    const grip = closeOn(0, probe.frames[0], shapeNew({ thumb: 0, thumbJoints: [0, 0], spread: 0.1, cup: 0.3, splay: [11, 0, 0, 0] }), (p) => sdRevolver(at0.local(p), g), { thumbTo: [0, 0, 0] });
    const fire = grip.shape; fire.thumb = 0; fire.thumbJoints = [0, 0];
    const ready = JSON.parse(JSON.stringify(fire)); ready.joints[0] = [-8, 0, 0];
    // ---------------------------------------------------------------- the left hand: its grips, found at the loading place
    const lp = pose({ ...LOAD, local }, null, { down: 1, aim: 0 }), at = held(lp.frames[0], local);
    const PINCH = pinchShape(1, 2 * g.cartridge.r), HAMMER = pinchShape(1, 2 * g.hammer.r + 0.005);
    const POINT = shapeNew({ joints: [[8, 12, 8], [30, 45, 28], [40, 55, 32], [48, 60, 36]], thumb: 0.3, thumbJoints: [5, 12], spread: 0.2 });
    const tipLocal = band(1, POINT, 1, 0.86, 1).divideScalar(SIZE);
    const gunW = (M, p) => p.clone().applyMatrix4(M), gunD = (M, d) => d.clone().transformDirection(M);
    /** an orientation for the left hand, gun space, that reaches `goal` (gun space) without going into the gun */
    const orient = (goal, hl, shape, s, across) => {
      let best = null;
      for (const ax of [0, 0.5, 1.1]) for (const ay of [-0.6, 0, 0.6]) for (const az of [0.4, 1]) for (const roll of [-135, -90, -45, 0, 45, 90, 135, 180]) {
        const dir = V(-ax, ay, az).normalize(), palm = V(-1, -0.2, 0); palm.addScaledVector(dir, -palm.dot(dir)).normalize().applyAxisAngle(dir, roll * D);
        const r = pose({ ...LOAD, local }, { world: true, goal: gunW(at.M, goal), local: hl, dir: gunD(at.M, dir), palm: gunD(at.M, palm) }, { down: 1, aim: 0 });
        const deep = handDeep(1, r.frames[1], shape, (p) => sdRevolver(at.local(p), g, s));
        // the arm that brings the hand must stay out of his own body too
        const inside = depthInBody(r.j, T.sizes, forearmPoints(r.j.arms[1], 0.045));
        let cost = deep + r.miss[1] + inside * 2;
        if (across) { const a = band(1, shape, 5, 0.043, 0.06), b = band(1, shape, 1, 0.8, 1); const axis = a.applyMatrix4(r.frames[1].H).sub(b.applyMatrix4(r.frames[1].H)).normalize(); cost += Math.abs(axis.dot(gunD(at.M, across))) * 0.01; }
        if (!best || cost < best.cost) best = { cost, dir, palm, deep, miss: r.miss[1] };
      }
      return best;
    };
    const centreAt = (a) => V(0, cy.y, 0).applyMatrix4(swingOf(g, a));
    // chamber places: angle q from the top toward his left
    const LOADQ = 60, RC = cy.r * 0.6, chamber = (q) => V(RC * Math.sin(q * D), cy.y + RC * Math.cos(q * D), 0);
    const openC = (z) => chamber(LOADQ).applyMatrix4(swingOf(g, g.crane.open)).setZ(z);
    const HOLD = 0.007;                                     // the fingers take the cartridge this far from its back end
    const START = cy.z0 - 0.05, IN = cy.z0 - 0.027;         // back end of the cartridge: before the slide, when the fingers let go
    const insertO = orient(openC(IN + HOLD), PINCH.mid, PINCH.s, { swing: g.crane.open, cocked: 0 }, V(0, 0, 1));
    const pullPoint = (a) => centreAt(a).add(V(Math.sin((a * 0.55 + 10) * D), Math.cos((a * 0.55 + 10) * D), 0).multiplyScalar(cy.r + 0.0145)).setZ((cy.z0 + cy.z1) / 2 + 0.008);
    const pushPoint = (a) => centreAt(a).add(V(Math.cos(a * D * 0.4), -0.15 + 0.5 * (1 - a / g.crane.open), 0).normalize().multiplyScalar(cy.r + 0.0145)).setZ((cy.z0 + cy.z1) / 2);
    const openO = orient(pullPoint(45), tipLocal, POINT, { swing: 45, cocked: 0 });
    const closeO = orient(pushPoint(45), tipLocal, POINT, { swing: 45, cocked: 0 });
    const combMid = (k) => { const h = hammerAt(g, k); return h.top.clone().lerp(h.tip, 0.6); };
    const cockO = orient(combMid(0.5), HAMMER.mid, HAMMER.s, { cocked: 0.5 }, V(0, 0, 1));
    // ---------------------------------------------------------------- the timeline, in frames
    const n = cy.chambers, EACH = 11, T0 = 10, OPEN_END = T0 + 12, LOADED = OPEN_END + n * EACH, CLOSED = LOADED + 12, COCKED = CLOSED + 18, AIMED = COCKED + 10, N = AIMED + 30;
    const POCKET = { world: false, goal: V(0.225, 0.66, 0.17), local: PINCH.mid, dir: V(-0.15, -0.55, 0.82).normalize(), palm: V(-1, 0, 0) };
    const SIDE = { goal: V(0.255, 0.55, 0.08), local: PINCH.mid, dir: V(0, -1, 0.15).normalize(), palm: V(-1, 0, 0) };
    /** the state of everything at frame f */
    function plan(f) {
      const s = { swing: 0, spin: 0, loaded: 0, cocked: 0, trig: 0, bullet: null, fired: false, step: "" };
      const raise = sm(0, T0, f), aim = sm(COCKED, AIMED, f), lower = sm(N - 11, N - 1, f);
      let right = between(between(between(LOW, LOAD, raise), aimAt(0), aim), LOW, lower);
      const kickAt = AIMED + 10, kick = o.cock ? Math.sin(Math.PI * cl((f - kickAt) / 6)) * 11 : 0;
      if (kick) { const a = aimAt(kick); right = between(right, a, 1); }
      const on = sm(AIMED + 1, AIMED + 6, f) * (1 - sm(AIMED + 17, AIMED + 20, f)), press = sm(AIMED + 7, AIMED + 10, f) * (1 - sm(AIMED + 14, AIMED + 17, f));
      return { s, right: { ...right, local }, on, press, kickAt, look: { down: raise * (1 - aim), aim: aim * (1 - lower) } };
    }
    /** the left hand's wish at frame f, given where the gun is */
    function leftAt(f, M, s) {
      const G = (gp, o2, hl, shape) => ({ h: { world: true, goal: gunW(M, gp), local: hl, dir: gunD(M, o2.dir), palm: gunD(M, o2.palm) }, shape });
      const side = (h, shape) => ({ h: { world: true, goal: W(h.goal), local: h.local, dir: W(h.dir), palm: W(h.palm) }, shape });
      /** from one wish to another; arc: metres up, out: metres away to his left, on the way */
      const to = (a, b, k, arc = 0, out = 0) => ({ h: { world: true, goal: a.h.goal.clone().lerp(b.h.goal, k).add(W(V(out * Math.sin(Math.PI * k), arc * Math.sin(Math.PI * k), 0))), local: a.h.local.clone().lerp(b.h.local, k), dir: a.h.dir.clone().lerp(b.h.dir, k).normalize(), palm: a.h.palm.clone().lerp(b.h.palm, k).normalize() }, shape: mix(a.shape, b.shape, k) });
      if (f < T0) return to(side(SIDE, RELAX()), G(pullPoint(0), openO, tipLocal, POINT), sm(2, T0, f), 0.06);
      if (f < OPEN_END) {                                   // 1 swing the cylinder out
        const t = f - T0; s.step = "1  open it"; s.swing = g.crane.open * sm(1, 8, t);
        const pull = G(pullPoint(s.swing), openO, tipLocal, POINT);
        return t < 8 ? pull : to(pull, side(POCKET, PINCH.s), sm(8, 12, t));
      }
      if (f < LOADED) {                                     // 2 the cartridges, one by one
        const i = Math.floor((f - OPEN_END) / EACH), t = f - OPEN_END - i * EACH; s.swing = g.crane.open; s.step = `2  bullet ${i + 1}`;
        s.spin = (360 / n) * (i + sm(8, 10.5, t)); s.loaded = i + (t >= 7 ? 1 : 0);
        const behind = G(openC(START + HOLD), insertO, PINCH.mid, PINCH.s), inside = G(openC(IN + HOLD), insertO, PINCH.mid, PINCH.s), pocket = side(POCKET, PINCH.s);
        if (t < 4) { s.bullet = "pinch"; return to(pocket, behind, sm(0, 4, t), 0.045); }
        if (t < 6.5) { s.bullet = "slide"; return to(behind, inside, sm(4, 6, t)); }
        // the last of the way it slides on its own
        if (t < 7) s.bullet = { z: lerp(IN, cy.z0 - 0.0025, 0.6) };
        const open = G(openC(IN + HOLD - 0.012), insertO, PINCH.mid, mix(PINCH.s, RELAX(), 0.35));
        return t < 8 ? to(inside, open, sm(6.5, 8, t)) : to(open, i < n - 1 ? pocket : G(pushPoint(g.crane.open), closeO, tipLocal, POINT), sm(8, EACH, t), 0.035, i < n - 1 ? 0 : 0.07);
      }
      s.loaded = n; s.spin = 360;
      if (f < CLOSED) {                                     // 3 push it shut
        const t = f - LOADED; s.step = "3  close it"; s.swing = g.crane.open * (1 - sm(2, 9, t));
        const push = G(pushPoint(s.swing), closeO, tipLocal, POINT);
        return t < 9 ? push : to(push, G(combMid(0).add(V(0, 0.02, -0.01)), cockO, HAMMER.mid, mix(HAMMER.s, RELAX(), 0.5)), sm(9, 12, t), 0.07, 0.08);
      }
      if (f < COCKED) {                                     // 4 pull the hammer back; the cylinder turns one chamber
        const t = f - CLOSED; s.step = "4  hammer back";
        const k = o.cock ? sm(4, 11, t) : 0; s.cocked = k; s.spin = 360 + (360 / n) * k;
        const open = G(combMid(0).add(V(0, 0.02, -0.01)), cockO, HAMMER.mid, mix(HAMMER.s, RELAX(), 0.5));
        const hold = G(combMid(sm(4, 11, t)), cockO, HAMMER.mid, HAMMER.s);
        if (t < 4) return to(open, hold, sm(0, 3.5, t));
        if (t < 12) return hold;
        const off = G(combMid(1).add(V(0.01, 0.035, -0.02)), cockO, HAMMER.mid, mix(HAMMER.s, RELAX(), 0.5));
        return t < 14 ? to(hold, off, sm(12, 14, t)) : to(off, side(SIDE, RELAX()), sm(14, 18, t));
      }
      s.spin = 360 + (o.cock ? 360 / n : 0); s.cocked = o.cock ? 1 : 0;
      return side(SIDE, RELAX());
    }
    function apply(f) {
      const p = plan(f), s = p.s;
      const first = pose(p.right, null, p.look), gunNow = held(first.frames[0], local);
      const left = leftAt(f, gunNow.M, s);
      const r = pose(p.right, left.h, p.look);
      const fired = o.cock ? sm(p.kickAt - 0.5, p.kickAt + 0.5, f) : 0;
      s.trig = o.cock ? g.trigger.travel * p.press : 0;
      s.cocked *= 1 - fired; s.fired = fired > 0.5 && f < p.kickAt + 7;
      if (f >= COCKED) s.step = s.fired ? "bang" : p.on > 0.6 ? "5  trigger" : "";
      const shape = mix(ready, fire, p.on); shape.splay = fire.splay; shape.thumb = 0; shape.thumbJoints = [0, 0];
      const shapes = [shape, left.shape];
      dress(r.j, shapes, r.frames, [0, 0], f);
      const gun = held(r.frames[0], local);
      // the cartridge in his fingers: at the pinch, lying along the barrel
      let cartridge = null;
      if (s.bullet) {
        const l = gun.local(PINCH.mid.clone().multiplyScalar(SIZE).applyMatrix4(r.frames[1].H));
        cartridge = typeof s.bullet === "object" ? openC(s.bullet.z) : s.bullet === "pinch" ? V(l.x, l.y, l.z - HOLD) : openC(Math.max(START, Math.min(IN, l.z - HOLD)));
      }
      return { r, shapes, gun, state: s, cartridge, left: !!left };
    }
    return { N, ms: 70, yaw: YAW, apply, gun: g, grip, chamberAt: (k, spin) => chamber(LOADQ - (360 / n) * k + spin), marks: { T0, OPEN_END, LOADED, CLOSED, COCKED, AIMED },
      found: { insert: insertO, open: openO, close: closeO, cock: cockO } };
  }
  return { loadCockFire };
}
