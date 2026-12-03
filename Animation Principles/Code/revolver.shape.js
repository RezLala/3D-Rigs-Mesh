// THE REVOLVER'S SHAPE, traced from D. B. Wesson's patent US 520,468 (29 May 1894), Fig. 1, side view.
// Shape from the patent drawing of D. B. Wesson, US 520,468 (1894).
// Outlines are picture points of the crop (x 230..1750, y 630..1630 of sheet 1). Each part is mapped into the places the
// saved move (revolver.moves.js) already uses, so the shapes are the drawing's and the proportions fit his cartoon hand.
// Gun space: x across, y up, z along the barrel.
import * as THREE from "three";

const line = (knots) => (v) => { let i = 0; while (i < knots.length - 2 && v > knots[i + 1][0]) i++; const [a, p] = knots[i], [b, q] = knots[i + 1]; return p + ((v - a) / (b - a)) * (q - p); };
// frame, cylinder window
const FZ = line([[480, -0.026], [640, -0.014], [805, 0.008], [1140, 0.064], [1290, 0.078]]);
const FY = line([[20, 0.14], [85, 0.134], [243, 0.107], [395, 0.081], [520, 0.07], [750, 0.04]]);
const frameMap = ([x, y]) => [FZ(x), FY(y)];
// the grip: its backward lean taken out, so his fingers wrap it
const lean = line([[255, 470], [400, 420], [600, 320], [750, 262], [990, 235]]);
const gripMap = ([x, y]) => [(x - lean(y)) * 0.000171, line([[255, 0.088], [990, -0.082]])(y)];
const boxMap = (x0, x1, z0, z1, y0, y1, Y0, Y1) => ([x, y]) => [z0 + ((x - x0) / (x1 - x0)) * (z1 - z0), Y0 + ((y - y0) / (y1 - y0)) * (Y1 - Y0)];
const guardMap = boxMap(698, 1045, 0.02, 0.08, 520, 745, 0.081, 0.039);
const triggerMap = boxMap(800, 920, 0.036, 0.055, 500, 702, 0.082, 0.049);

const GRIP = [[600, 440], [500, 255], [430, 255], [390, 265], [365, 300], [345, 355], [300, 410], [240, 490], [185, 575], [130, 680], [90, 780], [60, 880], [40, 930], [20, 975], [40, 990], [425, 993], [448, 975], [440, 930], [425, 850], [418, 760], [425, 680], [445, 620], [475, 570], [520, 530], [570, 512], [610, 505]];
const PANEL = [[115, 880], [135, 790], [180, 660], [250, 540], [310, 460], [355, 405], [372, 368], [420, 355], [462, 368], [505, 410], [468, 462], [420, 540], [390, 620], [375, 720], [358, 830], [335, 850], [302, 880], [282, 920], [240, 937], [160, 933], [125, 915]];
const FRAME = [[698, 45], [704, 28], [722, 20], [900, 30], [1200, 45], [1290, 68], [1290, 315], [1262, 350], [1245, 395], [1235, 460], [1212, 505], [1180, 516], [1100, 508], [1050, 515], [1000, 505], [930, 497], [890, 510], [780, 525], [720, 515], [660, 490], [600, 470], [480, 470], [450, 350], [482, 268], [540, 235], [620, 205], [690, 140], [740, 78], [800, 62], [704, 68]];
const WINDOW = [[808, 96], [822, 84], [1130, 87], [1142, 99], [1142, 388], [1130, 399], [820, 397], [808, 385]];
const GUARD = [[700, 520], [698, 600], [712, 668], [750, 716], [805, 740], [880, 743], [958, 723], [1008, 687], [1035, 632], [1040, 565], [1045, 520]];
const TRIGGER = [[850, 500], [898, 505], [870, 540], [855, 590], [858, 630], [875, 665], [920, 702], [885, 698], [850, 672], [828, 630], [818, 590], [798, 570], [815, 540], [800, 505]];
const HAMMER = [[520, 85], [545, 68], [575, 68], [628, 106], [670, 112], [705, 90], [745, 85], [750, 102], [720, 180], [690, 235], [668, 330], [635, 390], [602, 385], [592, 270], [620, 188], [575, 110], [545, 90]];      // the spur and neck: the rest is inside the frame
const HAMMER_PIVOT = [640, 370], HAMMER_TOP = 85;                       // pivot and the height of the spur in the drawing

const area = (p) => p.reduce((a, v, i) => { const w = p[(i + 1) % p.length]; return a + v.x * w.y - w.x * v.y; }, 0);
/** a flat part `w` thick standing in the gun's y z plane, from picture points; hole: an opening through it.
 *  Built here with both faces and the sides (three's ExtrudeGeometry gave sides only for these). */
