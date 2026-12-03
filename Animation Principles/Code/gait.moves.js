// SAVED GAITS: walk, run, stairs up and down, with the ankle giving at 70 degrees and a straight back.
//   const gait = gaitMoves(kit)        const p = gait.cyclePlan(gait.WALK)    p.pose(u) -> g    gait.gaitDraw(g, yaw, frame, name, shapes)
// Back: one straight line from the pelvis.
//; the hip height comes from the standing knee, the weight goes over the front foot.
import * as THREE from "three";
import { BALL, TIP, EDGE } from "../Character.Design/Boards/Code/alkemade3d.js";
import { footRoll, ankleAngle } from "./joints3d.js";
import { V, D, cl, lerp, sm, TAU, turnY } from "./act.kit.js";
import { SOFT, FIST } from "./hand.moves.js";

// Walk and run: the hips have their own keys and the knees follow from them.
//   land: knee bend at contact (degrees), which sets the contact height
//   hip:  [u, metres over or under contact] over one step (u 0 to 0.5, repeats): contact, down, passing, up. No averaging.
//   sit:  [u, metres] the hips hang back (-) over the landing foot. roll: heel, flat, heel peel, toe off (degrees).
//   late: frames the head, chest and arms reach their low after the hips. give: [chest tip degrees, head nod degrees, elbow degrees]
export const WALK = {  N: 28, ms: 40, stance: 0.54, front: 0.23, back: -0.23, air: 0, tip: 1, turn: 6, armLag: 0.05, armMid: 3, armSwing: 28, elbow: 18, elbowSwing: 9, hand: SOFT,
  land: 3,
  hip: [[0, 0.004], [0.06, 0.005], [0.27, 0.043]],
  sit: [[0, 0]],
  late: 1.2, give: [0.5, 0.8, 4], sink: 0.002, ease: 0.7,
  roll: [[0, 22], [0.075, 0], [0.22, 0], [0.31, -7], [0.42, -22], [0.54, -42]],
  // [u, forward (not used when ease is set), ankle height, foot pitch]
  swing: [[0.65, 0, 0.138, -34], [0.77, 0, 0.086, -6], [0.9, 0, 0.074, 15]],
  };
export const RUN = {  N: 18, ms: 40, stance: 0.36, front: 0.16, back: -0.27, air: 0.03, tip: 8, turn: 6, armLag: 0.02, armMid: 6, armSwing: 54, elbow: 88, elbowSwing: 13, hand: FIST,
  land: 12,
  hip: [[0, 0], [0.12, -0.025], [0.29, 0.008], [0.42, 0.028]],
  sit: [[0, 0], [0.15, -0.008], [0.36, 0]],
  late: 1.1, give: [1, 1.2, 7], sink: 0.003, ease: 0.6,
  roll: [[0, 9], [0.056, 0], [0.16, -1], [0.22, -12], [0.29, -26], [0.36, -42]],
  swing: [[0.52, 0, 0.235, -50], [0.68, 0, 0.215, -20], [0.85, 0, 0.13, 8]],
  };
