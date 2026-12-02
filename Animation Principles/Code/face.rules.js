// FACE CONTROLS -> SHAPE WEIGHTS (2 December 2026). Control numbers only: no rig draws these yet, and nothing here moves
// until a face asks for it. A few controls sit where the face acts; each is locked to its range, and the result is a set of
// shape weights 0..1 that ADD (two shapes never average).
//   const w = faceShapes({ cornerL: [1, 1], cornerR: [1, 1], squintL: 0.3, squintR: 0.3 });  // a real smile
//
// Controls (all optional, 0 at rest):
//   cornerL, cornerR  [out, up]   mouth corner. out 0..1 = wide; up 0..1 = smile, -1..0 = frown (never both at once)
//   mouth             { size, x, y }  size 1 at rest, down to 0.5 = fully narrow; x, y -1..1 move the whole mouth
//   lipUp, lipLow     -1..1   + the upper lip up / the lower lip down, - that lip rolled in
//   browL, browR      -1..1   whole brow up (+) or down (-)
//   browInL, browInR  -1..1   inner brow up (+) or down (-)
//   squeeze           0..1    brows drawn together
//   lidL, lidR        0..1    eye closed (mostly the upper lid)
//   squintL, squintR, sneerL, sneerR  0..1
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x || 0));
const up = (x) => cl(x), down = (x) => cl(-(x || 0));
/** how far the mouth may travel as a shape */
const TRAVEL = 0.8;

export function faceShapes(c = {}) {
  const w = {};
  for (const s of ["L", "R"]) {
    const [out = 0, lift = 0] = c["corner" + s] || [];
    w["wide" + s] = cl(out);
    // the smile shape is built on top of wide: it carries the raised, puffed cheek with it
    w["smile" + s] = up(lift); w["frown" + s] = down(lift);
    w["browUp" + s] = up(c["brow" + s]); w["browDown" + s] = down(c["brow" + s]);
    w["browInUp" + s] = up(c["browIn" + s]); w["browInDown" + s] = down(c["browIn" + s]);
    w["blink" + s] = cl(c["lid" + s]); w["squint" + s] = cl(c["squint" + s]); w["sneer" + s] = cl(c["sneer" + s]);
    w["lipUpUp" + s] = up(c.lipUp); w["lipLowDown" + s] = up(c.lipLow);
  }
  const m = c.mouth || {};
  // narrow, lip-in and the brow squeeze stay whole: they are not split into sides
  w.narrow = cl((1 - (m.size ?? 1)) / 0.5);
  w.lipUpIn = down(c.lipUp); w.lipLowIn = down(c.lipLow);
  w.browSqueeze = cl(c.squeeze);
  w.mouthLeft = cl(m.x) * TRAVEL; w.mouthRight = down(m.x) * TRAVEL;
  w.mouthUp = cl(m.y) * TRAVEL; w.mouthDown = down(m.y) * TRAVEL;
  return w;
}

/** how much a shape split into sides counts at a point of the face: x across the face, + the figure's left; soft: half width
 *  of the blend at the middle line, same measure */
export function sideShare(x, side, soft = 0.2) {
  const t = cl((x / soft + 1) / 2), s = t * t * (3 - 2 * t);
  return side === "L" ? s : 1 - s;
}
