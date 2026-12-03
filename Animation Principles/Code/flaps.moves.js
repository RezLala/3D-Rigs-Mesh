// SAVED MOVE, OPEN THE FLAPS: each hand hooks the free edge of a flap from the crease and pulls it open, right then left.
// Named by the action: any two flaps hinged on their outer edges, meeting at a seam (box, carton, lid, shutters).
//
//
//   const seq = flapMoves(kit, hands).openFlaps(inputs);
//   for (let f = 0; f < seq.N; f++) seq.apply(f);          // poses and dresses him; calls inputs.setFlap(i, degrees)
//
// inputs (all optional; defaults are the box): yaw, top (height of the shut flaps), width, depth, z, thickness,
//   wall, seam (metres), rest, pull, fall (flap angles, degrees up and out), setFlap(i, degrees): turns the drawn flap i
//   (0 his right, 1 his left). The scenery is built by the page that calls this, with the same numbers.
// LIMITS: hand places and sizes are Alkemade's. A flap under about 7 cm wide has no room for the hook.
import * as THREE from "three";
import { V, D, cl, turnY, sideOf } from "./act.kit.js";
import { sdBox } from "./solids.js";

export const FLAPS = { yaw: 14, top: 0.655, width: 0.28, depth: 0.18, z: 0.29, thickness: 0.007, wall: 0.008, seam: 0.006, rest: 6, pull: 68, fall: 128 };

export function flapMoves(kit, hands) {
  const { S0, dress } = kit;
  const { band, handDeep, reachHands, pocket, hookShape, OPEN, creaseHookPull } = hands;

  function openFlaps(inputs = {}) {
    const o = { ...FLAPS, ...inputs };
    const YAW = o.yaw, W = turnY(YAW), inSet = (p) => turnY(-YAW)(p);
    const TOP = o.top, BW = o.width, BD = o.depth, Z = o.z, TH = o.thickness, WALL = o.wall, SEAM = o.seam, REST = o.rest;
    const FLAPW = BW / 2 - SEAM / 2, FD = BD - 2 * WALL - 0.002;
  const flapSd = (i, a) => { const s = i ? 1 : -1, at = V(s * BW / 2, TOP + TH / 2, Z); return (p) => { const l = inSet(p).sub(at).applyAxisAngle(V(0, 0, 1), (i ? 1 : -1) * a * D); return sdBox(l, V(-s * FLAPW / 2, 0, 0), FLAPW, TH, FD); }; };
  const edge = (i, a, inward = 0) => { const s = i ? 1 : -1; return V(-s * (FLAPW - inward), 0, 0).applyAxisAngle(V(0, 0, 1), (i ? -1 : 1) * a * D).add(V(s * BW / 2, TOP + TH / 2, Z)); };
  // seen from the front his right hand is on -x: fingers point in across the box, palm down
    const aim = (i, a) => { const s = sideOf(i), roll = (i ? -1 : 1) * a * 0.45 * D, turn = (v) => v.applyAxisAngle(V(0, 0, 1), roll); return { dir: turn(V(-s * 0.72, -0.3, 0.62)).normalize(), palm: turn(V(-s * 0.12, -1, -0.1)).normalize() }; };
  const reachOne = (i, goal, local, a, other) => {
    const mk = (k) => { const o = aim(k, a); return { goal: W(goal), local, dir: W(o.dir), palm: W(o.palm) }; };
    const hands = [0, 1].map((k) => (k === i ? mk(k) : other[k]));
    return reachHands(() => S0({ "spine.x": 7, "head.x": 14 }, YAW), hands);
  };
  const rest = (i) => V(sideOf(i) * 0.175, TOP + 0.09, Z - 0.045);
  const restHand = (i, shape) => ({ goal: W(rest(i)), local: pocket(i, shape), dir: W(aim(i, 0).dir), palm: W(aim(i, 0).palm) });
  // the hook that goes round the flap edge cleanest, found for each hand on the hand itself
  const hooks = [0, 1].map((i) => {
    let best = null;
    for (const k of [10, 25, 40]) for (const m of [60, 75, 90]) for (const t of [35, 55, 70]) for (const dx of [0.004, 0.012, 0.022]) {
      const shape = hookShape(k, m, t), local = pocket(i, shape), goal = edge(i, 30, dx);
      const r = reachOne(i, goal, local, 30, [restHand(0, OPEN), restHand(1, OPEN)]);
      const deep = handDeep(i, r.frames[i], shape, flapSd(i, 30)), under = band(i, shape, 1, 0.85, 1), over = band(i, shape, 1, 0, 0.2);
      const y = (p) => inSet(p.clone().applyMatrix4(r.frames[i].H)).y, tipBelow = y(under.divideScalar(1 / 1)) < edge(i, 30, 0.02).y, baseAbove = y(over) > edge(i, 30, 0.02).y;
      const cost = deep + r.miss[i] + (tipBelow ? 0 : 0.05) + (baseAbove ? 0 : 0.05);
      if (!best || cost < best.cost) best = { cost, shape, local, dx, deep };
    }
    return best;
  });
  const N = 44;                                      // right hand over [0, .5], left over [.4, .9], then hold open
  const PULL = o.pull, FALL = o.fall;
  const act = (i, v) => creaseHookPull(i, v, { hook: hooks[i], rest, edge, top: TOP, z: Z, from: REST, pull: PULL, fall: FALL });
  /** poses him at frame f. -> { r, acts: per hand { goal, a, shape, flap }, angle: [right flap, left flap] degrees } */
  function apply(f) {
    const u = f / (N - 1);
    const acts = [act(0, cl((u - 0.03) / 0.47)), act(1, cl((u - 0.43) / 0.47))];
    const hands = acts.map((x, i) => { const o = aim(i, x.a); return { goal: W(x.goal), local: hooks[i].local, dir: W(o.dir), palm: W(o.palm) }; });
    const r = reachHands(() => S0({ "spine.x": 7, "head.x": 14 }, YAW), hands);
    // a flap that is not held rests, or gives way under whichever fingers press it
    const angle = [0, 1].map((k) => {
      if (acts[k].flap !== null) return acts[k].flap;
      let a = REST; const hit = (v) => Math.max(...[0, 1].map((i) => handDeep(i, r.frames[i], acts[i].shape, flapSd(k, v))));
      while (a > -55 && hit(a) > 0.0012) a -= 1.5;
      return a;
    });
    angle.forEach((a, k) => o.setFlap?.(k, a));
    dress(r.j, acts.map((x) => x.shape), r.frames, [0, 0], f);
    return { r, acts, angle };
  }
    return { N, apply, hooks, flapSd, edge, W, inSet, FLAPW, FD, inputs: o };
  }
  return { openFlaps };
}
