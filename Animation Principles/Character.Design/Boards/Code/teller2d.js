// The teller, redrawn (28 November 2026). One bold outline round the whole figure, thin lines only where parts cross.
// The neck is one curve from inside the collar to the base of the skull: it leaves the chest along the spine and arrives
// along the head, so spine, neck and head bend together. The collar is its own shape with an open V across the neck.
export const INK = "#2c1c26", OUT = 4.4, IN = 2.7, DROP = [0.5, 1.9]   // the bold line sits a little low, so it is heavier underneath;
export const COL = { skin: "#f6d3ae", coat: "#f5b02e", coatShade: "#dc9420", hair: "#a4502a", hairLine: "#6e3018", cap: "#d63f4e", gold: "#ffd55a",
  legBack: "#6a3448", legFront: "#85445a", shoeBack: "#4a2a26", shoeFront: "#5a342c", bag: "#9a5632", strap: "#7a4228", blush: "#f08a80", mouth: "#6a2030", tongue: "#ee7b82", cream: "#fffaf0" };
export const NECK = { len: 44, anchor: [-8, 33], width: [23, 18.5, 18, 21] };

const f = (n) => Math.round(n * 10) / 10, P = (p) => `${f(p[0])} ${f(p[1])}`;
export const bez = (c, t) => [0, 1].map((i) => (1 - t) ** 3 * c[0][i] + 3 * (1 - t) ** 2 * t * c[1][i] + 3 * (1 - t) * t * t * c[2][i] + t ** 3 * c[3][i]);
const tan = (c, t) => { const a = bez(c, Math.max(0, t - 0.01)), b = bez(c, Math.min(1, t + 0.01)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
const wAt = (w, t) => { const x = t * (w.length - 1), i = Math.min(w.length - 2, Math.floor(x)), k = x - i, s = k * k * (3 - 2 * k); return w[i] + (w[i + 1] - w[i]) * (0.5 * k + 0.5 * s); };
/** a bendable shape along a curve; s and e are the bulge of the end caps */
function tube(c, w, o = {}) {
  const L = [], R = [];
  for (let i = 0; i <= 40; i++) { const t = i / 40, p = bez(c, t), d = tan(c, t), h = wAt(w, t) / 2; L.push([p[0] - d[1] * h, p[1] + d[0] * h]); R.push([p[0] + d[1] * h, p[1] - d[0] * h]); }
  const cap = (a, b, dir, bulge) => { const k = bulge ?? Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.66; return `C${P([a[0] + dir[0] * k, a[1] + dir[1] * k])} ${P([b[0] + dir[0] * k, b[1] + dir[1] * k])} ${P(b)}`; };
  const d0 = tan(c, 0), d1 = tan(c, 1);
  const d = `M${P(L[0])}` + L.slice(1).map((p) => "L" + P(p)).join("") + cap(L[40], R[40], d1, o.e) + R.slice(0, 40).reverse().map((p) => "L" + P(p)).join("") + cap(R[0], L[0], [-d0[0], -d0[1]], o.s) + "Z";
  const side = (arr, a, b) => "M" + arr.slice(Math.round(a * 40), Math.round(b * 40) + 1).map(P).join("L");
  return { d, c, end: c[3], dir: d1, ang: Math.atan2(d1[1], d1[0]) * 180 / Math.PI, left: (a = 0, b = 1) => side(L, a, b), right: (a = 0, b = 1) => side(R, a, b), L, R };
}

// ---------- canvas helpers ----------
const at = (g, tf, fn) => { g.save(); let k = 1; if (tf) { const [x = 0, y = 0, r = 0, sx = 1, sy = sx] = tf; g.translate(x, y); g.rotate(r * Math.PI / 180); g.scale(sx, sy); k = Math.abs(sx); } fn(k); g.restore(); };
const stroke = (g, d, w = IN, c = INK, tf) => at(g, tf, (k) => { g.strokeStyle = c; g.lineWidth = w / k; g.lineCap = "round"; g.lineJoin = "round"; g.stroke(new Path2D(d)); });
const fill = (g, d, c, tf) => at(g, tf, () => { g.fillStyle = c; g.fill(new Path2D(d)); });
const dot = (g, x, y, r, c = INK, tf) => at(g, tf, () => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); });
/** draw fn only inside the path d (placed by tf); fn draws in the outer coordinates */
function inside(g, d, tf, fn) { g.save(); const m = g.getTransform(); if (tf) { const [x = 0, y = 0, r = 0, sx = 1, sy = sx] = tf; g.translate(x, y); g.rotate(r * Math.PI / 180); g.scale(sx, sy); } const path = new Path2D(d); g.clip(path); g.setTransform(m); fn(); g.restore(); }

