// ARM RULES for every rig and every animation.
//  1. the elbow always points outward and down, never inward: swivelArm() turns the whole arm about its shoulder-to-hand line (the hand does not move)
//  2. the hand is bound to the forearm: its twist is the forearm's turn, 85 degrees either side of neutral (180 in all), never free: clampWrist()
//  3. hands hold things with the fingers opening along the side and curling inward round the object: gripPose()
// A rig imports these and calls them; it does not carry its own copies. J is the rig's joint map (armR armL neck elbowR elbowL handR handL).
import * as THREE from "three";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const cl = (x, a, b) => Math.max(a, Math.min(b, x));
/** degrees: forearm twist 85 either side of neutral = 180 in all, wrist bend 65, side-to-side 25 ulnar / 15 radial, elbow swivel up to 180 (an elbow may start anywhere and always ends outward) */
export const ARM_LIMITS = { roll: 85, bend: 65, ulnar: 25, radial: 15, swivel: 180 };

export const bodyFrame = (J, s) => {
  const R = J.armR.getWorldPosition(V()), L = J.armL.getWorldPosition(V()), up = J.neck.getWorldPosition(V()).sub(R.clone().add(L).multiplyScalar(0.5)).normalize();
  const out = R.clone().sub(L); out.addScaledVector(up, -out.dot(up)).normalize(); if (s === "L") out.negate();
  return { up, out, pole: out.clone().multiplyScalar(0.8).addScaledVector(up, -0.4) };
};
const elbowSide = (J, s) => {
  const S0 = J["arm" + s].getWorldPosition(V()), E = J["elbow" + s].getWorldPosition(V()), a = J["hand" + s].getWorldPosition(V()).sub(S0), len = a.length();
  if (len < 1e-4) return null; a.divideScalar(len);
  const v = E.sub(S0); v.addScaledVector(a, -v.dot(a)); return { S0, a, v, len };
};
/** call after the hand is placed. Returns the swivel in degrees (0 when the arm is nearly straight and has no elbow side to turn) */
export function swivelArm(J, s) {
  const e = elbowSide(J, s); if (!e || e.v.length() < 0.004) return 0;
  const { pole } = bodyFrame(J, s), p = pole.clone().addScaledVector(e.a, -pole.dot(e.a)); if (p.length() < 1e-4) return 0;
  const lim = (ARM_LIMITS.swivel * Math.PI) / 180, ang = cl(Math.atan2(e.a.dot(e.v.clone().cross(p)), e.v.dot(p)), -lim, lim);
  const node = J["arm" + s], pq = node.parent.getWorldQuaternion(Q()), wq = node.getWorldQuaternion(Q());
  node.quaternion.copy(pq.clone().invert().multiply(Q().setFromAxisAngle(e.a, ang).multiply(wq))); node.updateMatrixWorld(true);
  return (ang * 180) / Math.PI;
}
/** each elbow's angle from straight outward, degrees (0 outward, 90 level with the arm line, over 100 inward). Run on every still before frames render */
export const checkArms = (J) => ["R", "L"].map((s) => { const e = elbowSide(J, s); if (!e || e.v.length() < 0.004) return 0; const { pole } = bodyFrame(J, s), p = pole.clone().addScaledVector(e.a, -pole.dot(e.a)); return (e.v.angleTo(p) * 180) / Math.PI; });
/** wrist angles held to the limits; the hand twist cannot pass 85 either way */
export const clampWrist = (a) => ({ roll: cl(a.roll || 0, -ARM_LIMITS.roll, ARM_LIMITS.roll), bend: cl(a.bend || 0, -ARM_LIMITS.bend, ARM_LIMITS.bend), side: cl(a.side || 0, -ARM_LIMITS.ulnar, ARM_LIMITS.radial) });
/** finger and thumb curl for holding: kind "bar" (curl follows the radius, metres), "strip" (pinch), "bundle" */
export function gripPose(kind = "bar", radius = 0.02) {
  const c = cl(1.05 - (radius - 0.01) * 9, 0.35, 1);
  return kind === "strip" ? { curl: [0.5, 0.5, 0.45, 0.4], thumb: 0.8, spread: 0.1 } : kind === "bundle" ? { curl: [0.6, 0.6, 0.58, 0.55], thumb: 0.55, spread: 0.5 } : { curl: [c, c, c * 0.97, c * 0.92], thumb: 0.7, spread: 0.2 };
}