const BOOTS = { ball: BALL.boot, tip: TIP.boot, edge: EDGE.boot };
const isFoot = (i) => (n) => new RegExp(`^(boot|sole|foot|toe)${i}$`).test(n);
const THIGH = 0.265, SHIN = 0.255, GROUND = 0.046;
const mod1 = (u) => ((u % 1) + 1) % 1;
function curveAt(keys, u) {
  let i = 0; while (i < keys.length - 2 && u > keys[i + 1][0]) i++;
  const p = (n) => keys[Math.max(0, Math.min(keys.length - 1, n))], [u0, a] = p(i), [u1, b] = p(i + 1), h = u1 - u0, t = cl((u - u0) / h);
  const slope = (n) => (p(n + 1)[1] - p(n - 1)[1]) / (p(n + 1)[0] - p(n - 1)[0] || 1);
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * h * slope(i) + (-2 * t3 + 3 * t2) * b + (t3 - t2) * h * slope(i + 1);
}
/** a curve through the keys that never overshoots them: flat at every low and high. period: it repeats */
function smoothKeys(keys, u, period) {
  const n = keys.length;
  const key = (i) => (period ? [keys[((i % n) + n) % n][0] + Math.floor(i / n) * period, keys[((i % n) + n) % n][1]] : keys[Math.max(0, Math.min(n - 1, i))]);
  let x = period ? ((u % period) + period) % period : cl(u, keys[0][0], keys[n - 1][0]), i = period ? -1 : 0;
  while (key(i + 1)[0] <= x && (period || i < n - 2)) i++;
  const rate = (k) => { const a = key(k), b = key(k + 1); return b[0] === a[0] ? 0 : (b[1] - a[1]) / (b[0] - a[0]); };
  const slope = (k) => { const l = rate(k - 1), r = rate(k); if (l * r <= 0) return 0; const hl = key(k)[0] - key(k - 1)[0], hr = key(k + 1)[0] - key(k)[0]; return (3 * (hl + hr)) / ((2 * hr + hl) / l + (hr + 2 * hl) / r); };
  const [u0, a] = key(i), [u1, b] = key(i + 1), h = u1 - u0, t = cl((x - u0) / h), t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * h * slope(i) + (-2 * t3 + 3 * t2) * b + (t3 - t2) * h * slope(i + 1);
}
/** hip to ankle distance with the knee bent `deg` */
const legLen = (deg) => Math.sqrt(THIGH * THIGH + SHIN * SHIN + 2 * THIGH * SHIN * Math.cos(deg * D));
/** the hip height over an ankle (dz forward of the hip, 12 mm out to the side) that gives this knee bend */
const hipOver = (ankle, hipZ, knee) => ankle.y + Math.sqrt(Math.max(0, legLen(knee) ** 2 - (ankle.z - hipZ) ** 2 - 0.012 ** 2));