// ---------- her pieces (head coordinates: 0 0 is the middle of the skull, facing right) ----------
const HEAD = "M-4 -50 C24 -52 43 -37 46 -16 C47 -10 47 -6 46 -2 C52 -4 57 -8 62 -7 C69 -5 68 5 61 9 C56 12 51 12 47 10 C51 28 40 44 18 49 C5 52 -8 50 -19 45 C-38 36 -48 19 -48 -2 C-48 -30 -30 -49 -4 -50Z";
const JAW = "M35 41 C30 45.5 25 47.5 18 49 C5 52 -8 50 -19 45";
const HAIRCAP = "M16 -56 C-4 -48 -13 -34 -16 -18 C-19 -2 -30 0 -27 16 C-26 24 -28 30 -36 36 L-70 44 L-70 -70Z";
const HAIRLINE = "M14 -45 C-4 -40 -13 -30 -16 -18 C-19 -2 -30 0 -27 16 C-26 24 -28 29 -34 34";
const CAP = "M-47 -30 C-57 -60 -40 -88 -4 -90 C28 -92 52 -74 50 -48 C68 -53 90 -49 101 -35 C83 -31 66 -36 47 -37 C17 -47 -19 -43 -47 -30Z";
const MITT = "M-8 -6.5 C-1 -7 3 -9 6 -13 C10 -22 21 -21 19 -11 C30 -13 39 -6 37 3 C35 13 21 15 10 9 C3 7 -2 6.5 -8 6.5";
const SHOE = "M-12 -9 C-9 -19 7 -21 16 -13 C32 -15 45 -7 41 1 C37 6 -3 6 -11 3 C-16 0 -15 -5 -12 -9Z";
const BAG = "M-27 -13 C-14 -24 16 -23 26 -9 C33 8 22 26 -2 26 C-27 26 -38 4 -27 -13Z";
// one big flowing shape, in two beats: the sweep back, then the flip. `lift` swings the tip when she moves.
export const hair = (l) => `M-20 -42 C-50 -44 -66 -24 -66 -4 C-67 8 -74 ${14 - l * 0.3} -84 ${15 - l * 0.6} C-92 ${16 - l * 0.8} -99 ${11 - l} -100 ${2 - l} C-116 ${20 - l} -108 ${48 - l * 0.6} -82 ${51 - l * 0.4} C-58 ${54 - l * 0.2} -36 40 -28 20 C-16 0 -10 -30 -20 -42Z`;
export const strands = (l) => [`M-56 -8 C-58 10 -68 ${24 - l * 0.4} -86 ${28 - l * 0.7}`, `M-45 8 C-50 ${24 - l * 0.2} -64 ${38 - l * 0.3} -82 ${39 - l * 0.4}`, `M-93 ${24 - l * 0.8} C-97 ${33 - l * 0.7} -92 ${41 - l * 0.6} -84 ${43 - l * 0.5}`];
// the collar, round the foot of the neck (0 0), turned with the top of the spine
// two flaps that meet at the point of the V (the 3D collar is laid out from the same two shapes)
export const FLAPS = ["M-14 -6 C-9 1 0 7 9 10 C2 18 -8 21 -20 17 C-26 8 -23 -2 -14 -6Z", "M9 10 C12 4 13 -2 13 -9 C20 -8 27 -3 29 4 C30 11 28 18 24 23 C19 19 13 15 9 10Z"];
const COLLAR = "M-14 -6 C-9 1 0 7 9 10 C12 4 13 -2 13 -9 C20 -8 27 -3 29 4 C30 11 28 18 24 23 C19 19 13 15 9 10 C2 18 -8 21 -20 17 C-26 8 -23 -2 -14 -6Z";

