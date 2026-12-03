// SAVED MOVE, LIFT AND TIP (a cup to the mouth, a bottle, a jar): one hand wraps a round thing, raises it toward his face,
// tips it, brings it level and lowers it. Loops. Named by the action: the object is an input.
//
//   const seq = liftMoves(kit, hands).liftAndTip(inputs);
//   for (let f = 0; f < seq.N; f++) seq.apply(f);   // -> { r, shapes, object: { centre, quaternion, sdf, points() }, grip }
//
// inputs: radius, height, taper (bottom radius / top), loop ({ radius, tube } of a side handle, or null), yaw, frames, ms, tip (degrees)
// LIMITS: right hand. The two hand places (low, high) are Alkemade's. The thing starts in his hand: no pick up from a table.
import * as THREE from "three";
import { V, D, TAU, cl, sm, lerp, turnY } from "./act.kit.js";
import { shapeNew, RELAX, SIZE } from "./hand.moves.js";

export const LIFT = { radius: 0.044, height: 0.14, taper: 0.93, loop: { radius: 0.031, tube: 0.008 }, yaw: -30, frames: 24, ms: 100, tip: 22, low: [-0.12, 0.68, 0.235], high: [-0.055, 0.84, 0.285] };

export function liftMoves(kit, hands) {
  const { S0, dress } = kit;
  const { closeOn, handDeep, reachHands } = hands;

  function liftAndTip(inputs = {}) {
    const o = { ...LIFT, ...inputs }, N = o.frames, W = turnY(o.yaw), R = o.radius, H = o.height, loop = o.loop;
    const local = V(0, 0.056, 0.019 + (R + 0.002) / SIZE);
    const at = (u) => { const k = sm(0.12, 0.45, u) - sm(0.62, 0.95, u); return { k, c: V(...o.low).lerp(V(...o.high), k), tip: o.tip * sm(0.38, 0.52, u) - o.tip * sm(0.58, 0.68, u) }; };
    function apply(f) {
      const a = at(f / N), a0 = a.tip * D;
      const dir = W(V(0, Math.sin(a0), Math.cos(a0))), palm = W(V(1, 0, 0)), goal = W(a.c);
      const r = reachHands(() => S0({ "head.x": -4 * a.k, "armL.z": 16 }, o.yaw), [{ goal, local, dir, palm }, null]);
      // the thing sits in the hand as it really stands: centre at the grip point, its axis along the thumb side
      const centre = local.clone().multiplyScalar(SIZE).applyMatrix4(r.frames[0].H);
      const axis = V().setFromMatrixColumn(r.frames[0].H, 0).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), axis);
      const across = V().setFromMatrixColumn(r.frames[0].H, 2).normalize(); across.addScaledVector(axis, -across.dot(axis)).normalize();
      const x0 = V(1, 0, 0).applyQuaternion(q), turn = new THREE.Quaternion().setFromAxisAngle(axis, Math.atan2(x0.clone().cross(across).dot(axis), x0.dot(across)));
      const quaternion = turn.multiply(q), inv = quaternion.clone().invert();
      const sdf = (p) => {
        const l = p.clone().sub(centre).applyQuaternion(inv), dr = Math.hypot(l.x, l.z) - lerp(R * o.taper, R, cl(l.y / H + 0.5)), dy = Math.abs(l.y) - H / 2;
        const body = Math.min(Math.max(dr, dy), 0) + Math.hypot(Math.max(dr, 0), Math.max(dy, 0));
        const hx = l.x - R, hang = loop && hx > 0 ? Math.hypot(Math.hypot(hx, l.y) - loop.radius, l.z) - loop.tube : 1;
        return Math.min(body, hang);
      };
      const grip = closeOn(0, r.frames[0], shapeNew({ thumb: 0.15, spread: 0.12, cup: 0.35 }), sdf), shapes = [grip.shape, RELAX()];
      dress(r.j, shapes, r.frames, [0, 0], f);
      const points = () => { const M = new THREE.Matrix4().compose(centre, quaternion, V(1, 1, 1)), out = []; for (let k = 0; k < 16; k++) for (const y of [-H / 2, 0, H / 2]) out.push(V(R * Math.cos((k * TAU) / 16), y, R * Math.sin((k * TAU) / 16)).applyMatrix4(M)); return out; };
      return { r, shapes, grip, deep: handDeep(0, r.frames[0], grip.shape, sdf), object: { centre, quaternion, sdf, points } };
    }
    return { N, ms: o.ms, apply, inputs: o };
  }
  return { liftAndTip };
}
