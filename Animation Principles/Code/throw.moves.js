// SAVED MOVE, THROW OVERARM: wind up back, step onto the opposite foot, hips, chest, upper arm, forearm and hand break one
// after another, let go, the object flies under gravity at the hand's own speed, bounces, rolls and rests; the arm follows
// through across him and settles. Named by the action: the object is an input (its radius).
//
//
//   const seq = throwMoves(kit, hands).throwOverarm(inputs);
//   for (let f = 0; f < seq.N; f++) seq.apply(f);       // poses and dresses him -> { r, shapes, object (world), held }
//
// inputs (all optional): yaw, radius, frames, ms, step (metres the front foot goes), power (1 = the ball leaves at the hand's own speed),
//   tail (frames after he is home, for the ball), bounce, keep, squash, stretch. apply(f).form = { along, across, axis }: give the object that shape; seq.hops: hop heights.
// LIMITS: right handed. The arm keys are Alkemade's. A round object; others use their half width and do not tumble truly.
import { V, cl, sm, turnY } from "./act.kit.js";
import { shapeNew, mix, SIZE } from "./hand.moves.js";
import { ankleAngle, footRoll } from "./joints3d.js";
import { BALL, TIP, EDGE } from "../Character.Design/Boards/Code/alkemade3d.js";

export const THROW = { yaw: 76, radius: 0.034, frames: 52, tail: 26, ms: 60, step: 0.17, power: 0.5, bounce: 0.74, keep: 0.58, squash: 0.38, stretch: 0.32 };
// power 0.5 keeps the landing in a medium shot. bounce: height speed kept at a hit; keep: forward speed kept; squash and stretch: most (0 = a hard ball)

