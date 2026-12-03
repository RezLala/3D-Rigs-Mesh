// Check page for Code/hold.moves.js: builds the objects, calls the move, draws and measures.
//   node render.mjs hold.demos.js <folder>      BOARDS_ARGS="wheel" | stick | carry   (add ",still=0:6" or ",nodraw")
import * as THREE from "three";
import { V, D, TAU, MM, turnY } from "../../../Code/act.kit.js";
import { handMoves } from "../../../Code/hand.moves.js";
import { gaitMoves } from "../../../Code/gait.moves.js";
import { holdMoves, WHEEL, ROD } from "../../../Code/hold.moves.js";
import { sdBox, sdRod } from "../../../Code/solids.js";
import { depthInBody } from "../../../Code/body.rules.js";
import { T, report, kit, prop, box, draw, view, tilt, run } from "./act.stage.js";

const { worst, clearances, handsVsBody } = kit;
const hands = handMoves(kit), gait = gaitMoves(kit), hold = holdMoves(kit, hands, gait);
const NAMES = ["index", "middle", "ring", "little", "thumb"], SIDE = ["right", "left"];
const bodyDeep = (j, pts) => { let m = 0; for (const p of pts) m = Math.max(m, depthInBody(j, T.sizes, [p])); return MM(m); };
const wristOff = (j, frame, i) => Math.round(Math.acos(Math.min(1, V().setFromMatrixColumn(frame.H, 1).normalize().dot(j.arms[i].along.clone().normalize()))) / D);
const place = (mesh, M, at) => { mesh.matrixAutoUpdate = false; mesh.matrix.copy(M).multiply(at); mesh.matrixWorldNeedsUpdate = true; };
const along = (a, b) => new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), V(1, 1, 1));

function wheel() {
  tilt(0.2);
  const o = WHEEL, R = o.radius, r0 = o.tube, SPOKES = [270, 55, 125];
  const sdSpokes = (l) => { let d = Infinity; for (const a of SPOKES) { const c = Math.cos(a * D), s = Math.sin(a * D); d = Math.min(d, sdBox(V(l.x * c + l.y * s, -l.x * s + l.y * c, l.z), V((R + 0.026) / 2, 0, 0), R - 0.028, 0.018, 0.012)); } return d; };
  const seq = hold.turnRim({ sdf: sdSpokes }), { centre, normal: n } = seq, hipY = o.hip;
  const set = new THREE.Group(); set.rotation.y = o.yaw * D; T.scene.add(set);
  const holder = new THREE.Group(); holder.position.copy(centre); holder.rotation.x = o.tilt * D; set.add(holder);
  const spin = new THREE.Group(); holder.add(spin);
  prop(new THREE.TorusGeometry(R, r0, 16, 72), "#3b3b46", spin);
  const hub = prop(new THREE.CylinderGeometry(0.034, 0.034, 0.024, 28), "#8a8a96", spin); hub.rotation.x = Math.PI / 2;
  for (const a of SPOKES) { const s = box(R - 0.028, 0.018, 0.012, "#8a8a96", null, spin); s.position.set((Math.cos(a * D) * (R + 0.026)) / 2, (Math.sin(a * D) * (R + 0.026)) / 2, 0); s.rotation.z = a * D; }
  box(0.014, 0.03, 0.036, "#f2c14e", [0, R, 0], spin);
  const col = prop(new THREE.CylinderGeometry(0.015, 0.015, 0.17, 16), "#6c6c78", set); col.position.copy(centre).addScaledVector(n, -0.095); col.quaternion.setFromUnitVectors(V(0, 1, 0), n);
  box(0.34, 0.035, 0.24, "#7b9cc4", [0, hipY - 0.13, -0.035], set);
  box(0.34, 0.36, 0.04, "#7b9cc4", [0, hipY + 0.07, -0.175], set);
  box(0.05, hipY - 0.147, 0.05, "#5d7593", [0, (hipY - 0.147) / 2, -0.04], set);
  const base = centre.clone().addScaledVector(n, -0.18);
  box(0.05, base.y, 0.05, "#7a5a4d", [0, base.y / 2, base.z], set);
  box(0.12, 0.02, 0.1, "#8f6b5c", [0, 0.01, base.z], set);
  const W = turnY(o.yaw), inSet = (fn) => (p) => fn(turnY(-o.yaw)(p));
  return { N: seq.N, ms: 80, async frame(f) {
    const r = seq.apply(f);
    spin.rotation.z = r.th * D;
    [0, 1].forEach((i) => {
      const deep = MM(hands.handDeep(i, r.r.frames[i], r.shapes[i], r.sdf)); worst(`wheel: ${SIDE[i]} hand inside wheel (mm)`, deep);
      const inBody = bodyDeep(r.r.j, T.handPoints(i).filter((_, k) => k % 3 === 0));
      if (deep > 3 || inBody > 5) report[`wheel: ${SIDE[i]} frames to look at`] = `${report[`wheel: ${SIDE[i]} frames to look at`] || ""} ${f}(th ${Math.round(r.th)}, lift ${r.lift[i].toFixed(1)}, rim ${deep}, body ${inBody})`;
      if (!r.lift[i]) { worst(`wheel: ${SIDE[i]} grip miss while holding (mm)`, MM(r.r.miss[i])); r.grips[i].gaps.forEach((x, k) => worst(`wheel: ${SIDE[i]} ${NAMES[k]} distance from wheel while holding (mm)`, MM(x))); }
    });
    worst("wheel: frames with a hand off the rim", r.lift.some((x) => x > 0.5) ? 1 : 0, (a, b) => a + b);
    worst("wheel: frames with BOTH hands off", r.lift.every((x) => x > 0.1) ? 1 : 0, (a, b) => a + b);
    clearances(r.r.j, [["the wheel", r.sdf], ["the seat", inSet((p) => sdBox(p, V(0, hipY - 0.13, -0.035), 0.34, 0.035, 0.24))], ["the seat back", inSet((p) => sdBox(p, V(0, hipY + 0.07, -0.175), 0.34, 0.36, 0.04))], ["the floor", (p) => p.y]], "wheel");
    handsVsBody(r.r.j, "wheel"); gait.checkBack(r.r.j, "wheel");
    return [draw(view(V(0.03, 0.66, 0.02), 405)), draw(view(W(centre), 1250, 520, 600, 2))];
  } };
}

