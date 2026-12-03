// Saved moves for anything with two legs and two wings. Named by the action.
// Pure timing and poses: each returns the state for one frame, which the rig draws.
// Lengths in cm, angles in degrees, frames at 24 fps. Nothing here moves without a cause and rest is still.
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => { t = cl(t); return t * t * (3 - 2 * t); };
export const span = (f, a, b) => ease((f - a) / (b - a));
/** eased keys: list of [frame, value] */
export const keys = (f, list) => { if (f <= list[0][0]) return list[0][1]; for (let i = 1; i < list.length; i++) if (f <= list[i][0]) return lerp(list[i - 1][1], list[i][1], span(f, list[i - 1][0], list[i][0])); return list[list.length - 1][1]; };
/** where a point of the body goes when the body is moved and pitched about `pivot` */
export const bodyPoint = (x, y, body, pivot = [0, 18]) => {
  const a = ((body.pitch || 0) * Math.PI) / 180, dx = x - pivot[0], dy = y - pivot[1];
  return [pivot[0] + dx * Math.cos(a) - dy * Math.sin(a) + (body.x || 0), pivot[1] + dx * Math.sin(a) + dy * Math.cos(a) + (body.y || 0)];
};

/** Walk with a head bob: the head holds still over the ground, then jumps forward, once each step. Planted feet do not
 *  slide.  -> { x (distance walked), body, head, feet: [left, right], tail, length (frames) } */
export function headBobWalk(f, { steps = 6, stepFrames = 12, stride = 9, foot = [2, 0.6], track = 3.8, lift = 2.6, thrust = 0.4 } = {}) {
  const length = steps * stepFrames, last = (steps - 1) * stride;
  // where each foot is after each step: right leads, the last step only brings the feet together
  const spots = [[0, 0]];
  for (let n = 0; n < steps; n++) { const next = [...spots[n]], i = n % 2 ? 0 : 1; next[i] = Math.min((n + 1) * stride, last); spots.push(next); }
  const mid = (n) => (spots[n][0] + spots[n][1]) / 2;
  const t = cl(f / stepFrames, 0, steps), n = Math.min(steps - 1, Math.floor(t)), u = t - n, moving = n % 2 ? 0 : 1;
  const end = n === 0 ? u * u * (2 - u) : n === steps - 1 ? u + u * u - u * u * u : u;        // starts and stops softly
  const x = lerp(mid(n), mid(n + 1), end);
  const feet = [0, 1].map((i) => {
    const side = i ? 1 : -1, k = i === moving ? ease(u) : 0, up = i === moving ? Math.sin(Math.PI * u) : 0;
    return { at: [foot[0] + lerp(spots[n][i], spots[n + 1][i], k) - x, foot[1] + lift * up, track * side], toe: -28 * up };
  });
  const headAt = lerp(mid(n), mid(n + 1), ease(u / thrust)), on = span(f, 0, 6) * (1 - span(f, length - 8, length));
  const hx = (headAt - x - stride * 0.18) * on;
  return { x, length, feet, head: { x: hx, y: -0.25 * Math.abs(hx) }, body: { y: 0.5 * Math.sin(Math.PI * u) * on, pitch: -2 * on }, tail: 3 * Math.sin(Math.PI * u) * on };
}

/** One wing beat, `t` counted in beats (t = 0: wings at the top). Down in the first half, up in the second, one smooth
 *  swing: every value changes without a step The
 *  body rises a little as the wings push down.   -> { wing (both sides), lift (body, cm), pitch (body), tail } */
export function flapBeat(t, { top = 56, bottom = -40, rise = 0.8 } = {}) {
  const a = Math.PI * 2 * t, c = Math.cos(a), s = Math.sin(a), upStroke = Math.max(0, -s) ** 2;   // s > 0 going down
  return {
    wing: { open: 1 - 0.12 * upStroke, flap: (top + bottom) / 2 + ((top - bottom) / 2) * c, tip: 16 * s, sweep: 9 + 5 * upStroke, twist: 36 - 10 * s },
    lift: -rise * c, pitch: s, tail: -4 * s,
  };
}
const SHUT = { open: 0, flap: 0, tip: 0, sweep: 0, twist: 20 };
/** a wing part way between two states */
export const mixWing = (a, b, k) => Object.fromEntries(Object.keys(SHUT).map((n) => [n, lerp(a[n] ?? SHUT[n], b[n] ?? SHUT[n], k)]));
/** legs folded under the tail in flight: a foot state that follows the body */
export const tucked = (body, side, track = 3) => ({ at: [...bodyPoint(-8.5, 8.5, body), track * side], toe: -165 });
const between = (a, b, k) => ({ at: a.at.map((v, i) => lerp(v, b.at[i], k)), toe: lerp(a.toe, b.toe, k) });

