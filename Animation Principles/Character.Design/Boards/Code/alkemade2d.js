// Flight Sergeant Nicholas Alkemade, rear gunner, 1944, drawn in the approved teller style (28 November 2026).
// Face from the 1944 pencil portrait by Ley Kenyon (RAF Museum blog "The indestructible Alkemade"): broad square jaw,
// straight strong nose, heavy level brows, hair combed up and back with a side parting. Hair colour is our choice.
// Kit: Irvin sheepskin suit and chest type parachute harness (same blog), Type C helmet, goggles, flying boots with an
// ankle strap (oldnautibits.com PS106). Mae West life jacket left off so the harness reads and he stays slim.
export const INK = "#2c1c26", OUT = 4.4, IN = 2.7, DROP = [0.5, 1.9];
export const COL = { skin: "#f6d3ae", jacket: "#ad672f", jacketShade: "#8d5026", trouser: "#7a482a", trouserBack: "#66391f", fleece: "#fbe9c4", fleeceShade: "#e6cb98",
  web: "#d9c37c", webShade: "#b59f5c", metal: "#d9d8cc", hair: "#54301f", hairLine: "#2f170f", boot: "#4a2c22", bootBack: "#3b221b", helmet: "#6b3b26", helmetShade: "#52291b",
  lens: "#cfe6c9", mouth: "#6a2030", sock: "#efe0c6", sockBack: "#d9c6a8", sockTip: "#b8553c", blush: "#ee9579", cream: "#fffaf0", gold: "#ffd55a" };

