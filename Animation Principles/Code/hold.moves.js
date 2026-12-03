// SAVED MOVES, HOLD: turn a rim (steering wheel), hold a rod
// and walk with it. Named by the action: the object and its sizes are inputs.
// The revolver is in revolver.moves.js.
//
//
//   const hold = holdMoves(kit, hands, gait);          // gait only needed for carryRod
//   const seq = hold.turnRim(inputs); for (let f = 0; f < seq.N; f++) seq.apply(f);
//     seq = hold.holdRod(inputs);   seq = hold.carryRod(inputs);
//
// apply(f) poses and dresses him and returns { r (joints, frames, miss), shapes, ... where the object now is }.
// The object is placed FROM the hand as it really stands, so it can never slide through the grip.
// LIMITS: hand places, hand space grip points and seat sizes are Alkemade's.
import * as THREE from "three";
import { V, D, cl, lerp, sm, turnY, TAU } from "./act.kit.js";
import { shapeNew, RELAX, mix, path, SIZE } from "./hand.moves.js";
import { sdRod, sdRing } from "./solids.js";

export const WHEEL = { radius: 0.135, tube: 0.016, tilt: 28, centre: [0, 0.56, 0.25], hip: 0.31, lean: 3, feet: [[-0.085, 0.046, 0.262], [0.085, 0.046, 0.262]], yaw: 32, frames: 48, most: 75, change: 30, home: 20 };
export const ROD = { length: 0.72, radius: 0.014, grip: 0.46, tilt: 14, yaw: 58 };