/** where the neck and head sit for a pose: everything comes from the spine and the head tilt, nothing is a fixed offset */
export function rigHead(p) {
  const base = p.spine[3], t = tan(p.spine, 1), spineAng = Math.atan2(t[0], -t[1]) * 180 / Math.PI;
  const mid = ((spineAng + p.tilt) / 2) * Math.PI / 180, end = [base[0] + Math.sin(mid) * NECK.len, base[1] - Math.cos(mid) * NECK.len];
  const r = p.tilt * Math.PI / 180, [ax, ay] = NECK.anchor;
  const head = [end[0] - (ax * Math.cos(r) - ay * Math.sin(r)), end[1] - (ax * Math.sin(r) + ay * Math.cos(r))];
  const up = [Math.sin(r), -Math.cos(r)];
  const neck = [[base[0] - t[0] * 16, base[1] - t[1] * 16], [base[0] + t[0] * 12, base[1] + t[1] * 12], [end[0] - up[0] * 16, end[1] - up[1] * 16], end];
  return { base, spineAng, end, head, neck };
}

export const POSES = [
  { name: "telling", legB: [[-12, -130], [-18, -94], [-30, -52], [-36, -14]], legF: [[10, -128], [24, -92], [26, -50], [38, -5]], shoe: [0, 0],
    spine: [[-2, -108], [-14, -148], [-4, -192], [12, -224]], tilt: 5, hair: 0, armB: [[-8, -204], [-54, -200], [-86, -166], [-80, -130]], armF: [[16, -190], [40, -146], [90, -146], [112, -190]], wrist: [20, -30],
    bag: [-36, -134, 10], face: {} },
  { name: "the big moment", legB: [[-4, -128], [-2, -92], [-8, -52], [-18, -10]], legF: [[16, -126], [48, -118], [70, -86], [92, -54]], shoe: [0, -16],
    spine: [[6, -108], [20, -146], [10, -190], [-18, -222]], tilt: -9, hair: 20, armB: [[-22, -196], [-62, -166], [-108, -160], [-136, -194]], armF: [[-4, -194], [36, -168], [90, -184], [108, -244]], wrist: [30, -30],
    bag: [-30, -132, 28], face: { happy: true } },
];

