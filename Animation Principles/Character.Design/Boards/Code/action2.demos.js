// Action loops: walk, run, stairs up and down. Previews only. The moves are saved in Code/gait.moves.js;
// this page only builds the scenery, draws, and measures.
//   node render.mjs action2.demos.js <folder>     BOARDS_ARGS="walk" | run | up | down   (add ",still=0:6" for single frames)
import * as THREE from "three";
import { V, D, turnY } from "../../../Code/act.kit.js";
import { gaitMoves } from "../../../Code/gait.moves.js";
import { T, report, kit, prop, box, draw, view, run } from "./act.stage.js";

const { worst, meshPoints, handsVsBody } = kit;
const gait = gaitMoves(kit);
const { WALK, RUN, SOFT, isFoot, gaitDraw, footChecks } = gait;

function cycle(name, o) {
  const p = gait.cyclePlan(o), N = p.N;
  const set = new THREE.Group(); T.scene.add(set);
  box(0.5, 0.02, 3.2, "#d99a6a", [0, -0.0105, 0], set);
  const gap = p.speed / 3, stripes = Array.from({ length: 14 }, () => box(0.5, 0.004, 0.03, "#b97a52", [0, 0.0016, 0], set));
  report[`${name}: step length, heel to heel (cm; leg hip to ankle is 52)`] = +(p.step * 100).toFixed(1);
  return { N, ms: p.ms, async frame(f) {
    const u = f / N, g = p.pose(u);
    stripes.forEach((s, k) => (s.position.z = ((((k * gap - u * p.speed) % (14 * gap)) + 14 * gap) % (14 * gap)) - 7 * gap));
    const out = [];
    for (const [yaw, label] of [[90, "from the side"], [28, "three quarter"]]) {
      set.rotation.y = yaw * D;
      const { j, S } = gaitDraw(g, yaw, f, name, [o.hand(), o.hand()]);
      footChecks(name, g, yaw, S, () => 0);
      handsVsBody(j, name);
      worst(`${name}: boot below ground (mm)`, +(Math.max(0, -Math.min(...meshPoints(isFoot(0)).map((p) => p.y), ...meshPoints(isFoot(1)).map((p) => p.y))) * 1000).toFixed(1));
      out.push(draw(view(V(0, 0.82, 0), 310, 520, 600), label));
    }
    worst(`${name}: head height highest (mm)`, +(T.rig.J.head.getWorldPosition(V()).y * 1000).toFixed(0));
    worst(`${name}: head height lowest (mm)`, +(T.rig.J.head.getWorldPosition(V()).y * 1000).toFixed(0), Math.min);
    return out;
  } };
}

function stairsAct(name, way) {
  const p = gait.stairPlan(way), { N, DEEP, HIGH } = p;
  const set = new THREE.Group(); T.scene.add(set);
  for (let k = -5; k <= 9; k++) {
    const top = k * HIGH;
    box(0.46, top + 2, DEEP, "#c98d63", [0, (top - 2) / 2, k * DEEP + DEEP / 2], set);
    box(0.462, 0.012, DEEP + 0.002, "#e8b48a", [0, top - 0.0058, k * DEEP + DEEP / 2], set);
  }
  let yawNow = 90;
  const stair = (p) => { const l = turnY(-yawNow)(p), k = Math.floor(l.z / DEEP), top = k * HIGH; if (Math.abs(l.x) > 0.231) return 1; if (l.y < top) return -Math.min(top - l.y, way > 0 ? l.z - k * DEEP : (k + 1) * DEEP - l.z); return l.y - top; };
  return { N, ms: p.ms, async frame(f) {
    const u = f / N, g = p.pose(u), feet = g.feet.slice();
    const out = [];
    for (const [yaw, label] of [[90, "from the side"], [40, "three quarter"]]) {
      yawNow = yaw; set.rotation.y = yaw * D; set.updateMatrixWorld(true);
      const { j, S } = gaitDraw(g, yaw, f, name, [SOFT(), SOFT()]);
      footChecks(name, g, yaw, S, (i) => { return p.ground({ feet }, i); });
      for (const i of [0, 1]) { let m = 0; for (const p of meshPoints(isFoot(i))) m = Math.max(m, -stair(p)); worst(`${name}: ${i ? "left" : "right"} boot inside a step (mm)`, +(m * 1000).toFixed(1)); if (m > 0.004) report[`${name}: ${i ? "left" : "right"} boot in step frames`] = `${report[`${name}: ${i ? "left" : "right"} boot in step frames`] || ""} ${f}:${(m * 1000).toFixed(0)}`; }
      let m = 0; for (const p of meshPoints((n) => /^(trouser|pelvis|fold)/.test(n), 2)) m = Math.max(m, -stair(p)); worst(`${name}: legs inside a step (mm)`, +(m * 1000).toFixed(1));
      handsVsBody(j, name);
      const follow = turnY(yaw)(V(0, 0.82 + u * 2 * HIGH, 0.2 + u * 2 * DEEP));
      out.push(draw(view(follow, 305, 520, 600), label));
    }
    return out;
  } };
}

await run({ walk: () => cycle("walk", WALK), run: () => cycle("run", RUN), up: () => stairsAct("up", 1), down: () => stairsAct("down", -1) });