const f = (n) => Math.round(n * 10) / 10, P = (p) => `${f(p[0])} ${f(p[1])}`;
export const bez = (c, t) => [0, 1].map((i) => (1 - t) ** 3 * c[0][i] + 3 * (1 - t) ** 2 * t * c[1][i] + 3 * (1 - t) * t * t * c[2][i] + t ** 3 * c[3][i]);
const tan = (c, t) => { const a = bez(c, Math.max(0, t - 0.01)), b = bez(c, Math.min(1, t + 0.01)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
const wAt = (w, t) => { const x = t * (w.length - 1), i = Math.min(w.length - 2, Math.floor(x)), k = x - i, s = k * k * (3 - 2 * k); return w[i] + (w[i + 1] - w[i]) * (0.5 * k + 0.5 * s); };
function tube(c, w, o = {}) {
  const L = [], R = [];
  for (let i = 0; i <= 40; i++) { const t = i / 40, p = bez(c, t), d = tan(c, t), h = wAt(w, t) / 2; L.push([p[0] - d[1] * h, p[1] + d[0] * h]); R.push([p[0] + d[1] * h, p[1] - d[0] * h]); }
  const cap = (a, b, dir, bulge) => { const k = bulge ?? Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.66; return `C${P([a[0] + dir[0] * k, a[1] + dir[1] * k])} ${P([b[0] + dir[0] * k, b[1] + dir[1] * k])} ${P(b)}`; };
  const d0 = tan(c, 0), d1 = tan(c, 1);
  const d = `M${P(L[0])}` + L.slice(1).map((p) => "L" + P(p)).join("") + cap(L[40], R[40], d1, o.e) + R.slice(0, 40).reverse().map((p) => "L" + P(p)).join("") + cap(R[0], L[0], [-d0[0], -d0[1]], o.s) + "Z";
  const side = (arr, a, b) => "M" + arr.slice(Math.round(a * 40), Math.round(b * 40) + 1).map(P).join("L");
  return { d, c, end: c[3], dir: d1, ang: Math.atan2(d1[1], d1[0]) * 180 / Math.PI, left: (a = 0, b = 1) => side(L, a, b), right: (a = 0, b = 1) => side(R, a, b), L, R };
}
const at = (g, tf, fn) => { g.save(); let k = 1; if (tf) { const [x = 0, y = 0, r = 0, sx = 1, sy = Math.abs(sx)] = tf; g.translate(x, y); g.rotate(r * Math.PI / 180); g.scale(sx, sy); k = Math.abs(sx); } fn(k); g.restore(); };
const stroke = (g, d, w = IN, c = INK, tf) => at(g, tf, (k) => { g.strokeStyle = c; g.lineWidth = w / k; g.lineCap = "round"; g.lineJoin = "round"; g.stroke(new Path2D(d)); });
const fill = (g, d, c, tf) => at(g, tf, () => { g.fillStyle = c; g.fill(new Path2D(d)); });
const shape = (g, d, c, tf, w = IN) => { fill(g, d, c, tf); stroke(g, d, w, INK, tf); };
const dot = (g, x, y, r, c = INK) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const oval = (g, x, y, rx, ry, c, w = IN) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = c; g.fill(); if (w) { g.strokeStyle = INK; g.lineWidth = w; g.stroke(); } };
function inside(g, d, tf, fn) { g.save(); const m = g.getTransform(); if (tf) { const [x = 0, y = 0, r = 0, sx = 1, sy = Math.abs(sx)] = tf; g.translate(x, y); g.rotate(r * Math.PI / 180); g.scale(sx, sy); } const p = new Path2D(d); g.setTransform(g.getTransform()); g.clip(p); g.setTransform(m); fn(); g.restore(); }

// ---------- hands: palm, four fingers and a thumb; wrist at 0 0, fingers toward +x, thumb up ----------
const HAND = "M-7 -7.5 C0 -8.5 5 -10 8 -12 C9 -19 13 -26 19 -26 C25 -25 23 -19 20 -16 C19 -14 18 -13 18 -12 C24 -15 33 -17 37 -14.5 C41 -11 38 -7.5 33 -7 C39 -8 45 -6 45 -2 C45 2.5 39 3 34 2.5 C40 3 43 6 41.5 9.5 C40 13 35 12 30 11 C34 12.5 35.5 16 33 18 C30 20.5 24 17 19 14.5 C12 11 6 8.5 -7 7.5";
const FINGERS = ["M33.5 -7 C29 -6.5 25 -6 22 -5.5", "M34.5 2.5 C30 2.5 25 2 22 1.5", "M30.5 11 C27 10 24 9.5 21 9", "M18 -12 C15 -10 12.5 -8 12.5 -4.5"];

// ---------- feet: origin on the ground under the ankle ----------
const BOOT = "M-15 -48 C-5 -52 8 -52 15 -48 C13 -34 13 -24 16 -18 C30 -19 44 -12 42 -1 C39 8 -4 9 -14 5 C-21 0 -18 -12 -16 -21 C-14 -30 -14 -38 -15 -48Z";
const BOOTF = "M-15 -48 C-5 -52 5 -52 15 -48 C13 -36 13 -25 17 -17 C26 -4 23 7 0 7 C-23 7 -26 -4 -17 -17 C-13 -25 -13 -36 -15 -48Z";
const CUFF = "M-18 -52 C-14 -58 -8 -55 -5 -58 C0 -61 5 -55 9 -57 C15 -58 20 -53 18 -48 C20 -43 16 -40 11 -42 C4 -45 -6 -45 -12 -41 C-18 -39 -22 -46 -18 -52Z";
const SOCK = "M-10 -40 C-4 -44 5 -44 10 -40 C9 -28 9 -20 12 -15 C25 -16 37 -9 35 -1 C32 6 -2 7 -9 3 C-14 -1 -12 -12 -10 -19 C-10 -27 -10 -34 -10 -40Z";
const SOCKF = "M-10 -40 C-4 -44 4 -44 10 -40 C9 -28 9 -20 13 -14 C21 -4 17 6 0 6 C-17 6 -21 -4 -13 -14 C-9 -20 -9 -28 -10 -40Z";

// ---------- head pieces: 0 0 is the middle of the skull ----------
const HEAD = "M-2 -48 C24 -50 41 -36 43 -16 C44 -10 43 -5 42 -2 C45 8 46 22 44 34 C42 47 33 54 19 55 C5 56 -9 52 -19 46 C-35 36 -44 18 -44 -4 C-44 -30 -28 -47 -2 -48Z";
const JAW = "M37 49 C32 53 26 55 19 55 C5 56 -9 52 -19 46";
const HEADF = "M0 -48 C26 -48 43 -32 43 -6 C43 14 41 30 34 43 C27 53 13 56 0 56 C-13 56 -27 53 -34 43 C-41 30 -43 14 -43 -6 C-43 -32 -26 -48 0 -48Z";
const HAIR = "M40 -29 C45 -40 44 -48 39 -52 C50 -58 49 -72 37 -77 C22 -85 -6 -82 -22 -70 C-40 -61 -51 -42 -50 -19 C-50 0 -44 18 -31 29 C-30 22 -26 15 -20 13 C-19 7 -21 0 -23 -5 C-18 -10 -13 -6 -13 4 L-6 5 C-7 -8 -7 -19 -1 -27 C11 -33 27 -31 40 -29Z";
const HAIRMARK = ["M32 -55 C16 -68 -10 -68 -29 -52", "M35 -42 C19 -52 -4 -52 -20 -39", "M-5 -32 C-16 -45 -31 -50 -43 -40", "M41 -66 C45 -58 39 -51 30 -54"];
const HAIRF = "M-43 0 C-52 -28 -48 -54 -33 -66 C-22 -76 -10 -74 -2 -77 C10 -93 40 -92 50 -76 C57 -65 52 -55 42 -55 C51 -40 51 -18 43 0 C40 -7 39 -16 36 -24 C26 -31 15 -34 4 -31 C-7 -28 -17 -26 -25 -31 C-31 -34 -35 -25 -37 -18 C-39 -12 -40 -5 -43 0Z";
const HAIRMARKF = ["M-20 -57 C-4 -76 26 -83 43 -66", "M-17 -44 C-1 -58 22 -58 37 -43", "M-25 -32 C-33 -43 -34 -55 -27 -66", "M38 -78 C48 -76 51 -66 43 -63"];
const NOSE = "M33 -6 C40 1 49 6 53 11 C59 18 54 24 46 23 C39 23 33 21 31 17Z";
const EAR = "M-20 -8 C-34 -16 -43 1 -33 10 C-29 14 -23 13 -20 8";
// Type C helmet, goggles pushed up
const HELM = "M45 -20 C48 -52 25 -68 -4 -66 C-36 -64 -54 -40 -53 -8 C-53 20 -43 41 -27 53 L-9 49 C-14 36 -12 20 -9 6 C-9 -10 -3 -24 7 -28 C21 -33 35 -27 45 -20Z";
const LENSES = ["M-2 -55 C6 -63 20 -61 22 -49 C20 -39 5 -37 -2 -43 C-5 -46 -5 -52 -2 -55Z", "M27 -52 C33 -59 46 -54 46 -43 C42 -35 31 -36 27 -42 C24 -45 24 -49 27 -52Z"];

// ---------- jackets (body coordinates: 0 0 on the ground) ----------
const VIEW = {
  front: {
    jacket: "M-17 -250 C-41 -249 -53 -237 -51 -218 C-48 -193 -34 -175 -32 -153 C-33 -140 -37 -130 -39 -119 C-18 -111 18 -111 39 -119 C37 -130 33 -140 32 -153 C34 -175 48 -193 51 -218 C53 -237 41 -249 17 -250Z",
    hips: "M-35 -126 C-34 -108 -18 -100 0 -111 C18 -100 34 -108 35 -126Z", zip: "M0 -228 C2 -200 -1 -170 0 -118", belt: "M-33 -151 C-12 -145 12 -145 33 -151", 
    legs: [[[-18, -128], [-23, -100], [-27, -66], [-28, -42]], [[18, -128], [23, -100], [27, -66], [28, -42]]], feet: [[-29, -7, 0, -1], [29, -7, 0, 1]],
    arms: [[[-38, -232], [-72, -214], [-74, -174], [-65, -134]], [[38, -232], [72, -214], [74, -174], [65, -134]]], wrist: [-6, 6], flip: [false, true],
    straps: ["M-27 -238 C-24 -210 -14 -185 -5 -164", "M27 -238 C24 -210 14 -185 5 -164"], chest: "M-23 -196 C-8 -191 8 -191 23 -196", legStraps: ["M-5 -158 C-13 -142 -24 -130 -38 -120", "M5 -158 C13 -142 24 -130 38 -120"],
    box: [0, -160], clips: [[-20, -207, 12], [20, -207, -12]], collar: [[0, 0, 0, 1, 1], [0, 0, 0, -1, 1]], head: [0, -322, 0], neck: [[0, -238], [0, -250], [0, -262], [0, -282]],
  },
  quarter: {
    jacket: "M-18 -250 C-40 -248 -52 -235 -50 -216 C-47 -192 -35 -173 -32 -153 C-33 -140 -37 -130 -39 -119 C-20 -111 22 -111 37 -120 C35 -132 31 -142 32 -153 C36 -176 49 -195 49 -216 C49 -235 35 -249 15 -251Z",
    hips: "M-34 -126 C-33 -108 -16 -100 2 -111 C18 -101 31 -108 33 -127Z", zip: "M9 -229 C18 -200 16 -170 11 -118", belt: "M-32 -153 C-8 -144 16 -144 32 -152", 
    legs: [[[-15, -128], [-17, -98], [-29, -70], [-32, -44]], [[15, -128], [25, -98], [23, -70], [28, -42]]], feet: [[-34, -9, 0, 1], [29, -5, 0, 1]],
    arms: [[[-32, -232], [-66, -218], [-82, -176], [-68, -138]], [[32, -230], [56, -180], [96, -178], [102, -220]]], wrist: [4, 4], flip: [false, true],
    straps: ["M-24 -238 C-18 -208 -2 -184 9 -164", "M33 -236 C34 -208 28 -184 20 -164"], chest: "M-15 -196 C4 -189 20 -190 32 -197", legStraps: ["M9 -158 C-4 -142 -20 -130 -37 -122", "M19 -158 C24 -142 30 -132 36 -126"],
    box: [14, -160], clips: [[-11, -208, 20], [29, -208, -8]], collar: [[8, 0, 0, 1, 1], [10, 0, 0, -0.76, 1]], head: [13, -322, 2], neck: [[3, -238], [4, -250], [6, -262], [8, -282]],
  },
};
const LAPEL = "M-4 -231 C-14 -239 -19 -253 -17 -266 C-27 -269 -37 -265 -41 -257 C-51 -257 -54 -246 -48 -242 C-55 -234 -46 -225 -37 -229 C-34 -218 -21 -218 -17 -226 C-12 -223 -7 -226 -4 -231Z";

const strap = (g, d, w = 8.5) => { stroke(g, d, w + 5); stroke(g, d, w, COL.web); };
/** the two clips the parachute pack hooks onto, on lift straps still held flat by stitches: the proof in the story */
function harness(g, V) {
  for (const d of V.legStraps) strap(g, d); for (const d of V.straps) strap(g, d, 10); strap(g, V.chest, 7);
  for (const [x, y, r] of V.clips) at(g, [x, y, r], () => {
    shape(g, "M-5.5 -20 L5.5 -20 L5.5 6 L-5.5 6Z", COL.webShade, null, 2.2);
    for (const k of [-15, -9, -3]) stroke(g, `M-3 ${k} L3 ${k + 3}`, 1.7, COL.cream);
    stroke(g, "M-6 6 C-9 22 9 22 6 6", 6.4); stroke(g, "M-6 6 C-9 22 9 22 6 6", 3, COL.metal); stroke(g, "M-7 6 L7 6", 4.5);
  });
  const [x, y] = V.box; oval(g, x, y, 12, 12, COL.metal); oval(g, x, y, 5.5, 5.5, COL.webShade, 2);
}

function hand(g, a, sleeve) {
  fill(g, HAND + "Z", COL.skin, a.tf); stroke(g, HAND, IN, INK, a.tf); for (const d of FINGERS) stroke(g, d, 2.2, INK, a.tf);
  fill(g, a.t.d, sleeve); stroke(g, a.t.left(0.22, 1)); stroke(g, a.t.right(0.22, 1));
  const cuff = tube([bez(a.t.c, 0.86), bez(a.t.c, 0.9), bez(a.t.c, 0.95), a.t.end], [23, 23], { s: 3, e: 5 }); shape(g, cuff.d, COL.fleece);
}

function eye(g, x, y, rx, ry, look, calm) {
  oval(g, x, y, rx, ry, COL.cream, 0); dot(g, x + look, y + 2, 4.3); dot(g, x + look + 1.5, y + 0.4, 1.4, "#fff");
  g.save(); g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.clip(); g.fillStyle = COL.skin; g.fillRect(x - rx - 2, y - ry - 2, rx * 2 + 4, ry * (1 - calm) + 2); g.restore();
  g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.strokeStyle = INK; g.lineWidth = 2.5; g.stroke();
  const ly = y - ry * calm, w = rx * Math.sqrt(1 - calm * calm); stroke(g, `M${x - w - 1} ${ly} L${x + w + 1} ${ly}`, 3.4);
}
function face(g, quarter, scared) {
  const calm = scared ? 0.97 : 0.42;
  if (quarter) {
    eye(g, 5, -9, 9, 11, 2.5, calm); eye(g, 26, -10, 7.5, 10, 2, calm);
    stroke(g, scared ? "M-6 -28 Q4 -39 15 -31" : "M-6 -24 Q4 -30 15 -26", 6); stroke(g, scared ? "M23 -31 Q31 -39 40 -30" : "M22 -24.5 L37 -23", 5.6);
    fill(g, NOSE, COL.skin); stroke(g, "M37 -2 C42 3 49 6 53 11 C59 18 54 24 46 23 C40 23 35 21 33 17");
    if (scared) shape(g, "M18 31 C23 26 34 27 36 33 C37 42 30 46 25 44 C19 42 15 36 18 31Z", COL.mouth); else { stroke(g, "M13 32 C22 37.5 32 37 39 29", 3.4); stroke(g, "M36.5 26 q5 1 5 7", 2.4); } if (!scared) stroke(g, "M24 45 q4 3 9 0", 2.2);
    g.save(); g.globalAlpha = 0.5; oval(g, -3, 17, 8.5, 5, COL.blush, 0); g.restore();
  } else {
    eye(g, -15, -9, 9.5, 11, 1, calm); eye(g, 15, -9, 9.5, 11, -1, calm);
    stroke(g, scared ? "M-27 -28 Q-17 -40 -5 -31" : "M-27 -23 Q-17 -30 -5 -25", 6); stroke(g, scared ? "M5 -31 Q17 -40 27 -28" : "M6 -24 L26 -23", 6);
    stroke(g, "M-3 -8 C-4 2 -11 10 -10 15 C-9 23 9 23 10 15 C10 12 8 10 6 8");
    if (scared) shape(g, "M-9 32 C-5 26 7 26 10 32 C13 42 6 47 0 47 C-7 47 -13 41 -9 32Z", COL.mouth); else { stroke(g, "M-13 32 C-4 38 8 37 16 28", 3.4); stroke(g, "M14 25 q5 1 5 7", 2.4); stroke(g, "M-4 46 q4 3 9 0", 2.2); }
    g.save(); g.globalAlpha = 0.5; oval(g, -28, 17, 8, 5, COL.blush, 0); oval(g, 28, 17, 8, 5, COL.blush, 0); g.restore();
  }
}
const ears = (quarter) => quarter ? [[0, 0, 0, 1]] : [[-22, 0, 0, 1], [22, 0, 0, -1]];
function helmetFront(g) {
  for (const s of [-1, 1]) at(g, [0, 0, 0, s, 1], () => { shape(g, "M28 -36 C46 -24 50 6 46 24 C42 38 34 46 26 52 C30 38 34 24 34 6 C34 -8 32 -22 28 -36Z", COL.helmet); oval(g, 45, 3, 11, 17, COL.helmetShade); dot(g, 46, 3, 4, COL.metal); });
  shape(g, "M-45 -16 C-50 -48 -28 -66 0 -66 C28 -66 50 -48 45 -16 C32 -28 16 -31 0 -31 C-16 -31 -32 -28 -45 -16Z", COL.helmet); stroke(g, "M0 -65 C-2 -52 -2 -42 0 -32", 2.2);
  stroke(g, "M-48 -33 C-30 -48 30 -48 48 -33", 7); stroke(g, "M-48 -33 C-30 -48 30 -48 48 -33", 3.4, COL.webShade);
  for (const s of [-1, 1]) at(g, [0, 0, 0, s, 1], () => { shape(g, "M4 -52 C12 -60 29 -57 30 -45 C28 -35 11 -34 5 -40 C2 -43 2 -49 4 -52Z", COL.lens, null, 4.6); stroke(g, "M10 -49 q5 -5 11 -4", 2.4, "#fff"); });
  stroke(g, "M-4 -47 L4 -47", 4); stroke(g, "M-30 48 C-12 66 12 66 30 48", 7.5); stroke(g, "M-30 48 C-12 66 12 66 30 48", 3.6, COL.helmet);
}
function helmetQuarter(g) {
  shape(g, HELM, COL.helmet); stroke(g, "M-46 -26 C-30 -46 -12 -52 0 -50", 7.5); stroke(g, "M-46 -26 C-30 -46 -12 -52 0 -50", 3.6, COL.webShade);
  stroke(g, "M-12 -64 C-30 -50 -36 -34 -38 -16", 2.2);
  oval(g, -27, 5, 15, 18, COL.helmetShade); oval(g, -27, 5, 6, 7, COL.metal, 2);
  for (const d of LENSES) shape(g, d, COL.lens, null, 4.6); stroke(g, "M4 -52 q5 -5 11 -4 M31 -49 q4 -4 9 -2", 2.4, "#fff"); stroke(g, "M22 -49 L27 -47", 4);
  stroke(g, "M-20 49 C-2 66 22 66 34 51", 7.5); stroke(g, "M-20 49 C-2 66 22 66 34 51", 3.6, COL.helmet);
}

/** view: "front" or "quarter"; o: { helmet, socks }; solid draws the silhouette */
export function drawAlkemade(g, view, o = {}, solid) {
  const V = VIEW[view], Q = view === "quarter", H = V.head, head = Q ? HEAD : HEADF, hairD = Q ? HAIR : HAIRF;
  const neck = tube(V.neck, [30, 25, 24, 26], { s: 4, e: 4 });
  const arm = (i) => { const t = tube(V.arms[i], [29, 20, 15.5], { e: 2 }); return { t, tf: [t.end[0], t.end[1], t.ang + V.wrist[i], 0.92, V.flip[i] ? -0.92 : 0.92] }; };
  const A = [arm(0), arm(1)], L = V.legs.map((c) => tube(c, [33, 23, 18]));
  const foot = o.socks ? (Q ? SOCK : SOCKF) : (Q ? BOOT : BOOTF), feet = V.feet.map(([x, y, r, s]) => [x, y, r, s, 1]);
  g.save(); g.fillStyle = solid ? "transparent" : "rgba(150,80,50,.22)"; g.beginPath(); g.ellipse(Q ? 3 : 0, 0, 78, 11, 0, 0, 7); g.fill(); g.restore();

  const parts = [[L[0].d], [L[1].d], [V.hips], [foot, feet[0]], [foot, feet[1]], [HAND + "Z", A[0].tf], [HAND + "Z", A[1].tf], [A[0].t.d], [A[1].t.d], [V.jacket], [neck.d], [head, H]];
  if (!o.socks) parts.push([CUFF, feet[0]], [CUFF, feet[1]]);
  if (o.helmet) { if (Q) parts.push([HELM, H]); else parts.push(["M-45 -16 C-50 -48 -28 -66 0 -66 C28 -66 50 -48 45 -16 C58 -6 58 18 44 22 L-44 22 C-58 18 -58 -6 -45 -16Z", H]); }
  else { parts.push([hairD, H]); for (const e of ears(Q)) parts.push([EAR + "Z", [H[0] + e[0], H[1] + e[1], H[2], e[3], 1]]); }
  if (Q) parts.push([NOSE, H]);
  for (const c of V.collar) parts.push([LAPEL, c]);
  for (const [d, tf] of parts) { stroke(g, d, OUT * 2, solid || INK, tf); g.save(); g.translate(...DROP); stroke(g, d, OUT * 2, solid || INK, tf); g.restore(); }
  if (solid) { for (const [d, tf] of parts) fill(g, d, solid, tf); return; }

  fill(g, V.hips, COL.trouser);
  L.forEach((t, i) => { fill(g, t.d, Q && i === 0 ? COL.trouserBack : COL.trouser); stroke(g, t.left(0.14, 1)); stroke(g, t.right(0.14, 1)); });
  feet.forEach((tf, i) => {
    const back = Q && i === 0;
    if (o.socks) {
      shape(g, foot, back ? COL.sockBack : COL.sock, tf); inside(g, foot, tf, () => at(g, tf, () => { oval(g, Q ? 36 : 0, Q ? -2 : 7, Q ? 13 : 17, Q ? 11 : 9, COL.sockTip, 2.2); for (const y of [-36, -31]) stroke(g, `M-12 ${y} Q0 ${y + 4} 12 ${y}`, 2.4, COL.sockTip); }));
    } else {
      shape(g, foot, back ? COL.bootBack : COL.boot, tf);
      stroke(g, Q ? "M-17 -15 C-6 -10 7 -11 16 -18" : "M-18 -14 C-8 -9 8 -9 18 -14", 7.6, INK, tf); stroke(g, Q ? "M-17 -15 C-6 -10 7 -11 16 -18" : "M-18 -14 C-8 -9 8 -9 18 -14", 3.6, COL.webShade, tf);
      at(g, tf, () => oval(g, Q ? 5 : 10, Q ? -13.5 : -11, 4, 4, COL.metal, 2));
      stroke(g, Q ? "M-15 1 C0 5 26 5 41 -1" : "M-19 0 C-8 5 8 5 19 0", 2.4, INK, tf);
      shape(g, CUFF, back ? COL.fleeceShade : COL.fleece, tf);
    }
  });
  // arms, then the jacket over their roots
  hand(g, A[0], Q ? COL.jacketShade : COL.jacket); if (!Q) hand(g, A[1], COL.jacket);
  fill(g, V.jacket, COL.jacket);
  inside(g, V.jacket, null, () => {
    stroke(g, "M-38 -246 C-60 -210 -30 -170 -40 -112", 19, COL.jacketShade);
    stroke(g, V.belt, 17); stroke(g, V.belt, 12, COL.jacketShade);
    stroke(g, V.zip, 4.6); stroke(g, V.zip, 1.6, COL.metal);
    for (const c of V.collar) { g.save(); g.translate(0, 8); fill(g, LAPEL, "rgba(80,35,20,.32)", c); g.restore(); }
  });
  stroke(g, V.jacket, IN);
  harness(g, V);
  // neck, head, hair or helmet, face
  fill(g, neck.d, COL.skin); stroke(g, neck.left(0.05, 0.96)); stroke(g, neck.right(0.05, 0.96));
  inside(g, neck.d, null, () => at(g, H, () => { g.translate(0, 8); fill(g, head, "rgba(190,110,80,.34)"); }));
  fill(g, head, COL.skin, H); stroke(g, Q ? JAW : HEADF, IN + 0.4, INK, H);
  if (!o.helmet) {
    shape(g, hairD, COL.hair, H); for (const d of Q ? HAIRMARK : HAIRMARKF) stroke(g, d, 2.6, COL.hairLine, H);
    for (const e of ears(Q)) { const tf = [H[0] + e[0], H[1] + e[1], H[2], e[3], 1]; fill(g, EAR + "Z", COL.skin, tf); stroke(g, EAR, IN, INK, tf); stroke(g, "M-33 -2 q7 0 5 8", 2.2, INK, tf); }
  }
  at(g, H, () => { face(g, Q, o.scared); if (o.helmet) (Q ? helmetQuarter : helmetFront)(g); });
  if (Q) hand(g, A[1], COL.jacket);
  for (const c of V.collar) shape(g, LAPEL, COL.fleece, c, IN + 0.4);
}
export const headAt = (view) => VIEW[view].head;