/** Take off from standing: wind up (crouch, wings raised), spring off the legs, climb on the down beats.
 *   -> { x, y (path, cm), body, head, wings, feet, tail, fan } ; spring is frame 20 */
export function takeOff(f, { period = 12, reach = 47, speed = 2.1, climb = 1.35 } = {}) {
  const START = 8, SPRING = 20, air = Math.max(0, f - SPRING), gather = span(f, START, 17), go = span(f, SPRING - 2, SPRING + 3);
  const accel = air < 14 ? (air * air) / 28 : air - 7;                             // starts slowly, then holds its speed
  // near the ground the down stroke is shallower, so the wing tips stay clear: reach is the wing's length from the shoulder
  const room = cl((17 + accel * climb + 4 * go) / reach, 0, 1), bottom = -Math.min(40, (Math.asin(room) * 180) / Math.PI);
  const beat = flapBeat(air / period, { bottom }), flying = span(f, SPRING - 1, SPRING + 8);
  const wing = mixWing(mixWing(SHUT, { open: 1, flap: 66, tip: -8, twist: 30 }, gather), beat.wing, flying);
  const body = {
    y: keys(f, [[START, 0], [17, -3.6], [SPRING, 1.2], [SPRING + 4, 0]]) + beat.lift * flying,
    pitch: keys(f, [[START, 0], [17, -5], [SPRING, 22], [SPRING + 20, 14]]) + beat.pitch * flying,
  };
  const feet = [-1, 1].map((side) => between({ at: [2, 0.6, 3.8 * side], toe: 0 }, tucked(body, side), span(f, SPRING + 2, SPRING + 14)));
  return {
    x: accel * speed + 3 * go, y: accel * climb + 4 * go, body, feet, wings: [wing, wing],
    head: { x: keys(f, [[START, 0], [17, -1], [SPRING + 2, 1.5]]), y: -0.7 * beat.lift * flying, pitch: -body.pitch * 0.6 },
    tail: lerp(0, beat.tail, flying) + 10 * gather * (1 - flying) + keys(f, [[SPRING - 4, 0], [SPRING, 15], [SPRING + 8, 15], [SPRING + 18, 0]]), fan: span(f, 12, 24),   // lifted at the spring: clear of the ground
  };
}

/** Knocked out of the air and fighting back: level flight, one sharp jolt at `hit`, wings go loose, it drops, opens
 *  them again and climbs with harder beats.The path is set first.
 *  -> { x, y (path from the start, cm), body, head, wings, feet, tail, fan, eyes, hurt (true from the hit) } */