function stickMeshes() {
  const o = ROD, m = prop(new THREE.CylinderGeometry(o.radius, o.radius, o.length, 18), "#8f6b5c"), tip = prop(new THREE.SphereGeometry(o.radius, 14, 10), "#8f6b5c"), end = prop(new THREE.SphereGeometry(o.radius, 14, 10), "#8f6b5c");
  return (rod) => { place(m, along(...rod.ends), new THREE.Matrix4()); tip.position.copy(rod.ends[1]); end.position.copy(rod.ends[0]); };
}
function rodChecks(name, r, shapes) {
  const o = ROD, [a, b] = r.rod.ends, sd = (p) => sdRod(p, a, b, o.radius);
  worst(`${name}: right hand inside the stick (mm)`, MM(hands.handDeep(0, r.r.frames[0], shapes[0], sd)));
  worst(`${name}: left hand inside the stick (mm)`, MM(hands.handDeep(1, r.r.frames[1], shapes[1], sd)));
  worst(`${name}: grip point miss (mm)`, MM(r.r.miss[0]));
  worst(`${name}: wrist off straight, most (degrees)`, wristOff(r.r.j, r.r.frames[0], 0));
  worst(`${name}: stick bottom above the floor, least (mm)`, MM(a.y - o.radius), Math.min);
  worst(`${name}: stick inside head or body (mm)`, bodyDeep(r.r.j, Array.from({ length: 40 }, (_, k) => a.clone().lerp(b, k / 39))));
  clearances(r.r.j, [["the stick", sd]], name); handsVsBody(r.r.j, name);
}
function stick() {
  tilt(0.15);
  const seq = hold.holdRod(), show = stickMeshes();
  seq.grip.gaps.forEach((x, k) => (report[`stick: ${NAMES[k]} distance from the stick (mm)`] = MM(x)));
  return { N: seq.N, ms: 80, async frame(f) {
    const r = seq.apply(f); show(r.rod); rodChecks("stick", r, r.shapes);
    return [draw(view(V(0.03, 0.69, 0.05), 380)), draw(view(r.rod.o, 1500, 520, 600, 2.2))];
  } };
}
function carry() {
  tilt(0.15);
  const seq = hold.carryRod(), show = stickMeshes();
  const ground = [];
  for (let k = 0; k < 6; k++) ground.push(box(0.9, 0.006, 0.02, "#c99a86", [0, -0.004, 0]));
  const W = turnY(ROD.yaw);
  return { N: seq.N, ms: seq.ms, async frame(f) {
    const r = seq.apply(f); show(r.rod); rodChecks("carry", r, r.shapes);
    // the floor lines slide back at the walking speed
    ground.forEach((m, k) => { const z = ((((k / 6 - f / seq.N) * 6) % 6) + 6) % 6 * (seq.speed / 6) - seq.speed / 2; m.position.copy(W(V(0, -0.004, z))); m.rotation.y = ROD.yaw * D; });
    gait.footChecks("carry", r.g, ROD.yaw, r.r.S, () => 0); gait.checkBack(r.r.j, "carry");
    return [draw(view(V(0.03, 0.66, 0.05), 380)), draw(view(r.rod.o, 1500, 520, 600, 2.2))];
  } };
}

await run({ wheel, stick, carry });
