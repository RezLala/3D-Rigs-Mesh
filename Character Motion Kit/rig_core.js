// Character Motion Kit: the skeleton every rig shares (18 Nov 2026). three.js groups with named joints; a look (rig_toon.js,
// rig_stick.js, or your own) adds meshes to these joints. The figure faces +Z; its left side is +X; feet on y = 0.
//
// Joint tree:  place > root > hips > spine > chest > neck > head
//                                          chest > shoulderL/R > armL/R > elbowL/R > handL/R > gripL/R
//                              hips > legL/R > kneeL/R > footL/R
// A clip channel lands on a joint like this (motion.js CHANNELS):
//   root.x/y/z -> root.position (m)       root.rx/ry/rz -> root rotation about the feet (deg)
//   spine.x/y/z -> spine rotation (bend forward +, twist, side)   squash -> spine scale y (x and z keep the volume)
//   shoulders -> both shoulders up (m)    head.x/y/z -> nod down +, turn to the figure's left +, tilt
//   armL/R.x -> raise forward (0 hangs, 90 ahead, 180 up)   armL/R.z -> raise out to the side   elbowL/R -> bend
//   legL/R.x -> swing forward +           legL/R.z -> out to the side   kneeL/R -> bend (the shin goes back)
//   eyes.x/y, lid -> kept in rig.face for the look to draw
import * as THREE from "three";

export const DIM = { hip: 0.75, thigh: 0.38, shin: 0.37, spine: 0.40, neck: 0.05, upper: 0.28, fore: 0.28, shoulderW: 0.17, hipW: 0.09 };
const R = Math.PI / 180;

/** Expressions (18 Nov 2026, face notes): the eye kind, brows [inner, outer] in face units (1 u = 1 percent of the
 *  head width; + = down; "one" lifts one brow), the default mouth, eye size, and face marks. Names and eye and mouth kinds
 *  follow the classic cartoon face set: angry inner ends down, shock both up 10 to 14 u, doubt one brow up 8 u, sad inner up. */
export const EXPRESSIONS = {
  neutral: { eyes: "dot", brow: [0, 0], mouth: "dash" }, deadpan: { eyes: "lid", brow: [1, 1], mouth: "dash" },
  stern: { eyes: "lid", brow: [3, -2], mouth: "frown" }, angry: { eyes: "slit", brow: [9, -5], mouth: "teeth", marks: ["vein"] },
  grumpy: { eyes: "lid", brow: [4, -3], mouth: "frown" }, sly: { eyes: "slit", brow: [3, -2], mouth: "smirk" },
  smug: { eyes: "lid", brow: [-1, -4], mouth: "smirk" }, smile: { eyes: "dot", brow: [0, 0], mouth: "smile" },
  smile_closed: { eyes: "happy", brow: [0, -1], mouth: "smile" }, grin: { eyes: "happy", brow: [-3, -3], mouth: "grin" },
  laugh: { eyes: "happy", brow: [-5, -4], mouth: "laugh" }, relief: { eyes: "happy", brow: [-2, 1], mouth: "smileWide" },
  nervous: { eyes: "small", brow: [-3, 2], mouth: "wave" }, worried: { eyes: "small", brow: [-6, 3], mouth: "wave", marks: ["sweat"] },
  shock: { eyes: "shock", brow: [-12, -11], mouth: "O" }, scared: { eyes: "shock", brow: [-10, 4], mouth: "scream", marks: ["sweat"] },
  doubt: { eyes: "dot", brow: [-1, -2], mouth: "dash", one: -8 }, think: { eyes: "lid", brow: [-1, -2], mouth: "dash", one: -6 },
  sad: { eyes: "small", brow: [-5, 3], mouth: "frown" }, cry: { eyes: "squeeze", brow: [-6, 4], mouth: "frown", marks: ["tear"] },
  dazed: { eyes: "spiral", brow: [-3, 2], mouth: "wave" }, pained: { eyes: "squeeze", brow: [-3, 2], mouth: "teeth", marks: ["sweat"] },
  embarrassed: { eyes: "happy", brow: [-3, 2], mouth: "wave", marks: ["blush", "sweat"] },
};
export const exprOf = (n) => EXPRESSIONS[n] || EXPRESSIONS.neutral;