function slab(pts, map, w, hole) {
  const ring = (list, ccw) => { const p = list.map(map).map(([z, y]) => new THREE.Vector2(z, y)); if (area(p) > 0 !== ccw) p.reverse(); return p; };
  const outer = ring(pts, true), holes = hole ? [ring(hole, false)] : [], all = [outer, ...holes].flat(), pos = [];
  const faces = THREE.ShapeUtils.triangulateShape(outer, holes);
  const put = (v, x) => pos.push(x, v.y, v.x);
  for (const f of faces) {
    let [a, b, c] = f.map((n) => all[n]); if (area([a, b, c]) < 0) [b, c] = [c, b];
    put(a, -w / 2); put(b, -w / 2); put(c, -w / 2); put(a, w / 2); put(c, w / 2); put(b, w / 2);
  }
  for (const r of [outer, ...holes]) r.forEach((a, i) => { const b = r[(i + 1) % r.length]; put(a, -w / 2); put(a, w / 2); put(b, w / 2); put(a, -w / 2); put(b, w / 2); put(b, -w / 2); });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}

/** signed distance to a closed outline in the y z plane */
function outline(pts, z, y) {
  let d = Infinity, inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [az, ay] = pts[i], [bz, by] = pts[j], ez = bz - az, ey = by - ay, wz = z - az, wy = y - ay, t = Math.max(0, Math.min(1, (wz * ez + wy * ey) / (ez * ez + ey * ey || 1)));
    d = Math.min(d, Math.hypot(wz - ez * t, wy - ey * t));
    if (ay > y !== by > y && z < az + ((y - ay) / (by - ay)) * ez) inside = !inside;
  }
  return inside ? -d : d;
}
const extruded = (d, x, w) => { const e = Math.abs(x) - w / 2; return Math.min(Math.max(d, e), 0) + Math.hypot(Math.max(d, 0), Math.max(e, 0)); };
const GRIP_M = GRIP.map(gripMap), PANEL_M = PANEL.map(gripMap), FRAME_M = FRAME.map(frameMap), WINDOW_M = WINDOW.map(frameMap), GUARD_M = GUARD.map(guardMap);
/** signed distance to the grip, the frame (its window open) and the guard, point in gun space */
export function sdShape(p, g) {
  let d = Math.min(extruded(outline(GRIP_M, p.z, p.y), p.x, g.grip.w - 0.002), extruded(outline(PANEL_M, p.z, p.y), p.x, g.grip.w + 0.001),
    extruded(Math.max(outline(FRAME_M, p.z, p.y), -outline(WINDOW_M, p.z, p.y)), p.x, g.frame.w));
  for (let i = 1; i < GUARD_M.length; i++) {
    const [az, ay] = GUARD_M[i - 1], [bz, by] = GUARD_M[i], ez = bz - az, ey = by - ay, t = Math.max(0, Math.min(1, ((p.z - az) * ez + (p.y - ay) * ey) / (ez * ez + ey * ey)));
    d = Math.min(d, Math.hypot(p.z - az - ez * t, p.y - ay - ey * t, p.x) - g.guard.r);
  }
  return d;
}

/** -> geometries in gun space. g: REVOLVER. The hammer stands at its rest angle: turn it about g.hammer.pivot. */
export function revolverShape(g) {
  const guard = new THREE.CatmullRomCurve3(GUARD.map(guardMap).map(([z, y]) => new THREE.Vector3(0, y, z)));
  const h = g.hammer, k = h.length / (HAMMER_PIVOT[1] - HAMMER_TOP), a = (h.rest * Math.PI) / 180;
  const hammerMap = ([x, y]) => { const z = (622 - HAMMER_PIVOT[0]) * k + (x - 622) * 0.00017, up = (HAMMER_PIVOT[1] - y) * k; return [h.pivot[2] + z * Math.cos(a) + up * Math.sin(a), h.pivot[1] - z * Math.sin(a) + up * Math.cos(a)]; };
  return {
    grip: slab(GRIP, gripMap, g.grip.w - 0.002),
    panel: slab(PANEL, gripMap, g.grip.w + 0.001),
    frame: slab(FRAME, frameMap, g.frame.w, WINDOW),
    guard: new THREE.TubeGeometry(guard, 48, g.guard.r, 10),
    trigger: slab(TRIGGER, triggerMap, 0.008),
    hammer: slab(HAMMER, hammerMap, 2 * h.r),
  };
}