export function drawTeller(g, p, solid) {
  const H0 = rigHead(p), H = [H0.head[0], H0.head[1], p.tilt], C = [H0.base[0], H0.base[1], H0.spineAng * 0.75];
  const body = tube(p.spine, [112, 74, 52, 36], { s: 18, e: 9 });
  const neck = tube(H0.neck, NECK.width, { s: 4, e: 4 });
  const arm = (c, wrist, flip) => { const t = tube(c, [25, 17.5, 13.5], { e: 3 }), k = 0.88; return { t, tf: [t.end[0], t.end[1], t.ang + wrist, k, flip ? -k : k] }; };
  const aB = arm(p.armB, p.wrist[0], true), aF = arm(p.armF, p.wrist[1], false);
  const leg = (c, rot) => { const t = tube(c, [28, 19, 13]); return { t, shoe: [t.end[0], t.end[1], rot] }; };
  const lB = leg(p.legB, p.shoe[0]), lF = leg(p.legF, p.shoe[1]), bag = [p.bag[0], p.bag[1], p.bag[2]], hairD = hair(p.hair);

  // the ground shadow joins the feet (left out of a silhouette)
  const xs = [p.legB, p.legF].filter((c) => c[3][1] > -30).map((c) => c[3][0]); if (xs.length < 2) xs.push(xs[0] + 30);
  g.save(); g.fillStyle = solid ? "transparent" : "rgba(150,80,50,.22)"; g.beginPath(); g.ellipse((xs[0] + xs[1]) / 2 + 8, 0, Math.abs(xs[1] - xs[0]) / 2 + 40, 11, 0, 0, 7); g.fill(); g.restore();

  const parts = [[lB.t.d, COL.legBack], [SHOE, COL.shoeBack, lB.shoe], [lF.t.d, COL.legFront], [SHOE, COL.shoeFront, lF.shoe], [aB.t.d, COL.coatShade], [MITT + "Z", COL.skin, aB.tf], [body.d, COL.coat],
    [BAG, COL.bag, bag], [hairD, COL.hair, H], [neck.d, COL.skin], [HEAD, COL.skin, H], [CAP, COL.cap, H], [aF.t.d, COL.coat], [MITT + "Z", COL.skin, aF.tf], [COLLAR, COL.coat, C]];
  const line = solid || INK;
  for (const [d, , tf] of parts) { stroke(g, d, OUT * 2, line, tf); g.save(); g.translate(...DROP); stroke(g, d, OUT * 2, line, tf); g.restore(); }   // one union outline
  if (solid) { for (const [d, , tf] of parts) fill(g, d, solid, tf); return H0; }
  // legs and shoes
  fill(g, lB.t.d, COL.legBack); fill(g, SHOE, COL.shoeBack, lB.shoe); stroke(g, SHOE, IN, INK, lB.shoe);
  fill(g, lF.t.d, COL.legFront); inside(g, lB.t.d, null, () => { stroke(g, lF.t.left(0, 1)); stroke(g, lF.t.right(0, 1)); }); fill(g, SHOE, COL.shoeFront, lF.shoe); stroke(g, SHOE, IN, INK, lF.shoe);
  // back arm, then the coat over its root
  hand(g, aB, COL.coatShade);
  fill(g, body.d, COL.coat);
  inside(g, body.d, null, () => {
    stroke(g, body.left(0.02, 0.8), 17, COL.coatShade);
    g.save(); g.translate(1, 7); fill(g, COLLAR, COL.coatShade, C); g.restore();   // the collar throws a shadow on the coat
    const a = bez(p.spine, 0.9); stroke(g, `M${a[0] - 20} ${a[1] + 2} Q${p.bag[0] + 6} ${p.bag[1] - 40} ${p.bag[0] + 2} ${p.bag[1] - 10}`, 8.5, COL.strap);
    stroke(g, body.left(0, 0.62)); // the coat's back edge where it crosses the sleeve
  });
  const placket = [bez(p.spine, 0.8), bez(p.spine, 0.45), bez(p.spine, 0.08)];
  stroke(g, `M${placket[0][0] + 13} ${placket[0][1] + 8} Q${placket[1][0] + 19} ${placket[1][1]} ${placket[2][0] + 12} ${placket[2][1] + 4}`);
  for (const t of [0.4, 0.18]) { const q = bez(p.spine, t); dot(g, q[0] + 27, q[1], 5.6); dot(g, q[0] + 27, q[1], 3.9, COL.gold); }
  // bag
  fill(g, BAG, COL.bag, bag); stroke(g, BAG, IN, INK, bag); stroke(g, "M-28 -11 Q-2 9 26 -9", IN, INK, bag); dot(g, -1, 5.5, 5.5, COL.gold, bag); stroke(g, "M-6.5 5.5 a5.5 5.5 0 1 0 11 0 a5.5 5.5 0 1 0 -11 0", 1.8, INK, bag);
  // hair behind the neck
  fill(g, hairD, COL.hair, H); stroke(g, hairD, IN, INK, H); for (const s of strands(p.hair)) stroke(g, s, 2.4, COL.hairLine, H);
  // neck: its own two lines, ending under the jaw above and inside the collar below
  fill(g, neck.d, COL.skin); stroke(g, neck.left(0.05, 0.96)); stroke(g, neck.right(0.05, 0.96));
  // head
  fill(g, HEAD, COL.skin, H);
  inside(g, neck.d, null, () => at(g, H, () => { g.translate(0, 7); fill(g, HEAD, "rgba(190,110,80,.32)"); }));   // shade under the chin
  fill(g, HEAD, COL.skin, H);
  inside(g, HEAD, H, () => { fill(g, HAIRCAP, COL.hair, H); stroke(g, HAIRLINE, IN, INK, H); });
  stroke(g, JAW, IN + 0.5, INK, H);
  face(g, H, p.face);
  // cap
  fill(g, CAP, COL.cap, H); stroke(g, CAP, IN, INK, H); stroke(g, "M-43 -33.5 C-17 -46 19 -50 48 -41", IN, INK, H); dot(g, 24, -66, 8, COL.gold, H); stroke(g, "M16 -66 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0", 1.8, INK, H);
  // front arm, then the collar lies over its root
  hand(g, aF, COL.coat);
  fill(g, COLLAR, COL.coat, C); stroke(g, COLLAR, IN + 0.4, INK, C);
  return H0;
}