export function makeSkeleton(dim = DIM) {
  const J = {};
  const g = (name, parent, x, y, z) => { const o = new THREE.Group(); o.name = name; o.position.set(x, y, z); if (parent) parent.add(o); J[name] = o; return o; };
  const place = g("place", null, 0, 0, 0), root = g("root", place, 0, 0, 0); root.rotation.order = "YXZ";
  const hips = g("hips", root, 0, dim.hip, 0), spine = g("spine", hips, 0, 0, 0), chest = g("chest", spine, 0, dim.spine, 0);
  g("neck", chest, 0, dim.neck, 0); g("head", J.neck, 0, 0, 0);
  for (const [s, sx] of [["L", 1], ["R", -1]]) {
    g("shoulder" + s, chest, sx * dim.shoulderW, -0.02, 0);
    const arm = g("arm" + s, J["shoulder" + s], 0, 0, 0); arm.rotation.order = "ZXY";
    g("elbow" + s, arm, 0, -dim.upper, 0); g("hand" + s, J["elbow" + s], 0, -dim.fore, 0);
    // the grip (shared with the Moving Objects Kit): origin in the fist, +Y along the held handle (thumb side), +Z out past the knuckles
    const grip = g("grip" + s, J["hand" + s], 0, -0.03, 0); grip.rotation.x = Math.PI / 2;
    const leg = g("leg" + s, hips, sx * dim.hipW, 0, 0); leg.rotation.order = "ZXY";
    g("knee" + s, leg, 0, -dim.thigh, 0); g("foot" + s, J["knee" + s], 0, -dim.shin, 0);
  }
  return J;
}

/** a rig object: the skeleton plus setChannel / place / grip. The look's setFace is added by the look. */
export function makeRig(dim = DIM) {
  const J = makeSkeleton(dim), face = { "eyes.x": 0, "eyes.y": 0, lid: 0 };
  const rig = {
    J, dim, face, object: J.place,
    place(offset = [0, 0, 0], yaw = 0) { J.place.position.set(...offset); J.place.rotation.y = yaw * R; },
    grip(side = "R") { return J["grip" + side]; },
    setChannel(c, v) {
      switch (c) {
        case "root.x": J.root.position.x = v; break; case "root.y": J.root.position.y = v; break; case "root.z": J.root.position.z = v; break;
        case "root.rx": J.root.rotation.x = v * R; break; case "root.ry": J.root.rotation.y = v * R; break; case "root.rz": J.root.rotation.z = v * R; break;
        case "spine.x": J.spine.rotation.x = v * R; break; case "spine.y": J.spine.rotation.y = v * R; break; case "spine.z": J.spine.rotation.z = v * R; break;
        case "squash": { const k = 1 / Math.sqrt(Math.max(0.2, v)); J.spine.scale.set(k, v, k); break; }
        case "shoulders": J.shoulderL.position.y = J.shoulderR.position.y = -0.02 + v; break;
        case "head.x": J.head.rotation.x = v * R; break; case "head.y": J.head.rotation.y = v * R; break; case "head.z": J.head.rotation.z = v * R; break;
        case "armL.x": J.armL.rotation.x = -v * R; break; case "armR.x": J.armR.rotation.x = -v * R; break;
        case "armL.z": J.armL.rotation.z = v * R; break; case "armR.z": J.armR.rotation.z = -v * R; break;
        case "elbowL": J.elbowL.rotation.x = -v * R; break; case "elbowR": J.elbowR.rotation.x = -v * R; break;
        case "legL.x": J.legL.rotation.x = -v * R; break; case "legR.x": J.legR.rotation.x = -v * R; break;
        case "legL.z": J.legL.rotation.z = v * R; break; case "legR.z": J.legR.rotation.z = -v * R; break;
        case "kneeL": J.kneeL.rotation.x = v * R; break; case "kneeR": J.kneeR.rotation.x = v * R; break;
        default: if (c in face) face[c] = v;
      }
    },
    setFace() {},
    /** turns the eyes to a world point: writes face["eyes.x"] (+ the figure's left) and face["eyes.y"] (+ up), each -1..1.
     *  Call after the pose is set. eyeUp: the eyes above the head joint (m); full: degrees off straight ahead that read as 1 */
    lookAt(point, { eyeUp = 0.12, full = [35, 25] } = {}) {
      J.head.updateWorldMatrix(true, false);
      const p = J.head.worldToLocal(new THREE.Vector3().copy(point)); p.y -= eyeUp;
      const k = (a, most) => Math.max(-1, Math.min(1, a / R / most));
      face["eyes.x"] = k(Math.atan2(p.x, p.z), full[0]); face["eyes.y"] = k(Math.atan2(p.y, Math.hypot(p.x, p.z)), full[1]);
      return [face["eyes.x"], face["eyes.y"]];
    },
  };
  return rig;
}

/** the brows of a face at this frame: they lead the next expression, easing over the 3 frames before it (rule 6A rule 3) */
export const browsOf = (f) => {
  const a = exprOf(f.expr), b = f.next ? exprOf(f.next) : a, w = f.toNext <= 3 ? 1 - f.toNext / 3 : 0, e = w * w * (3 - 2 * w);
  const mix = (x, y) => x + (y - x) * e;
  return { inner: mix(a.brow[0], b.brow[0]), outer: mix(a.brow[1], b.brow[1]), one: mix(a.one || 0, b.one || 0) };
};
