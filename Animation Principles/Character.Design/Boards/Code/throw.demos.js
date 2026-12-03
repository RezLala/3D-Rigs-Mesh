// Check page for Code/throw.moves.js: builds the ball, calls the move, draws and measures.
//   node render.mjs throw.demos.js <folder>      BOARDS_ARGS="throw"
import * as THREE from "three";
import { V, D, MM } from "../../../Code/act.kit.js";
import { handMoves } from "../../../Code/hand.moves.js";
import { gaitMoves } from "../../../Code/gait.moves.js";
import { throwMoves } from "../../../Code/throw.moves.js";
import { depthInBody } from "../../../Code/body.rules.js";
import { T, report, kit, prop, box, draw, view, tilt, run } from "./act.stage.js";

const { worst, clearances, handsVsBody, meshPoints } = kit;
const hands = handMoves(kit), gait = gaitMoves(kit), moves = throwMoves(kit, hands);

function ball() {
  tilt(0.12);
  const seq = moves.throwOverarm(), R = seq.radius;
  const m = prop(new THREE.SphereGeometry(R, 24, 16), "#d9534f");
  const mark = box(7, 0.004, 0.5, "#e7b99c", [0, -0.003, 0]);
  report["throw: let go at frame"] = seq.release;
  report["throw: speed leaving the hand (m/s)"] = +seq.velocity.length().toFixed(2);
  report["throw: speed forward (m/s)"] = +seq.velocity.dot(seq.ahead).toFixed(2);
  seq.grip.gaps.forEach((x, k) => (report[`throw: ${["index", "middle", "ring", "little", "thumb"][k]} distance from the ball in the hand (mm)`] = MM(x)));
  let rest = null;
  return { N: seq.N, ms: seq.ms, async frame(f) {
    const r = seq.apply(f); m.position.copy(r.object);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), r.form.axis); m.scale.set(r.form.across, r.form.along, r.form.across);
    const sd = (p) => p.distanceTo(r.object) - R;
    const deep = MM(hands.handDeep(0, r.r.frames[0], r.shapes[0], sd)); worst("throw: right hand inside the ball (mm)", deep);
    if (deep > 3) report["throw: frames with the hand in the ball"] = `${report["throw: frames with the hand in the ball"] || ""} ${f}:${deep}`;
    const skin = new THREE.SphereGeometry(R, 12, 8).attributes.position, pts = Array.from({ length: skin.count }, (_, n) => V().fromBufferAttribute(skin, n).add(r.object));
    worst("throw: ball inside head or body (mm)", MM(depthInBody(r.r.j, T.sizes, pts)));
    { const half = R * Math.hypot(r.form.along * r.form.axis.y, r.form.across * Math.sqrt(Math.max(0, 1 - r.form.axis.y ** 2))); worst("throw: ball under the floor (mm)", MM(Math.max(0, half - r.object.y))); }
    if (r.hit) report["throw: hit frames (how flat, 1 = round)"] = `${report["throw: hit frames (how flat, 1 = round)"] || ""} ${f}:${r.form.along.toFixed(2)}`;
    report["throw: hop heights (m)"] = seq.hops.join(" ");
    worst("throw: ankle miss (mm)", MM(Math.max(...r.miss)));
    worst("throw: ankle angle smallest (degrees, limit 70)", Math.round(r.ankle), Math.min);
    for (const i of [0, 1]) worst(`throw: ${i ? "left" : "right"} sole under the floor (mm)`, MM(Math.max(0, -Math.min(...meshPoints(gait.isFoot(i)).map((p) => p.y)))));
    clearances(r.r.j, [["the ball", sd], ["the floor", (p) => p.y]], "throw"); handsVsBody(r.r.j, "throw");
    gait.checkBack(r.r.j, "throw");
    if (f === seq.N - 1) { report["throw: ball comes to rest ahead of him (m)"] = +r.object.dot(seq.ahead).toFixed(2); report["throw: ball moving in the last frame (mm)"] = MM(rest ? r.object.distanceTo(rest) : 9); }
    rest = r.object.clone();
    const c = view(V(1.36, 0.66, 0), 214, 760, 600);
    // second panel: close on the hand while he holds it, then riding along with the ball, the floor held still
    return [draw(c), draw(r.held ? view(r.object, 1100, 380, 600, 2) : view(V(r.object.x, 0.56, r.object.z), 440, 380, 600, 2))];
  } };
}

await run({ throw: ball });