export function holdMoves(kit, hands, gait) {
  const { T, S0, dress } = kit;
  const { closeOn, handDeep, reachHands } = hands;
  const shoulders = (yaw) => { T.pose(S0({}, yaw)); return ["armR", "armL"].map((n) => T.rig.J[n].getWorldPosition(V()).applyAxisAngle(V(0, 1, 0), -yaw * D)); };
  /** the grip frame of a held object: where it is and how it stands, from the hand frame. x to the palm, y thumb side, z along the fingers */
  const held = (frame, local, mirror = 1) => {
    const o = local.clone().multiplyScalar(SIZE).applyMatrix4(frame.H), col = (n) => V().setFromMatrixColumn(frame.H, n).normalize();
    const y = col(0), z = col(1); z.addScaledVector(y, -y.dot(z)).normalize();
    const x = y.clone().cross(z); if (x.dot(col(2)) * mirror < 0) x.negate();
    const M = new THREE.Matrix4().makeBasis(x, y, z).setPosition(o), inv = M.clone().invert();
    return { M, inv, o, x, y, z, local: (p) => p.clone().applyMatrix4(inv) };
  };

  // ---------------------------------------------------------------- TURN A RIM (steering wheel, valve wheel)
  /** inputs: WHEEL (radius, tube, tilt degrees, centre, hip height, lean, feet, most = degrees turned each way,
   *  change = degrees a hand travels before it lets go and takes the rim again), sdf(point in wheel space turned with the
   *  wheel) for spokes and hub, turn(u) -> degrees, frames. Seated, straight back, one hand changes at a time */
  function turnRim(inputs = {}) {
    const o = { ...WHEEL, ...inputs }, YAW = o.yaw, W = turnY(YAW), N = o.frames, R = o.radius, r0 = o.tube;
    const lean = o.tilt * D, centre = V(...o.centre), n = V(0, Math.sin(lean), -Math.cos(lean)), ex = V(1, 0, 0), ey = V(0, Math.cos(lean), Math.sin(lean));
    const local = V(0, 0.056, 0.019 + (r0 + 0.0075) / SIZE);
    const turn = o.turn || ((u) => o.most * Math.sin(u * TAU));
    // where each hand sits on the rim, frame by frame: it travels with the rim; past `change` it lifts off and comes home
    const HOME = [180 - o.home, o.home], SPAN = 5;
    const plan = (() => {
      const out = [], base = [0, 0], moving = [null, null];
      for (let pass = 0; pass < 2; pass++) for (let f = 0; f < N; f++) {
        const th = turn(f / N), next = turn((f + SPAN) / N);
        const row = [0, 1].map((i) => {
          const m = moving[i];
          if (!m && !moving[1 - i] && Math.abs(th - base[i]) > o.change + i * 8) moving[i] = { from: th - base[i], k: 0, toBase: next };
          if (moving[i]) {
            const mv = moving[i]; mv.k++;
            const k = sm(0, 1, mv.k / SPAN), off = lerp(mv.from, 0, k), lift = Math.sin(Math.PI * cl(mv.k / SPAN));
            if (mv.k >= SPAN) { base[i] = th; moving[i] = null; }
            return { a: HOME[i] + off, lift };
          }
          return { a: HOME[i] + th - base[i], lift: 0 };
        });
        if (pass) out.push({ th, hands: row });
      }
      return out;
    })();
    const toWheel = (p) => turnY(-YAW)(p).sub(centre);
    /** distance to the wheel turned by th */
    const sdAt = (th) => (p) => {
      const q = toWheel(p), x = q.dot(ex), y = q.dot(ey), z = q.dot(n), c = Math.cos(-th * D), s = Math.sin(-th * D);
      const ring = sdRing(q, V(), n, R, r0);
      return o.sdf ? Math.min(ring, o.sdf(V(x * c - y * s, x * s + y * c, z))) : ring;
    };
    const rim = (a) => centre.clone().addScaledVector(ex, R * Math.cos(a * D)).addScaledVector(ey, R * Math.sin(a * D));
    const OPEN = shapeNew({ joints: [[6, 14, 8], [8, 18, 10], [10, 22, 12], [14, 26, 14]], thumb: 0.1, spread: 0.2 });
    function apply(f) {
      const { th, hands: row } = plan[f % N];
      const goals = row.map((h) => {
        const radial = rim(h.a).sub(centre).normalize();
        const goal = rim(h.a).addScaledVector(n, 0.012 * h.lift).addScaledVector(radial, 0.04 * h.lift);
        return { goal: W(goal), local, dir: W(n.clone().negate()), palm: W(radial.negate()) };
      });
      const make = () => ({ ...S0({ "root.y": o.hip - 0.53, "head.y": th * 0.14, "head.x": 4 }, YAW), targets: o.feet.map((p) => W(V(...p))), hips: [o.lean, 0] });
      const r = reachHands(make, goals);
      r.j.bends = { arm0: r.S.c.elbowR, arm1: r.S.c.elbowL, leg0: r.S.c.kneeR, leg1: r.S.c.kneeL };
      const sdf = sdAt(th);
      const grips = [0, 1].map((i) => closeOn(i, r.frames[i], shapeNew({ thumb: 0.1, spread: 0.1, cup: 0.3 }), sdf, { thumbTo: [1, 55, 70] }));
      const shapes = grips.map((g, i) => (row[i].lift ? mix(g.shape, OPEN, cl(row[i].lift * 3)) : g.shape));
      dress(r.j, shapes, r.frames, [0, 0], f);
      return { r, shapes, grips, th, lift: row.map((h) => h.lift), sdf };
    }
    return { N, apply, centre, normal: n, ex, ey, sdAt, plan, inputs: o };
  }

  // ---------------------------------------------------------------- HOLD A ROD (stick, staff, pole) and WALK WITH IT
  /** the closed hand round a rod of radius r: found once, rigid in the hand. -> { local, shape, gaps } */
  function rodGrip(o, frame) {
    const local = rodLocal(o), at = held(frame, local);
    const sdf = (p) => { const l = at.local(p); return sdRod(l, V(0, -o.length * o.grip, 0), V(0, o.length * (1 - o.grip), 0), o.radius); };
    // the thumb: try where it starts and keep the clearest one that still closes on the rod
    let best = null;
    for (const thumb of [0.15, 0.35, 0.55, 0.75]) {
      const g = closeOn(0, frame, shapeNew({ thumb, spread: 0.12, cup: 0.35 }), sdf, { thumbTo: [1, 55, 70] });
      const cost = Math.max(0, handDeep(0, frame, g.shape, sdf, [5]) - 0.0012) * 10 + Math.max(0, g.gaps[4]);
      if (!best || cost < best.cost) best = { cost, g };
    }
    return { local, shape: best.g.shape, gaps: best.g.gaps };
  }
  /** the rod in the world, from the hand frame: its two ends */
  const rodAt = (o, frame, local) => { const at = held(frame, local); return { ...at, ends: [-o.length * o.grip, o.length * (1 - o.grip)].map((y) => at.o.clone().addScaledVector(at.y, y)) }; };
  /** where the rod hand goes, from the shoulder (set space): out to the side, below, ahead */
  const rodHand = (o, sh, swing = 0) => {
    const t = (o.tilt + swing) * D;
    return { goal: sh.clone().add(V(-0.07, -0.2, 0.21 + swing * 0.0012)), dir: V(0, -Math.sin(t), Math.cos(t)), palm: V(1, 0, 0) };
  };
  const rodLocal = (o) => V(0, 0.056, 0.019 + (o.radius + 0.0048) / SIZE);
  /** reach with the wrist straight: point the fingers the way the forearm really lies (set space), then reach again */
  const straight = (o, h, local, make) => {
    const W = turnY(o.yaw);
    let r, dir = h.dir;
    for (let it = 0; it < 4; it++) {
      const palm = V(0, 1, 0).cross(dir).normalize();
      r = reachHands(make, [{ goal: W(h.goal), local, dir: W(dir), palm: W(palm) }, null]);
      const a = turnY(-o.yaw)(r.j.arms[0].along).normalize(), flat = Math.hypot(a.x, a.z), t = Math.asin(-h.dir.y) ;
      const next = V((a.x / flat) * Math.cos(t), -Math.sin(t), (a.z / flat) * Math.cos(t));
      dir = dir.clone().lerp(next, 0.8).normalize();
    }
    return r;
  };

  /** standing: the arm brings the rod up from his side and holds it. inputs: ROD, frames */
  function holdRod(inputs = {}) {
    const o = { ...ROD, frames: 28, ...inputs }, YAW = o.yaw, W = turnY(YAW), local = rodLocal(o), sh = shoulders(YAW)[0];
    const pose = (k) => {
      const h = rodHand(o, sh), low = sh.clone().add(V(-0.1, -0.34, 0.08));
      const goal = low.lerp(h.goal, k);
      return straight(o, { goal, dir: h.dir }, local, () => S0({ "armL.z": 15 }, YAW));
    };
    const grip = rodGrip(o, pose(1).frames[0]), N = o.frames;
    function apply(f) {
      const u = f / N, k = sm(0.1, 0.45, u) * (1 - sm(0.7, 0.98, u));
      const r = pose(k);
      dress(r.j, [grip.shape, RELAX()], r.frames, [0, 0], f);
      return { r, shapes: [grip.shape, RELAX()], rod: rodAt(o, r.frames[0], local) };
    }
    return { N, apply, grip, inputs: o };
  }
  /** walking: the saved walk, the rod hand held in front, the rod nodding a little after each step. inputs: ROD, plan (a gait) */
  function carryRod(inputs = {}) {
    const o = { ...ROD, ...inputs }, YAW = o.yaw, W = turnY(YAW), local = rodLocal(o);
    if (!gait?.gaitState) throw new Error("hold.moves: carryRod needs the gait moves");
    const plan = o.plan || gait.cyclePlan(gait.WALK), N = plan.N;
    const pose = (u, f) => {
      const g = plan.pose(u);
      gait.gaitPose(g, YAW, f);
      const sh = turnY(-YAW)(T.rig.J.armR.getWorldPosition(V()));
      const r = straight(o, rodHand(o, sh, 3 * Math.cos((u * 2 - 0.15) * TAU)), local, () => gait.gaitState(g, YAW));
      r.j.bends = { arm0: r.S.c.elbowR, arm1: r.S.c.elbowL, leg0: r.S.c.kneeR, leg1: r.S.c.kneeL };
      // the free hand keeps the walk's own wrist
      r.frames[1] = T.wrist(1, r.j.arms[1], { roll: 0, bend: 6, side: 0 });
      return { g, r };
    };
    const grip = rodGrip(o, pose(0, 0).r.frames[0]);
    function apply(f) {
      const { g, r } = pose(f / N, f);
      const shapes = [grip.shape, gait.SOFT()];
      dress(r.j, shapes, r.frames, g.feet.map((x) => x.toe), f);
      return { g, r, shapes, rod: rodAt(o, r.frames[0], local) };
    }
    return { N, ms: plan.ms, speed: plan.speed, apply, grip, inputs: o };
  }
  return { turnRim, holdRod, carryRod, held };
}