/** the hand grows out of the sleeve: the sleeve covers the wrist and ends in one curved cuff line */
function hand(g, a, colour) {
  fill(g, MITT + "Z", COL.skin, a.tf); stroke(g, MITT, IN, INK, a.tf);
  fill(g, a.t.d, colour); stroke(g, a.t.left(0.24, 1)); stroke(g, a.t.right(0.24, 1));
  const l = a.t.L[40], r = a.t.R[40], d = a.t.dir; stroke(g, `M${P(l)} Q${P([(l[0] + r[0]) / 2 + d[0] * 6, (l[1] + r[1]) / 2 + d[1] * 6])} ${P(r)}`);
}

/** her own face: big eyes set high with lashes, a small turned up nose, freckles, a wide low mouth */
function face(g, H, o) {
  at(g, H, () => {
    if (o.happy) { stroke(g, "M0 -11 Q10 -27 20 -13", 4.4); stroke(g, "M27 -14 Q35 -29 42 -16", 4.4); stroke(g, "M1 -13 l-7 -3 M41 -18 l5 -5", 2.6); }
    else {
      for (const [x, y, rx, ry] of [[10, -12, 10.5, 15.5], [31.5, -14, 9, 14]]) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = COL.cream; g.fill(); g.strokeStyle = INK; g.lineWidth = 2.6; g.stroke(); dot(g, x + 3, y + 1, 5); dot(g, x + 4.8, y - 1.2, 1.6, "#fff"); }
      stroke(g, "M0.5 -18 q-5 -1 -8 -6 M2 -23 q-4 -2 -5 -8 M6 -26.5 q-2 -3 -1 -8 M38.5 -22 q5 -2 7 -7 M36 -26 q2 -3 2 -8", 2.7);
    }
    stroke(g, o.happy ? "M0 -33 Q9 -40 19 -35 M27 -37 Q34 -42 41 -36" : "M-1 -31.5 Q8 -39 18 -35 M27 -37 Q34 -41 41 -35.5", 4);
    g.save(); g.globalAlpha = 0.65; g.fillStyle = COL.blush; g.beginPath(); g.ellipse(-3, 14, 9.5, 6, -0.2, 0, 7); g.fill(); g.restore();
    for (const [x, y] of [[-5, 6], [2, 8.5], [-1, 2]]) dot(g, x, y, 1.5, "#a4603c");
    const mouth = o.happy ? "M9 17 Q27 27 45 14 C46 36 36 43 25 42 C14 40 9 30 9 17Z" : "M11 21 Q27 29 43 18 C42 32 35 39 26 38.5 C17 37 12 30 11 21Z";
    fill(g, mouth, COL.mouth);
    g.save(); g.clip(new Path2D(mouth)); fill(g, "M15 44 Q24 26 38 34 Q36 46 24 46Z", COL.tongue); g.restore();
    stroke(g, mouth, IN); stroke(g, o.happy ? "M7 15 q3 -1 4 3" : "M9 19 q3 -1 4 3", 2.4);
    const ear = "M-25 -6 C-39 -13 -46 3 -37 10 C-33 13 -28 12 -25 8";
    fill(g, ear + "Z", COL.skin); stroke(g, ear, IN); stroke(g, "M-35 -1 q6 0 5 7", 2.2);
  });
}
