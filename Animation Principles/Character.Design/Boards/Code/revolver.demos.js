// Check page for Code/revolver.moves.js: builds the revolver, calls the move, draws and measures.
//   node render.mjs revolver.demos.js <folder>      BOARDS_ARGS="load"  (add ",still=0:6" or ",nodraw")
import * as THREE from "three";
import { V, D, MM, sm, lerp } from "../../../Code/act.kit.js";
import { handMoves } from "../../../Code/hand.moves.js";
import { holdMoves } from "../../../Code/hold.moves.js";
import { revolverMoves, sdRevolver, swingOf, hammerAt } from "../../../Code/revolver.moves.js";
import { depthInBody, handGap, forearmPoints } from "../../../Code/body.rules.js";
import { revolverShape } from "../../../Code/revolver.shape.js";
import { T, report, kit, prop, draw, view, run, ARGS } from "./act.stage.js";
const CAM = [0.25, 0.9, -0.35], COCK = [1, 0.3, 0.05], SHOT = [1, 0.22, -0.05];     // over the gun to load, from his left to cock and fire

const { worst, clearances, handsVsBody } = kit;
const hands = handMoves(kit), hold = holdMoves(kit, hands), moves = revolverMoves(kit, hands, hold.held);
const bodyDeep = (j, pts) => { let m = 0; for (const p of pts) m = Math.max(m, depthInBody(j, T.sizes, [p])); return MM(m); };
const wristOff = (j, frame, i) => Math.round(Math.acos(Math.min(1, V().setFromMatrixColumn(frame.H, 1).normalize().dot(j.arms[i].along.clone().normalize()))) / D);
const place = (mesh, M, at) => { mesh.matrixAutoUpdate = false; mesh.matrix.copy(M).multiply(at); mesh.matrixWorldNeedsUpdate = true; };
const T4 = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const along = (a, b) => new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), V(1, 1, 1));
const part = (r, colour) => prop(new THREE.CylinderGeometry(r, r, 1, 14), colour);
const stretch = (mesh, p, q, M) => place(mesh, M, along(p, q).multiply(new THREE.Matrix4().makeScale(1, p.distanceTo(q), 1)));

