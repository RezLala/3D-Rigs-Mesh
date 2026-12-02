// The seven moves of the moving skeleton (Arms, Wrists and hands, Legs, Back bends, Neck twists, Limb twists, Walk), as
// flat poses in degrees for body.rules.js. MOVES[i].at(seconds) -> P. Same numbers as Skeleton.Demo/skeleton.js.
// ------------------------------------------------------------------ the moves
const ease = (u) => u * u * (3 - 2 * u);
/** value through [seconds, value] keys */
function k(t, ...keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, x] = keys[i - 1], [b, y] = keys[i]; return x + (y - x) * ease((t - a) / (b - a)); }
  return keys[keys.length - 1][1];
}
const both = (P, key, v) => { P[key + "L"] = v; P[key + "R"] = v; };

export const MOVES = [
  { name: "Arms", note: "Shoulder up to 170, collar bone rises with it, elbow to 145, elbows kept out", length: 12, at(t) {
    const P = {};
    both(P, "shFlex", k(t, [0, 0], [1.5, 170], [3, 0], [6, 0], [7.5, 45], [9, 45], [10, 0]));
    both(P, "shAbd", k(t, [3, 0], [4.5, 165], [6, 0], [7.5, 55], [9, 55], [10, 0]));
    both(P, "elbow", k(t, [0, 8], [6.5, 8], [7.8, 145], [9, 60], [10, 145], [11.6, 8]));
    both(P, "shRot", k(t, [6.5, 0], [8, 45], [10, 45], [11.5, 0]));
    both(P, "curl", 15); return P; } },
  { name: "Wrists and hands", note: "The radius turns round the ulna and carries the hand: 85 each way, never a full turn", length: 14, at(t) {
    const P = {};
    both(P, "elbow", k(t, [0, 8], [1, 90], [13, 90], [14, 8])); both(P, "shAbd", k(t, [0, 0], [1, 14], [13, 14], [14, 0]));
    both(P, "twist", k(t, [1, 0], [2.2, 85], [3.8, -85], [5, 0]));
    both(P, "wFlex", k(t, [5, 0], [6, 65], [7.2, -55], [8, 0]));
    both(P, "wSide", k(t, [8, 0], [8.7, 15], [9.8, -25], [10.4, 0]));
    both(P, "curl", k(t, [0, 10], [10.4, 8], [11.4, 90], [12.2, 90], [13, 5])); return P; } },
  { name: "Legs", note: "Hip, knee and ankle in turn, then a squat with the feet flat", length: 15, at(t) {
    const P = {};
    P.hipFlexR = k(t, [0, 0], [1.2, 95], [2.4, 95], [3.4, -18], [4.4, 0]); P.kneeR = k(t, [0, 0], [1.2, 95], [2, 10], [2.4, 10], [3.4, 80], [4.4, 0]);
    P.ankleR = k(t, [1.2, 0], [1.7, -45], [2.2, 18], [3, 0]); P.toeR = k(t, [2.4, 0], [3, 40], [4, 0]);
    P.hipAbdL = k(t, [4.6, 0], [5.8, 42], [7, 0]); P.hipFlexL = k(t, [7, 0], [8, 70], [9.4, 0]); P.kneeL = k(t, [7, 0], [8, 110], [9.4, 0]);
    const kn = k(t, [10, 0], [11.8, 105], [12.8, 105], [14.5, 0]), hip = kn * 0.85;
    if (t > 10) { both(P, "knee", kn); both(P, "hipFlex", hip); both(P, "ankle", Math.min(20, kn - hip)); P.pelvisTip = kn * 0.1; P.spineBend = kn * 0.25; both(P, "hipAbd", kn * 0.08); }
    both(P, "shFlex", k(t, [10, 0], [11.8, 75], [12.8, 75], [14.5, 0])); both(P, "shAbd", k(t, [0, 12], [10, 12], [11, 0])); both(P, "elbow", 12); both(P, "curl", 20); return P; } },
  { name: "Back bends", note: "The bend is shared over four spine joints: most low down, the turn mostly in the chest", length: 14, at(t) {
    const P = { spineBend: k(t, [0, 0], [1.8, 80], [3.2, 0], [4.4, -25], [5.6, 0]), spineSide: k(t, [5.6, 0], [6.8, 35], [8.4, -35], [9.6, 0]), spineTurn: k(t, [9.6, 0], [10.8, 45], [12.4, -45], [13.6, 0]) };
    // the arms hang by their own weight as the back leans
    both(P, "shFlex", Math.max(0, P.spineBend)); P.shAbdL = 16 + Math.max(0, P.spineSide); P.shAbdR = 16 + Math.max(0, -P.spineSide); both(P, "elbow", 15); both(P, "curl", 15); P.neckBend = -P.spineBend * 0.15; return P; } },
  { name: "Neck twists", note: "Turn 80 each way, nod, tilt, shared over three neck joints and the head", length: 12, at(t) {
    const P = { neckTurn: k(t, [0, 0], [1.2, 80], [3, -80], [4.2, 0]), neckBend: k(t, [4.2, 0], [5.2, 50], [6.6, -55], [7.6, 0]), neckSide: k(t, [7.6, 0], [8.4, 38], [9.8, -38], [10.8, 0]) };
    both(P, "curl", 15); both(P, "elbow", 8); return P; } },
  { name: "Limb twists", note: "Switch on the twist slices: the far slice turns fully, the near one hardly at all", length: 12, at(t) {
    const P = {};
    both(P, "shAbd", k(t, [0, 0], [1, 45], [11, 45], [12, 0])); both(P, "twist", k(t, [1, 0], [2.4, 85], [4, -85], [5, 0]));
    both(P, "shRot", k(t, [5, 0], [6, 75], [7.4, -60], [8.4, 0])); both(P, "hipRot", k(t, [8.4, 0], [9.2, 40], [10.4, -40], [11.2, 0]));
    both(P, "footRot", k(t, [1, 0], [2.4, 25], [4, -25], [5, 0])); both(P, "hipAbd", 6); both(P, "curl", 10); both(P, "elbow", 10); return P; } },
  { name: "Walk", note: "Arms swing against the legs, hips and chest turn against each other", length: 9.6, at(t) {
    const P = { walk: true }, w = t * Math.PI * 2 / 1.2;
    for (const [side, ph] of [["L", 0], ["R", Math.PI]]) {
      const a = w + ph, swing = Math.max(0, Math.cos(a));
      P["hipFlex" + side] = 4 + 24 * Math.sin(a); P["knee" + side] = 6 + 58 * swing * swing + 10 * Math.max(0, Math.sin(a - 1.9)) ;
      P["ankle" + side] = 6 * Math.sin(a + 1.4) - 8 * Math.max(0, -Math.sin(a + 0.5)); P["toe" + side] = 30 * Math.max(0, -Math.sin(a - 0.3));
      P["shFlex" + side] = -18 * Math.sin(a) + 3; P["elbow" + side] = 18 + 14 * Math.max(0, -Math.sin(a)); P["shAbd" + side] = 2; P["curl" + side] = 25;
    }
    P.pelvisTurn = -6 * Math.sin(w); P.spineTurn = 10 * Math.sin(w); P.neckTurn = -4 * Math.sin(w); P.spineBend = 4; return P; } },
];

