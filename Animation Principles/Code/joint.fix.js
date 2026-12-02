// SHAPE FIXES AT BENDING JOINTS, and one-control moves (2 December 2026). Beside body.rules.js.
//  * a fix is driven by the bend itself through a curve that stays flat at first: nothing happens up to 35 degrees,
//    0.55 at 80, full from 115 on
//  * at the elbow or knee the outer corner is pointed out a little, and the inner crease is cleared: each half of the limb
//    stays on its own side of the plane that halves the bend, so the two halves no longer run into each other
//  * drive(value, keys): one value 0..1 plays a stored move on many channels, linear, with hand posing added on top
// A rig calls bendData() once a frame and fixPoint() for every vertex tied to an arm or leg curve.
import * as THREE from "three";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** x through [x, y] keys, straight lines between them, held at both ends */
export function remap(x, keys) {
  if (x <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (x <= keys[i][0]) { const [a, p] = keys[i - 1], [b, q] = keys[i]; return p + (q - p) * ((x - a) / (b - a)); }
  return keys[keys.length - 1][1];
}
/** bend in degrees -> how much of the elbow or knee fix is on */
export const BEND_FIX = [[35, 0], [80, 0.55], [115, 1]];
/** point: how far the outer corner is pushed out, as a share of the limb's radius there. span: how far along the limb curve
 *  the corner reaches either side of the joint. gap: how far off the halving plane the inner skin is left, share of radius */
export const FIX = { point: 0.22, span: 0.12, reach: 0.34, gap: 0.04 };

/** a one-control move. value is held to 0..1; keys: [[at, { channel: degrees }], ...] in rising order of at; a channel a key
 *  leaves out counts as 0 there. base: hand posing, ADDED on top. -> a new flat pose */
export function drive(value, keys, base = {}) {
  const v = cl(value), names = new Set(keys.flatMap(([, p]) => Object.keys(p))), out = { ...base };
  for (const n of names) out[n] = (base[n] || 0) + remap(v, keys.map(([at, p]) => [at, p[n] || 0]));
  return out;
}

/** points: the live limb curve sampled evenly, body end first. bend: degrees. -> what fixPoint needs, or null when the fix is off */
export function bendData(points, bend) {
  const amount = remap(bend, BEND_FIX); if (amount <= 0) return null;
  const n = points.length - 1, joint = points[Math.round(n / 2)];
  const a = points[Math.round(n * 0.2)].clone().sub(joint).normalize(), b = points[Math.round(n * 0.8)].clone().sub(joint).normalize();
  const side = a.clone().sub(b), out = a.clone().add(b).negate();
  if (side.lengthSq() < 1e-6 || out.lengthSq() < 1e-6) return null;
  // crossed, deepest: how many points had run past the halving plane, and how far (m), for checks
  return { amount, joint: joint.clone(), side: side.normalize(), out: out.normalize(), crossed: 0, deepest: 0 };
}

const d = V(), j = V();
/** v: a skinned vertex (changed in place); at: the point of the limb curve it hangs from; u: where that is, 0..1 along the
 *  curve; f: from bendData() */
export function fixPoint(v, at, u, f) {
  const off = Math.abs(u - 0.5); if (off > FIX.reach) return;
  const radius = d.subVectors(v, at).length(); if (radius < 1e-6) return;
  const outer = d.dot(f.out) / radius;
  if (outer > 0) v.addScaledVector(f.out, FIX.point * radius * outer * outer * f.amount * (1 - smooth(0, FIX.span, off)));
  // the inner crease: the near half stays on the body side of the halving plane, the far half on the hand side
  const sign = u < 0.5 ? 1 : -1, depth = sign * j.subVectors(v, f.joint).dot(f.side) - FIX.gap * radius;
  if (depth < 0 && outer < 0) { f.crossed++; f.deepest = Math.max(f.deepest, -depth); }
  if (depth < 0) v.addScaledVector(f.side, -sign * depth * f.amount * smooth(0, 0.35, -outer) * (1 - smooth(FIX.reach * 0.7, FIX.reach, off)));
}
