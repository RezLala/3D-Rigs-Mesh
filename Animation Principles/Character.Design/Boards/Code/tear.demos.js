// Built from the saved move (Code/tear.moves.js): this page builds the bag and crisps, calls pinchAndTear, draws and measures.
// Compare its report before and after a change.   node render.mjs tear.demos.js <folder>   BOARDS_ARGS="chips"
import * as THREE from "three";
import { V, D, cl, sm, turnY, MM, mean, sideOf } from "../../../Code/act.kit.js";
import { handMoves } from "../../../Code/hand.moves.js";
import { tearMoves } from "../../../Code/tear.moves.js";
import { T, report, kit, prop, draw, view, tilt, run } from "./act.stage.js";

const { worst, dress, handsVsBody } = kit;
const hands = handMoves(kit), { SPARE, PARTS, read, handDeep } = hands;
const tear6 = tearMoves(kit, hands);
const both = (a, b) => [a, b];

// ================================================================================================ a soft bag
/** two faces joined at the sides, bottom and top. The faces look to -x and +x; width runs along z.
 *  o: { w, h, thick, colour, band, inner } -> { group, shape(open, pinch[2] local points or null, k), faceX(s, u, v, open) } */
function bag(parent, o) {
  const NU = 22, NV = 30, group = new THREE.Group(); parent.add(group);
  const make = (colour) => { const g = new THREE.PlaneGeometry(1, 1, NU, NV); return { g, m: prop(g, colour, group) }; };
  const faces = [-1, 1].map((s) => ({ s, out: make(o.colour), inside: make(o.inner || "#cfd3da"), label: make(o.band) }));
  const bulge = (u, v) => o.thick * Math.pow(Math.sin(Math.PI * cl(u, 0.001, 0.999)), 0.55) * sm(0.02, 0.3, v) * (1 - sm(0.6, 0.93, v));
  const mouth = (u, v, open) => open * sm(0.42, 1, v) * Math.pow(Math.sin(Math.PI * cl(u, 0.001, 0.999)), 0.8);
  const point = (s, u, v, open, pinch, lift = 0) => {
    const teeth = v > 0.995 || v < 0.005 ? 0.004 * (Math.round(u * NU) % 2) * (v > 0.5 ? 1 : -1) : 0;
    const p = V(s * (bulge(u, v) + mouth(u, v, open) + lift), v * o.h - o.h / 2 + teeth, (u - 0.5) * o.w * (1 - 0.1 * open / 0.05 * sm(0.7, 1, v)));
    if (pinch) { const k = Math.exp(-(((u - 0.5) / 0.13) ** 2) - (((v - 0.86) / 0.07) ** 2)); p.lerp(pinch[s < 0 ? 0 : 1].clone().add(V(0, (v - 0.86) * o.h * 0.4, (u - 0.5) * o.w * 0.12)), k); }
    return p;
  };
  const fill = (mesh, s, open, pinch, lift, band) => {
    const a = mesh.g.attributes.position;
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const n = j * (NU + 1) + i, v = band ? 0.22 + (0.34 * (NV - j)) / NV : (NV - j) / NV, p = point(s, i / NU, v, open, band ? null : pinch, lift); a.setXYZ(n, p.x, p.y, p.z); }
    a.needsUpdate = true; mesh.g.computeVertexNormals(); mesh.g.computeBoundingSphere();
  };
  const shape = (open, pinch) => faces.forEach((f) => { fill(f.out, f.s, open, pinch, 0); fill(f.inside, f.s, open, pinch, -0.0012); fill(f.label, f.s, open, null, 0.0012, true); });
  return { group, shape, point };
}