/** Catmull Rom through [u, value] keys, flat at both ends */
function curve(keys, u) {
  const n = keys.length;
  if (u <= keys[0][0]) return keys[0][1];
  if (u >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0; while (u > keys[i + 1][0]) i++;
  const [u0, a] = keys[i], [u1, b] = keys[i + 1], h = u1 - u0, t = (u - u0) / h, t2 = t * t, t3 = t2 * t;
  const slope = (k) => (k <= 0 || k >= n - 1 ? 0 : (keys[k + 1][1] - keys[k - 1][1]) / (keys[k + 1][0] - keys[k - 1][0]));
  return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * h * slope(i) + (-2 * t3 + 3 * t2) * b + (t3 - t2) * h * slope(i + 1);
}
// times: ready 0.06, wound back 0.34, cocked 0.43, let go 0.53, across him 0.66, back 0.95
const KEYS = {
  "armR.x": [[0.06, 14], [0.34, -28], [0.43, -4], [0.53, 112], [0.66, 52], [0.95, 14]],
  "armR.z": [[0.06, 16], [0.34, 76], [0.43, 92], [0.53, 50], [0.66, 6], [0.95, 16]],
  elbowR: [[0.06, 55], [0.34, 80], [0.43, 105], [0.53, 24], [0.66, 30], [0.95, 55]],
  twR: [[0.06, 0], [0.34, 55], [0.43, 80], [0.53, 12], [0.66, -10], [0.95, 0]],
  "armL.x": [[0.06, 8], [0.34, 70], [0.43, 82], [0.55, 18], [0.68, -12], [0.95, 8]],
  "armL.z": [[0.06, 14], [0.34, 22], [0.43, 24], [0.55, 26], [0.68, 24], [0.95, 14]],
  elbowL: [[0.06, 14], [0.34, 18], [0.43, 22], [0.55, 70], [0.68, 55], [0.95, 14]],
  wrist: [[0.06, 0], [0.34, -20], [0.45, -45], [0.55, 5], [0.68, 30], [0.95, 0]],
  hipTurn: [[0.06, 0], [0.34, -24], [0.42, -18], [0.52, 12], [0.66, 18], [0.95, 0]],
  chestTurn: [[0.06, 0], [0.36, -22], [0.45, -20], [0.54, 14], [0.68, 22], [0.95, 0]],
  tip: [[0.06, 1], [0.34, -6], [0.45, -3], [0.55, 12], [0.68, 18], [0.95, 1]],
  hipZ: [[0.06, 0], [0.3, -0.03], [0.42, 0.02], [0.55, 0.09], [0.68, 0.11], [0.95, 0]],
  dip: [[0.06, 0.004], [0.3, 0.012], [0.45, 0.026], [0.55, 0.022], [0.68, 0.028], [0.95, 0.004]],
  heel: [[0.44, 0], [0.56, -18], [0.68, -32], [0.8, -14], [0.93, 0]],     // the back heel comes up as the weight goes over
  head: [[0.06, 0], [0.34, 18], [0.52, -6], [0.68, -12], [0.95, 0]],
};

export function throwMoves(kit, hands) {
  const { T, S0, RISE, dress } = kit;
  const { closeOn } = hands;

  function throwOverarm(inputs = {}) {
    const o = { ...THROW, ...inputs }, YAW = o.yaw, W = turnY(YAW), R = o.radius, N = o.frames, END = o.frames + o.tail, dt = o.ms / 1000;     // N: his own movement; END adds frames for the ball
    const local = V(0, 0.054, 0.019 + (R + 0.002) / SIZE);
    const k = (name, u) => curve(KEYS[name], u);
    /** the front foot: steps out, takes the weight, comes home at the end */
    const front = (u) => {
      const out = sm(0.2, 0.42, u), home = sm(0.76, 0.93, u);
      const lift = 0.045 * Math.sin(Math.PI * cl((u - 0.2) / 0.22)) + 0.03 * Math.sin(Math.PI * cl((u - 0.76) / 0.17));
      return { z: o.step * (out - home), lift };
    };
    const pose = (u) => {
      const ft = front(u), hipZ = k("hipZ", u), at = W(V(0, 0, hipZ));
      const c = { "root.y": RISE - k("dip", u), "spine.y": k("chestTurn", u), "head.y": k("head", u), "head.x": -k("tip", u) * 0.6 };
      for (const n of ["armR.x", "armR.z", "elbowR", "twR", "armL.x", "armL.z", "elbowL"]) c[n] = k(n, u);
      // each foot's heel comes up as far as it must for the ankle never to close past 70 degrees (air feet only tip)
      const BOOTS = { ball: BALL.boot, tip: TIP.boot, edge: EDGE.boot }, spots = [V(-0.092, 0.046, -0.02), V(0.09, 0.046, ft.z)];
      const roll = [k("heel", u), 0];
      let S, j, targets, feet;
      for (let go = 0; go < 6; go++) {
        feet = spots.map((p, i) => footRoll(p, V(0, 0, 1), i, { roll: roll[i] }, BOOTS));
        targets = [W(feet[0].pos), W(feet[1].pos.clone().add(V(0, ft.lift, 0)))];
        S = S0({ ...c }, YAW, { targets, pitch: feet.map((x) => x.pitch), kneeMin: 3, hips: [k("tip", u), k("hipTurn", u)], at: [at.x, 0, at.z] });
        j = T.pose(S);
        const short = feet.map((x, i) => 71 - ankleAngle(T.rig.J, "RL"[i], W(V(0, 0, 1)), x.pitch));
        if (Math.max(...short) <= 0) break;
        short.forEach((d, i) => { if (d > 0) roll[i] -= d + 1; });
      }
      j.bends = { arm0: S.c.elbowR, arm1: S.c.elbowL, leg0: S.c.kneeR, leg1: S.c.kneeL };
      const frames = [T.wrist(0, j.arms[0], { roll: 0, bend: k("wrist", u), side: 0 }), T.wrist(1, j.arms[1], { roll: 0, bend: 4, side: 0 })];
      return { j, S, frames, targets, pitch: feet.map((x) => x.pitch), toes: roll.map((r) => Math.max(0, -r)) };
    };
    const inHand = (frame) => local.clone().multiplyScalar(SIZE).applyMatrix4(frame.H);
    // the closed hand round the object, found once and rigid in the hand
    const p0 = pose(0.06), c0 = inHand(p0.frames[0]);
    const grip = closeOn(0, p0.frames[0], shapeNew({ thumb: 0.25, spread: 0.3, cup: 0.5 }), (p) => p.distanceTo(c0) - R, { thumbTo: [1, 55, 70] });
    const OPEN = shapeNew({ joints: [[2, 6, 4], [3, 8, 4], [5, 10, 6], [8, 14, 8]], thumb: 0.05, spread: 0.35 });
    const EASY = shapeNew({ joints: [[14, 20, 12], [18, 26, 16], [22, 30, 18], [26, 34, 20]], thumb: 0.3, thumbJoints: [5, 12], spread: 0.2 });
    // let go where the hand moves fastest forward and still not downward
    const path = Array.from({ length: N }, (_, f) => inHand(pose(f / N).frames[0]));
    const speed = (f) => path[f].clone().sub(path[f - 1]).divideScalar(dt);
    const ahead = W(V(0, 0, 1));
    let release = null, best = -Infinity;
    for (let f = Math.round(0.47 * N); f <= Math.round(0.6 * N); f++) { const v = speed(f), s = v.dot(ahead) - 1.5 * Math.max(0, -v.y); if (s > best) { best = s; release = f; } }
    const v0 = speed(release).multiplyScalar(o.power);
    // flight, principles 1, 6, 7, 9: arcs under gravity, each hop lower and shorter, a flat drawing on every hit, stretched
    // along its path from its up and down speed (none at the top of a hop), then a roll that slows to rest. Volume kept.
    const form = (along, axis) => ({ along, across: 1 / Math.sqrt(along), axis });
    const flight = [{ p: path[release].clone(), form: form(1, V(0, 1, 0)), hit: false }], hops = [];
    {
      const p = path[release].clone(), v = v0.clone(), STEPS = 24, h = dt / STEPS;
      let rolling = false, high = p.y;
      for (let f = release + 1; f < END; f++) {
        let hit = null;
        for (let i = 0; i < STEPS; i++) {
          if (!rolling) v.y -= 9.81 * h;
          p.addScaledVector(v, h); high = Math.max(high, p.y);
          if (!rolling && p.y <= R && v.y < 0) {
            const speed = -v.y;
            p.y = R; hit = { at: p.clone(), speed }; hops.push(+(high - R).toFixed(3)); high = R;
            v.y = speed * o.bounce; v.x *= o.keep; v.z *= o.keep;
            if (v.y < 0.7) { v.y = 0; rolling = true; }
          }
          if (rolling) { p.y = R; const sp = Math.hypot(v.x, v.z), left = Math.max(0, sp - 1.1 * h); v.x *= sp ? left / sp : 0; v.z *= sp ? left / sp : 0; }
        }
        if (hit) {                                   // the drawing of this frame is the hit itself, flat on the floor
          const along = 1 - o.squash * cl(hit.speed / 4);
          flight.push({ p: hit.at.setY(R * along), form: form(along, V(0, 1, 0)), hit: true });
          continue;
        }
        const along = rolling ? 1 : 1 + o.stretch * cl((Math.abs(v.y) - 0.4) / 3.2), axis = along > 1 ? v.clone().normalize() : V(0, 1, 0);
        const q = p.clone(), up = R * Math.hypot(along * axis.y, (1 / Math.sqrt(along)) * Math.sqrt(Math.max(0, 1 - axis.y * axis.y)));
        q.y = Math.max(q.y, up);                    // a long ball near the floor stays on it
        flight.push({ p: q, form: form(along, axis), hit: false });
      }
    }
    function apply(f) {
      const u = Math.min(f, N - 1) / N, q = pose(u), held = f <= release;
      const open = sm(release / N - 0.001, release / N + 0.035, u), again = sm(0.7, 0.95, u);
      const shape = held ? grip.shape : mix(mix(grip.shape, OPEN, open), EASY, again);
      const shapes = [shape, EASY];
      dress(q.j, shapes, q.frames, q.toes, f);
      const object = held ? inHand(q.frames[0]) : flight[f - release].p.clone(), shapeOfIt = held ? form(1, V(0, 1, 0)) : flight[f - release].form, hit = !held && flight[f - release].hit;
      const ankle = Math.min(...[0, 1].map((i) => ankleAngle(T.rig.J, "RL"[i], ahead, q.pitch[i])));
      return { r: q, shapes, object, form: shapeOfIt, hit, held, ankle, miss: [0, 1].map((i) => T.foot("RL"[i]).distanceTo(q.targets[i])) };
    }
    return { N: END, ms: o.ms, apply, hops, release, velocity: v0, grip, radius: R, ahead, inputs: o };
  }
  return { throwOverarm };
}
