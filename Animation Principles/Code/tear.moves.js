// SAVED MOVE, PINCH BOTH SIDES AND TEAR: a soft bag held by the top of each face, squeeze in, strain, pull apart, it bursts.
// Named by the action: any soft package. What is inside is the page's.
// (open.moves.js has the later tear that goes on to change hands and pour; this one is the tear alone, on any bag shape.)
//
//   const seq = tearMoves(kit, hands).pinchAndTear(inputs);
//   for (let f = 0; f < seq.N; f++) seq.apply(f);       // calls inputs.shape(open, fold), poses and dresses him
//
// inputs: face(side -1|1, u, v, open) -> point of that face, bag space (x through the bag, y up, u across along z) [needed]
//   shape(open, fold: [right, left] points): reshapes the drawn bag. yaw, height, width, topY, z (metres), film (metres),
//   pinchAt (height up the bag 0..1 where the fingers take it)
// LIMITS: hand places and sizes are Alkemade's. The bag is held upright in front of him with its faces left and right.
import { V, D, turnY, sideOf } from "./act.kit.js";
import { SIZE } from "./hand.moves.js";

export const TEAR_BAG = { yaw: 14, height: 0.24, width: 0.17, topY: 0.82, z: 0.3, film: 0.004, pinchAt: 0.86, frames: 40 };

export function tearMoves(kit, hands) {
  const { S0, dress } = kit;
  const { band, handDeep, reachHands, pinchShape, tearAt } = hands;

  function pinchAndTear(inputs = {}) {
    const o = { ...TEAR_BAG, ...inputs };
    if (!o.face) throw new Error("tear.moves: inputs.face is needed");
    const YAW = o.yaw, W = turnY(YAW), inSet = (p) => turnY(-YAW)(p);
    const BH = o.height, TOPY = o.topY, Z = o.z, BW = o.width, PV = o.pinchAt;
    const centre = V(0, TOPY - BH / 2, Z);
  const FILM = o.film;
  const grip = [0, 1].map((i) => {
    const best = pinchShape(i, FILM);
    return best;
  });
  /** how far a face reaches out at a point of the bag (closed) */
  const faceAt = (p) => { const u = p.z / BW + 0.5, v = p.y / BH + 0.5; return u < 0 || u > 1 || v < 0 || v > 1 ? null : Math.abs(o.face(1, u, v, 0).x); };
  const faceSd = (s) => (q) => { const l = inSet(q).sub(V(0, TOPY - BH / 2, Z)), x = faceAt(l); return x === null ? 1 : s * l.x - x; };
  const turned = [0, 1].map((i) => {
    const s = sideOf(i), goal = W(V(s * 0.044, (PV - 0.5) * BH, -0.035).add(V(0, TOPY - BH / 2, Z))), tipA = band(i, grip[i].s, 5, 0.043, 0.06), tipB = band(i, grip[i].s, 1, 0.8, 1);
    let best = null;
    for (const yawIn of [0.2, 0.5, 0.8]) for (const dy of [-0.35, -0.1, 0.15]) for (const roll of [-60, -35, -10, 15, 40, 65]) {
      const dir = V(-s * yawIn, dy, 1).normalize(), palm = V(-s, 0, 0).applyAxisAngle(dir, roll * D); palm.addScaledVector(dir, -palm.dot(dir)).normalize();
      const r = reachHands(() => S0({ "head.x": 10 }, YAW), [0, 1].map((k) => (k === i ? { goal, local: grip[i].mid, dir: W(dir), palm: W(palm) } : null)));
      const at = (p) => inSet(p.clone().multiplyScalar(SIZE / SIZE).applyMatrix4(r.frames[i].H));
      const axis = at(tipA.clone()).sub(at(tipB.clone())).normalize();
      const deep = handDeep(i, r.frames[i], grip[i].s, faceSd(s));
      const cost = deep + r.miss[i] + Math.abs(axis.x) * 0.012;
      if (!best || cost < best.cost) best = { cost, dir, palm, deep };
    }
    return best;
  });
    const N = o.frames;
    /** poses him at frame f. -> { r, fold, open, burst, shapes } */
    function apply(f) {
      const u = f / (N - 1);
    const { squeeze, strain, burst, open } = tearAt(u);
    const fold = [-1, 1].map((s) => V(s * (0.044 + 0.012 * strain - 0.007 * squeeze + open), (PV - 0.5) * BH - 0.004 * squeeze + 0.006 * burst, -0.035));
    o.shape?.(open, fold);
    const aims = [-1, 1].map((s, i) => ({ dir: turned[i].dir.clone(), palm: turned[i].palm.clone().add(V(0, -0.3 * burst, 0)).normalize() }));
    const hands = [0, 1].map((i) => ({ goal: W(fold[i].clone().add(centre)), local: grip[i].mid, dir: W(aims[i].dir), palm: W(aims[i].palm) }));
    const r = reachHands(() => S0({ "head.x": 10 + 4 * burst, "spine.x": 2 + 3 * squeeze }, YAW), hands);
    dress(r.j, grip.map((g) => g.s), r.frames, [0, 0], f);
      return { r, fold, open, burst, shapes: grip.map((g) => g.s) };
    }
    return { N, apply, grip, turned, centre, W, inSet, faceSd, inputs: o };
  }
  return { pinchAndTear };
}
