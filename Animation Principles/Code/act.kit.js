// ACTION KIT: what every saved move shares. Posing, dressing the hands, and the measures against the body and objects.
//   const kit = actKit(T, report)      T: makeAlkemade({}), report: an object the measures are written into
import * as THREE from "three";
import { depthInBody, forearmPoints } from "./body.rules.js";

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = Math.PI / 180;
export const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k;
export const sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2;
export const turnY = (yaw) => (v) => v.clone().applyAxisAngle(V(0, 1, 0), yaw * D);
export const MM = (x) => +(x * 1000).toFixed(1);
export const mean = (l) => l.reduce((a, p) => a.add(p), V()).divideScalar(l.length);
export const sideOf = (i) => (i ? 1 : -1);

export function actKit(T, report = {}) {
  const J = () => T.rig.J;
  const worst = (key, v, pick = Math.max) => (report[key] = report[key] === undefined ? v : pick(report[key], v));
  function meshPoints(test, every = 1) {
    const out = [];
    for (const m of T.meshes) if (test(m.userData.name)) { const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i += every) out.push(V().fromBufferAttribute(a, i)); }
    return out;
  }
  const BASE = { "armR.z": 14, "armL.z": 14, elbowR: 10, elbowL: 10, "legR.z": 3, "legL.z": 3, kneeR: 5, kneeL: 5 };
  T.apply({ ...BASE }, 0);
  const RISE = 0.046 - Math.min(T.foot("R").y, T.foot("L").y);     // root.y that stands him with straight legs
  const S0 = (c, yaw, extra = {}) => ({ c: { ...BASE, "root.y": RISE, ...c }, yaw, bow: [[0, 0, 0], [0, 0, 0]], wrist: [0, 0], toe: [yaw ? 6 : 6, -6], pitch: [0, 0], ...extra });
  function dress(j, shapes, frames, toes, time) {
    T.skinTo({ j, face: {}, quiff: 0, squash: 1, pivot: V(), toes, time, hands: [0, 1].map((i) => ({ ...shapes[i], frame: frames[i] })) });
  }
  /** the body, head and sleeves against an object, and the hands and forearms against the body */
  function clearances(j, sdfs, name) {
    const pts = meshPoints((n) => !/^hand/.test(n), 3);
    for (const [what, f] of sdfs) { let m = 0; for (const p of pts) m = Math.max(m, -f(p)); worst(`${name}: body inside ${what} (mm)`, +(m * 1000).toFixed(1)); }
  }
  function handsVsBody(j, name) {
    for (const i of [0, 1]) { const p = [...T.handPoints(i).filter((_, k) => k % 2 === 0), ...forearmPoints(j.arms[i], 0.045)]; worst(`${name}: ${"right left".split(" ")[i]} hand or forearm inside body (mm)`, +(depthInBody(j, T.sizes, p) * 1000).toFixed(1)); }
  }
  return { T, J, report, worst, meshPoints, BASE, RISE, S0, dress, clearances, handsVsBody };
}