export function gaitMoves(kit) {
  const { T, report, worst, meshPoints, BASE, RISE, S0, dress } = kit;
  const HIP0 = (() => { T.apply({ ...BASE }, 0); return T.rig.J.legR.getWorldPosition(V()).y; })();   // hip joint height at root.y = 0
  function checkBack(j, name) {
    const pts = new THREE.CubicBezierCurve3(...j.spine).getPoints(24), a = pts[0], b = pts[24], along = b.clone().sub(a).normalize();
    let bow = 0; for (const p of pts) { const q = p.clone().sub(a); bow = Math.max(bow, q.addScaledVector(along, -q.dot(along)).length()); }
    worst(`${name}: back off a straight line, most (mm)`, +(bow * 1000).toFixed(1));
    worst(`${name}: back lean from upright, most (degrees)`, +(Math.acos(along.y) / D).toFixed(1));
  }
  /** poses him for a gait frame. g: { hipY, hipZ (hip joint, set space), tip, turn, feet [{ pos (set space), pitch, toe }], arm [R,L], elbow [R,L] } */
  /** a foot in the air given more heel: it turns about the ball, so the toes do not dip. deg: its pitch now, d: more, degrees */
  function peel(pos, deg, d) {
    const ball = [BOOTS.ball[0], BOOTS.ball[1] - GROUND], at = (a) => [ball[0] * Math.cos(a) - ball[1] * Math.sin(a), ball[0] * Math.sin(a) + ball[1] * Math.cos(a)];
    const [z0, y0] = at(deg * D), [z1, y1] = at((deg - d) * D);
    return V(pos.x, pos.y + y0 - y1, pos.z + z0 - z1);
  }
  function airFoot(pos, deg, toe) { return { pos, pitch: Math.tan(deg * D), toe, down: false, tip: (d) => airFoot(peel(pos, deg, d), deg - d, toe) }; }
  function gaitPose(g, yaw, f) {
    const W = turnY(yaw);
    let out;
    for (let go = 0; go < 6; go++) {
      out = gaitSolve(g, yaw);
      const h = W(V(0, 0, 1)), bad = g.feet.map((ft, i) => 71 - ankleAngle(T.rig.J, "RL"[i], h, ft.pitch));
      if (Math.max(...bad) <= 0) break;
      g.feet = g.feet.map((ft, i) => (bad[i] > 0 ? ft.tip(bad[i] + 1) : ft));
    }
    return out;
  }
  /** the pose a gait frame asks for, before posing: a move may add S.arms to it (a hand that carries while he walks) */
  function gaitState(g, yaw) {
    const W = turnY(yaw);
    const c = { "root.y": g.hipY - HIP0, "root.z": 0, "spine.y": -g.turn * 2.2, "head.x": -g.tip + (g.nod || 0), "head.y": g.turn * 1.2, sink: g.sink || 0,
      "armR.x": g.arm[0], "armL.x": g.arm[1], "armR.z": 16, "armL.z": 16, elbowR: g.elbow[0], elbowL: g.elbow[1] };
    g.feet = g.feet.map((ft, i) => {
      if (ft.down) return ft;
      const hip = V(i ? 0.074 : -0.074, g.hipY, g.hipZ), to = ft.pos.clone().sub(hip), most = legLen(4);
      return to.length() <= most ? ft : { ...ft, pos: hip.addScaledVector(to.normalize(), most) };
    });
    const root = W(V(0, 0, g.hipZ));
    const S = S0(c, yaw, { targets: g.feet.map((x) => W(x.pos)), pitch: g.feet.map((x) => x.pitch), toe: [3, -3], kneeMin: 3, hips: [g.tip, g.turn], at: [root.x, 0, root.z] });
    return S;
  }
  function gaitSolve(g, yaw) {
    const S = gaitState(g, yaw), j = T.pose(S);
    j.bends = { arm0: S.c.elbowR, arm1: S.c.elbowL, leg0: S.c.kneeR, leg1: S.c.kneeL };
    return { j, S };
  }
  function gaitDraw(g, yaw, f, name, shapes) {
    const { j, S } = gaitPose(g, yaw, f);
    const frames = [0, 1].map((i) => T.wrist(i, j.arms[i], { roll: 0, bend: 6, side: 0 }));
    dress(j, shapes, frames, g.feet.map((x) => x.toe), f);
    checkBack(j, name);
    return { j, S };
  }
  function footChecks(name, g, yaw, S, ground) {
    const W = turnY(yaw), h = W(V(0, 0, 1));
    g.feet.forEach((ft, i) => {
      const side = i ? "left" : "right", pts = meshPoints(isFoot(i));
      worst(`${name}: ${side} ankle miss (mm)`, +(T.foot("RL"[i]).distanceTo(W(ft.pos)) * 1000).toFixed(1));
      const knee = S.c["knee" + "RL"[i]];
      worst(`${name}: knee bend most (degrees)`, Math.round(knee)); worst(`${name}: knee bend least (degrees)`, Math.round(knee), Math.min);
      const a = ankleAngle(T.rig.J, "RL"[i], h, ft.pitch);
      worst(`${name}: ankle angle smallest (degrees, limit 70)`, Math.round(a), Math.min);
      if (ft.down) {
        const gap = Math.min(...pts.map((p) => p.y)) - ground(i);
        worst(`${name}: ${side} planted sole above ground, most (mm)`, +(gap * 1000).toFixed(1));
        worst(`${name}: ${side} planted sole above ground, least (mm)`, +(gap * 1000).toFixed(1), Math.min);
      }
    });
  }

  /** a walk or run cycle on the spot (the ground moves back `speed` metres a cycle). o: WALK or RUN, or your own */
  function cyclePlan(o) {
    const N = o.N, STANCE = o.stance, SPEED = (o.front - o.back) / STANCE;
    const fwd = V(0, 0, 1);
    const planted = (i, q, extra = 0, from) => { const x = i ? 0.062 : -0.062, roll = (from === undefined ? smoothKeys(o.roll, q) : from) - extra; const r = footRoll(V(x, GROUND, o.front - SPEED * q), fwd, i, { roll }, BOOTS); return { pos: r.pos, pitch: r.pitch, toe: Math.max(0, -roll), down: true, tip: (d) => planted(i, q, d + 0, roll) }; };
    const footAt = (i, q) => {
      if (q <= STANCE) return planted(i, q);
      const off = planted(i, STANCE), on = planted(i, 0), mid = o.swing;
      const keysZ = [[STANCE, off.pos.z], ...mid.map((m) => [m[0], m[1]]), [1, on.pos.z]], keysY = [[STANCE, off.pos.y], ...mid.map((m) => [m[0], m[2]]), [1, on.pos.y]];
      const deg = curveAt([[STANCE, smoothKeys(o.roll, STANCE)], ...mid.map((m) => [m[0], m[3]]), [1, smoothKeys(o.roll, 0)]], q);
      // forward: the foot travels through the air in one sweep (its own speed over the ground, eased only a little), so the stride never stalls
      const t = (q - STANCE) / (1 - STANCE), sweep = lerp(t, t * t * (3 - 2 * t), o.ease || 0), travel = on.pos.z - off.pos.z + SPEED * (1 - STANCE);
      const z = o.ease === undefined ? curveAt(keysZ, q) : off.pos.z + travel * sweep - SPEED * (q - STANCE);
      return airFoot(V(i ? 0.062 : -0.062, curveAt(keysY, q), z), deg, Math.max(0, -smoothKeys(o.roll, STANCE)) * (1 - sm(STANCE, STANCE + 0.12, q)));
    };
    // the hips: their own keys over the contact height; a standing leg can never be asked past straight
    const contact = hipOver(planted(0, 0).pos, 0, o.land);
    const most = (u) => Math.min(9, ...[mod1(u), mod1(u + 0.5)].map((q, i) => (q <= STANCE ? hipOver(planted(i, q).pos, smoothKeys(o.sit, u, 0.5), 3) : 9)));
    const wanted = (u) => contact + smoothKeys(o.hip, u, 0.5);
    const hipAt = (u) => { const w = wanted(u), m = most(u), k = 0.004, h = cl(0.5 + (0.5 * (m - w)) / k); return lerp(m, w, h) - k * h * (1 - h); };
    const heights = o.hip.map((x) => x[1]), mid = (Math.max(...heights) + Math.min(...heights)) / 2, half = (Math.max(...heights) - Math.min(...heights)) / 2;
    /** 1 at the bottom of the bounce, -1 at the top, `frames` after the hips */
    const low = (u, frames) => cl((mid - smoothKeys(o.hip, u - frames / N, 0.5)) / half, -1, 1);
    const pose = (u) => {
        const swing = Math.cos((u - o.armLag) * TAU);                  // 1: the right heel has just landed, the left arm is forward
        const turn = o.turn * Math.cos(u * TAU);                      // the hip of the leading foot comes forward
        // follow through: chest first, then the head and the arms; the head also rides the neck a frame or two behind
        const chest = low(u, o.late * 0.7), head = low(u, o.late), arms = low(u, o.late);
        const sink = cl(smoothKeys(o.hip, u, 0.5) - smoothKeys(o.hip, u - o.late / N, 0.5), -1, 1);
        const g = { hipY: hipAt(u), hipZ: smoothKeys(o.sit, u, 0.5), tip: o.tip + o.give[0] * chest, turn, feet: [footAt(0, u), footAt(1, mod1(u + 0.5))],
          nod: o.give[1] * head, sink: cl(sink * 0.6, -o.sink, o.sink),
          arm: [o.armMid - o.armSwing * swing, o.armMid + o.armSwing * swing],
          elbow: [o.elbow - o.elbowSwing * swing - o.give[2] * arms, o.elbow + o.elbowSwing * swing - o.give[2] * arms] };
      return g;
    };
    return { N, ms: o.ms, speed: SPEED, step: SPEED / 2, pose };
  }

  /** stairs. way: +1 up, -1 down. One pass climbs two steps. The scene builds steps DEEP by HIGH with step k's front at z = k * DEEP */
  function stairPlan(way) {
    const N = 30, DEEP = 0.25, HIGH = 0.095 * way, IN = way > 0 ? 0.062 : 0.06;
    const spot = (i, n) => V(i ? 0.066 : -0.066, n * HIGH + GROUND, n * DEEP + IN);
    const fwd = V(0, 0, 1);
    const land = way > 0 ? 0 : -22;                   // going down the ball touches first, then the heel lowers
    const push = way > 0 ? -28 : -20;                 // the heel leaves the step before the foot does
    const SWING = 0.42;
    const planted = (i, n, roll) => { const r = footRoll(spot(i, 0), fwd, i, { roll }, BOOTS); return { pos: r.pos.clone().add(spot(i, n).sub(spot(i, 0))), pitch: r.pitch, toe: Math.max(0, -roll), down: true, tip: (d) => planted(i, n, roll - d) }; };
    /** foot i: stands on step n, swings over [from, from + SWING] to step n + 2 */
    const footAt = (i, n, from, u) => {
      // `since`: how long this foot has stood after its last landing, `s`: how far through the swing
      const s = (u - from) / SWING;
      if (s <= 0) { const since = u - from - SWING + 1; const roll = u > from - 0.1 ? push * sm(from - 0.1, from, u) : land * (1 - sm(0, 0.11, since)); return planted(i, n, roll); }
      if (s >= 1) return planted(i, n + 2, land * (1 - sm(0, 0.11, u - from - SWING)));
      const a = planted(i, n, push), b = planted(i, n + 2, land);
      const mid = way > 0 ? [[0.24, 0.10, 0.185, -30], [0.5, 0.22, 0.275, -12], [0.78, 0.43, 0.285, -2]]       // forward from the start, up, over the edge, down on to the tread
        : [[0.1, 0.068, 0.138, -14], [0.22, 0.1, 0.14, -4], [0.5, 0.31, 0.105, -8], [0.76, 0.49, 0.005, -16], [0.9, 0.575, -0.075, -20]];
      const at = (z) => n * DEEP + z, high = (y) => n * HIGH + y;
      const z = curveAt([[0, a.pos.z], ...mid.map((m) => [m[0], at(m[1] - 0.0)]), [1, b.pos.z]], s);
      const y = curveAt([[0, a.pos.y], ...mid.map((m) => [m[0], high(m[2])]), [1, b.pos.y]], s);
      const deg = curveAt([[0, push], ...mid.map((m) => [m[0], m[3]]), [1, land]], s);
      return airFoot(V(spot(i, n).x, y, z), deg, Math.max(0, -push) * (1 - sm(0, 0.3, s)) + Math.max(0, -land) * sm(0.72, 0.94, s));
    };
    const feetAt = (u) => [footAt(0, 0, 0.05, u), footAt(1, 1, 0.55, u)];
    // hips: steady forward; the height rises or lowers mostly as the standing leg straightens or folds
    const half = way > 0 ? [[0, 0], [0.1, 0.1], [0.2, 0.42], [0.32, 0.86], [0.42, 1], [0.5, 1]] : [[0, 0], [0.1, 0.06], [0.2, 0.3], [0.32, 0.74], [0.42, 1], [0.5, 1]];
    const base = way > 0 ? 0.548 : 0.462;
    const rise = (u) => { const v = u - 0.02, h = Math.floor(v / 0.5); return (h + curveAt(half, v - h * 0.5)) * HIGH; };
    const pose = (u) => {
      const feet = feetAt(u), swing = Math.cos((u - 0.1) * TAU);
        const hipZ = 0.17 + u * 2 * DEEP;
        let hipY = base + rise(u);
        for (const ft of feet) if (ft.down) hipY = Math.min(hipY, hipOver(ft.pos, hipZ, 4));
        const g = { hipY, hipZ, tip: way > 0 ? 7 : 1, turn: 3 * swing, feet,
          arm: [4 - 17 * swing * way, 4 + 17 * swing * way], elbow: [24 - 7 * swing, 24 + 7 * swing] };
        if (way < 0) g.arm = [4 + 15 * swing, 4 - 15 * swing];
      return g;
    };
    return { N, ms: 60, DEEP, HIGH, IN, pose, ground: (g, i) => Math.round((g.feet[i].pos.z - IN) / DEEP) * HIGH };
  }

  return { WALK, RUN, SOFT, FIST, BOOTS, isFoot, gaitState, gaitPose, gaitDraw, footChecks, checkBack, cyclePlan, stairPlan };
}