export function knockedAndRecover(f, { hit = 22, catchAt = 22, period = 12 } = {}) {
  const t = f - hit, back = hit + catchAt;
  const PATH_X = [[0, 0], [hit, 48], [hit + 8, 62], [back, 94], [back + 10, 106], [back + 30, 150], [96, 185]];
  const PATH_Y = [[0, 0], [hit, 0], [hit + 2, 4], [hit + 8, -8], [hit + 16, -34], [back, -55], [back + 5, -59], [back + 14, -46], [96, 14]];
  const path = (list) => {                                                       // a smooth run through the points
    let i = 1; while (i < list.length - 1 && f > list[i][0]) i++;
    const slope = (n) => { const p = list[Math.max(0, n - 1)], q = list[Math.min(list.length - 1, n + 1)]; return (q[1] - p[1]) / (q[0] - p[0]); };
    const [x0, y0] = list[i - 1], [x1, y1] = list[i], h = x1 - x0, u = cl((f - x0) / h), u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * h * slope(i - 1) + (-2 * u3 + 3 * u2) * y1 + (u3 - u2) * h * slope(i);
  };
  const first = flapBeat(f / period), second = flapBeat((f - back) / (period - 2), { top: 64, bottom: -48, rise: 1.2 });
  const loose = span(f, hit, hit + 3) * (1 - span(f, back - 5, back));
  const flutter = t > 0 ? Math.sin(t * 0.45) * Math.exp(-t / 30) : 0;
  const beat = f < hit + 2 ? first : second;
  const limp = (side) => ({ open: 0.62, flap: 38 + side * 14 + 9 * flutter * side, tip: 34, sweep: 14, twist: 45 });
  const caught = span(f, back - 5, back);
  const wings = [-1, 1].map((side) => mixWing(mixWing(first.wing, limp(side), loose), second.wing, caught));
  const body = {
    y: first.lift * (1 - span(f, hit, hit + 3)) + second.lift * caught,
    pitch: keys(f, [[hit - 1, 8], [hit + 1, 34], [hit + 7, -6], [hit + 16, -34], [back - 4, -30], [back + 4, 20], [back + 14, 26], [96, 18]]) + beat.pitch * (1 - loose),
  };
  return {
    x: path(PATH_X), y: path(PATH_Y), body, wings, feet: [-1, 1].map((side) => tucked(body, side)),
    head: { x: keys(f, [[hit - 1, 0], [hit + 2, -3], [hit + 12, -1], [back + 6, 1.5]]), y: keys(f, [[hit, 0], [hit + 6, -2.5], [back - 4, -3], [back + 8, 0]]), pitch: -body.pitch * 0.55 },
    tail: beat.tail * (1 - loose) + 18 * loose, fan: 1,
    eyes: keys(f, [[hit - 1, 1], [hit + 1, 0.12], [back - 6, 0.12], [back, 1]]), hurt: f >= hit,
  };
}

/** a few feathers knocked loose: they fly off from the blow, slow quickly, then sink and swing.
 *  t: frames since the hit; from [x, y] cm. -> list of [[x, y, z] cm, angle (rad), size] */
export function looseFeathers(t, from, { count = 6 } = {}) {
  if (t < 1) return [];
  return Array.from({ length: count }, (_, i) => {
    const a = 0.5 + (i * 2.4) % 5.6, out = (9 + (i % 3) * 4) * (1 - Math.exp(-t / 5)), sink = (0.65 + 0.4 * ((i * 5) % 4) / 3) * Math.max(0, t - 5 - i);
    return [[from[0] + Math.cos(a) * out + 2.5 * Math.sin(t / 7 + i) * cl(t / 20), from[1] + Math.sin(a) * out - sink, 6 + (i % 3) * 2], a + 0.6 * Math.sin(t / 6 + i * 2), 0.8 + (i % 3) * 0.2];
  });
}

/** Stand on one leg: a small hop onto it, the knee gives, one wobble, then still.
 *  -> { body, head, feet: [the lost leg, the standing leg], wings, tail, length } */
export function standOnOneLeg(f, { foot = [2, 0.6], inward = 1.2 } = {}) {
  const y = keys(f, [[8, 0], [14, -2.4], [18, 2], [22, 3], [26, 0], [29, -2.2], [35, 0.7], [41, 0.2]]);
  const hop = f > 17 && f < 26 ? Math.sin((Math.PI * (f - 17)) / 9) : 0;
  const open = keys(f, [[14, 0], [19, 0.28], [27, 0.22], [32, 0]]);
  return {
    body: { y, pitch: keys(f, [[8, 5], [14, -2], [20, 9], [29, -4], [36, 8], [44, 5]]) },
    head: { x: keys(f, [[10, 0], [18, 1.6], [29, -1], [38, 0.4], [44, 0]]), y: 0.5, pitch: keys(f, [[36, 3], [48, 3], [56, -8], [62, 3]]) },
    wings: [0, 1].map(() => ({ open, flap: 20 * open, tip: 0, sweep: 6, twist: 30 })),
    feet: [{ gone: true }, { at: [foot[0], foot[1] + 3 * hop, inward], toe: -20 * hop }],
    tail: keys(f, [[26, 0], [30, -12], [37, 6], [44, 0]]),
  };
}