function load() {
  const seq = moves.loadCockFire(), g = seq.gun, { grip, frame, back, cylinder: cy, barrel, guard, trigger, hammer, cartridge: ct } = g;
  const fixed = [], add = (geo, colour, at) => fixed.push({ mesh: prop(geo, colour), at });
  const rod = (a, b, r, colour) => add(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 14), colour, along(a, b));
  // the shapes traced from the 1894 patent drawing
  const shp = revolverShape(g), I = new THREE.Matrix4();
  add(shp.grip, "#6c6c78", I); add(shp.panel, "#8f6b5c", I); add(shp.frame, "#7c7c8a", I); add(shp.guard, "#5d5d68", I);
  for (const x of [-1, 1]) add(new THREE.CylinderGeometry(0.0038, 0.0038, 0.001, 14), "#c9c9d2", T4(x * (frame.w / 2 + 0.0004), 0.075, 0.046).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)));
  rod(V(0, barrel.y, barrel.z0), V(0, barrel.y, barrel.z1), barrel.r, "#5d7593");
  rod(V(0, barrel.y + barrel.r, barrel.z1 - 0.012), V(0, barrel.y + barrel.r + 0.008, barrel.z1 - 0.012), 0.003, "#3b3b46");
  const trig = prop(shp.trigger, "#f2c14e"), ejector = part(0.0036, "#8a8a96"), knob = part(0.0052, "#3b3b46");
  // the cylinder, its chambers, the crane arm it swings on, and the cartridges
  const len = cy.z1 - cy.z0, along_z = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  const drum = prop(new THREE.CylinderGeometry(cy.r, cy.r, len, 36), "#8a8a96"), crane = part(0.004, "#6c6c78");
  const holes = Array.from({ length: cy.chambers }, () => prop(new THREE.CylinderGeometry(0.0058, 0.0058, len + 0.0016, 14), "#3b3b46"));
  const flutes = Array.from({ length: cy.chambers }, (_, k) => prop(new THREE.CylinderGeometry(0.0038, 0.0038, len * 0.6, 10), k === 0 ? "#f2c14e" : "#5d5d68"));
  const shell = () => [prop(new THREE.CylinderGeometry(ct.r, ct.r, ct.length - 0.008, 14), "#e0a63c"), prop(new THREE.CylinderGeometry(ct.r * 0.45, ct.r * 0.92, 0.008, 14), "#b7704a"), prop(new THREE.CylinderGeometry(ct.r * 1.18, ct.r * 1.18, 0.0024, 14), "#ffe08a")];
  const seated = Array.from({ length: cy.chambers }, shell), inFingers = shell();
  const putShell = (meshes, back_end, M) => { const x = back_end.x, y = back_end.y, z = back_end.z; place(meshes[0], M, T4(x, y, z + (ct.length - 0.008) / 2).multiply(along_z)); place(meshes[1], M, T4(x, y, z + ct.length - 0.004).multiply(along_z)); place(meshes[2], M, T4(x, y, z + 0.0012).multiply(along_z)); meshes.forEach((m) => (m.visible = true)); };
  const spur = prop(shp.hammer, "#d9534f"), pivot = V(...hammer.pivot);
  const skin = [];
  for (let z = back.z0; z <= barrel.z1; z += 0.015) for (const x of [-cy.r, cy.r]) for (const y of [frame.bottom, cy.y, cy.y + cy.r]) skin.push(V(x, y, z));
  seq.grip.gaps.slice(0, 4).forEach((x, k) => (report[`load: ${["index", "middle", "ring", "little"][k]} distance from the gun when closed (mm)`] = MM(x)));
  for (const [k, v] of Object.entries(seq.found)) report[`load: left hand ${k} grip, inside gun / reach miss (mm)`] = `${MM(v.deep)} / ${MM(v.miss)}`;
  report["load: frames"] = seq.N; report["load: step ends"] = JSON.stringify(seq.marks);
  return { N: seq.N, ms: seq.ms, async frame(f) {
    // the face is painted from where the scene stands when he is dressed: set the wide camera first
    T.scene.rotation.set(0.15, 0, 0); T.scene.updateMatrixWorld(true);
    const r = seq.apply(f), M = r.gun.M, s = r.state;
    fixed.forEach((p) => place(p.mesh, M, p.at));
    place(trig, M, T4(0, 0, -s.trig));
    const swing = swingOf(g, s.swing), MS = M.clone().multiply(swing);
    place(drum, MS, T4(0, cy.y, (cy.z0 + cy.z1) / 2).multiply(along_z));
    stretch(crane, V(0, g.crane.y, cy.z1 + 0.003), V(0, cy.y, cy.z1 + 0.003).applyMatrix4(swing), M);
    for (let k = 0; k < cy.chambers; k++) {
      const c = seq.chamberAt(k, s.spin);
      place(holes[k], MS, T4(c.x, c.y, (cy.z0 + cy.z1) / 2).multiply(along_z));
      const q = (60 - 60 * k + s.spin + 30) * D; place(flutes[k], MS, T4(cy.r * Math.sin(q), cy.y + cy.r * Math.cos(q), (cy.z0 + cy.z1) / 2 + 0.006).multiply(along_z));
      if (k < s.loaded) putShell(seated[k], V(c.x, c.y, cy.z0 - 0.0027), MS); else seated[k].forEach((m) => (m.visible = false));
    }
    if (r.cartridge) putShell(inFingers, r.cartridge, M); else inFingers.forEach((m) => (m.visible = false));
    const turned = lerp(0, hammer.cocked - hammer.rest, s.cocked) * D;
    place(spur, M, T4(pivot.x, pivot.y, pivot.z).multiply(new THREE.Matrix4().makeRotationX(turned)).multiply(T4(-pivot.x, -pivot.y, -pivot.z)));
    // the ejector rod rides out with the cylinder
    const under = cy.y - 0.004; stretch(ejector, V(0, under, cy.z1), V(0, under, 0.126), MS); stretch(knob, V(0, under, 0.126), V(0, under, 0.14), MS);
    // ------------------------------------------------ measures
    const sdf = (p) => sdRevolver(r.gun.local(p), g, { trig: s.trig, swing: s.swing, cocked: s.cocked });
    const stepName = (s.step || "move").replace(/ \d$/, "");
    for (const [i, side] of [[0, "right"], [1, "left"]]) { const d = MM(hands.handDeep(i, r.r.frames[i], r.shapes[i], sdf)); worst(`load: ${side} hand inside the gun (mm)`, d); if (d > 4) report[`load: ${side} frames in the gun`] = `${report[`load: ${side} frames in the gun`] || ""} ${f}:${d}`; }
    worst(`load: left hand miss, "${stepName}" (mm)`, MM(r.r.miss[1]));
    worst("load: gap between the two hands, least (mm)", MM(handGap(T.handPoints(0).filter((_, k) => k % 3 === 0), T.handPoints(1).filter((_, k) => k % 3 === 0))), Math.min);
    if (s.trig > 0.0002 && !s.cocked && !s.fired) worst("load: trigger moved without the hammer back", 1);
    worst("load: right wrist off straight, most (degrees)", wristOff(r.r.j, r.r.frames[0], 0));
    worst("load: gun inside head or body (mm)", bodyDeep(r.r.j, skin.map((p) => p.clone().applyMatrix4(M))));
    clearances(r.r.j, [["the floor", (p) => p.y]], "load"); handsVsBody(r.r.j, "load");
    { const arm = [...T.handPoints(1).filter((_, k) => k % 2 === 0), ...forearmPoints(r.r.j.arms[1], 0.045)], d = MM(depthInBody(r.r.j, T.sizes, arm)); if (d > 5) report["load: left arm frames in the body"] = `${report["load: left arm frames in the body"] || ""} ${f}:${d}`; }
    // ------------------------------------------------ two panels: the whole man, and the gun seen from his left and a little behind
    T.scene.rotation.set(0.15, 0, 0); T.scene.updateMatrixWorld(true);
    const wide = draw(view(V(0.02, 0.7, 0.08), 380));
    // the close camera: cam=x:y:z is the way from the gun to the camera, in his own directions
    const from = (ARGS.find((x) => x.startsWith("cam="))?.slice(4).split(":").map(Number)) || V(...CAM).lerp(V(...COCK), sm(seq.marks.CLOSED - 6, seq.marks.CLOSED + 2, f)).lerp(V(...SHOT), sm(seq.marks.COCKED - 3, seq.marks.AIMED, f)).toArray();
    const d = V(...from).normalize().applyAxisAngle(V(0, 1, 0), seq.yaw * D);
    T.scene.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(d, V(), V(0, 1, 0))).invert(); T.scene.updateMatrixWorld(true);
    const centre = V(0.02, cy.y - 0.012, 0.0).applyMatrix4(M);
    const hidden = T.meshes.filter((m) => ARGS.includes("solo") || /^(skin|hair|ear|collar.*)$/.test(m.userData.name));     // solo: the gun alone
    hidden.forEach((m) => (m.visible = false));
    const close = draw(view(centre, ARGS.includes("solo") ? 2200 : 1600, 600, 600, 2.2), s.step);
    hidden.forEach((m) => (m.visible = true));
    return [wide, close];
  } };
}

await run({ load });