function chips() {
  tilt(0.6);
  const YAW = 14, W = turnY(YAW), inSet = (p) => turnY(-YAW)(p);
  const set = new THREE.Group(); set.rotation.y = YAW * D; T.scene.add(set);
  const BH = 0.24, TOPY = 0.82, Z = 0.3, BW = 0.17, THICK = 0.05;
  const b = bag(set, { w: BW, h: BH, thick: THICK, colour: "#d9534f", band: "#f2c14e" });
  b.group.position.set(0, TOPY - BH / 2, Z);
  const PV = 0.86;
  const crisps = Array.from({ length: 34 }, (_, n) => { const g = new THREE.SphereGeometry(0.021, 14, 8); g.scale(1, 0.16, 0.8); const m = prop(g, n % 3 ? "#f4cf5d" : "#e9b948", b.group); const r = (k) => ((Math.sin(n * 91.7 + k * 47.3) + 1) / 2);
    const v = 0.17 + (n / 34) * 0.54, half = Math.max(0, Math.abs(b.point(1, 0.5, v, 0, null).x) - 0.031); m.position.set((r(1) - 0.5) * 2 * half, v * BH - BH / 2, (r(2) - 0.5) * 0.08); m.rotation.set(r(3) * 0.7 - 0.35, r(4) * 3, r(5) * 0.5 - 0.25); return m; });
  // how far any crisp sticks out through the film of the closed bag
  set.updateMatrixWorld(true); b.group.updateMatrixWorld(true);
  let out = 0; for (const m of crisps) { m.updateMatrix(); const a = m.geometry.attributes.position; for (let k = 0; k < a.count; k++) { const q = V().fromBufferAttribute(a, k).applyMatrix4(m.matrix), u = q.z / BW + 0.5, v = q.y / BH + 0.5; out = Math.max(out, Math.abs(q.x) - Math.abs(b.point(1, cl(u), cl(v), 0, null).x)); } }
  report["chips: crisp outside the closed film, most (mm)"] = +(out * 1000).toFixed(1);
  b.group.position.set(0, TOPY - BH / 2, Z);
  const move = tear6.pinchAndTear({ yaw: YAW, height: BH, width: BW, topY: TOPY, z: Z, face: (s, u, v, open) => b.point(s, u, v, open, null), shape: b.shape });
  const { N, grip, turned } = move;
  [0, 1].forEach((i) => { report[`chips: ${i ? "left" : "right"} pinch, tip centres apart (mm, 31 = touching)`] = MM(grip[i].apart); report[`chips: ${i ? "left" : "right"} grip found, hand inside the closed bag (mm)`] = MM(turned[i].deep); });
  return { N, ms: 80, async frame(f) {
    const { r, fold, open } = move.apply(f);
    crisps.forEach((m, n) => { m.visible = true; });
    set.updateMatrixWorld(true);
    [0, 1].forEach((i) => {
      const s = sideOf(i), side = i ? "left" : "right", mid = b.group.position;
      const sd = (q) => { const l = inSet(q).sub(mid), u = l.z / BW + 0.5, v = l.y / BH + 0.5; return u < 0 || u > 1 || v < 0 || v > 1 ? 1 : s * l.x - Math.abs(b.point(s, u, v, open, null).x); };
      worst(`chips: ${side} hand inside the bag (mm)`, MM(Math.min(0.06, handDeep(i, r.frames[i], grip[i].s, sd))));
      for (const [part, name, from] of [[1, "index", 0.75], [5, "thumb", 0.043]]) { SPARE[i].update(r.frames[i], 1.1, grip[i].s); const tip = mean(read(i, PARTS[i][part].filter((v) => v.s > from))); worst(`chips: ${side} ${name} tip centre from the pinched fold (mm, tip radius 16)`, MM(inSet(tip).distanceTo(fold[i].clone().add(mid)))); }
      worst(`chips: ${side} pinch place miss (mm)`, MM(r.miss[i]));
    });
    handsVsBody(r.j, "chips");
    return both(draw(view(V(0.01, 0.775, 0), 340)), draw(view(W(V(0, TOPY - 0.07, Z)), 1500, 520, 600, 2)));
  } };
}


await run({ chips });
