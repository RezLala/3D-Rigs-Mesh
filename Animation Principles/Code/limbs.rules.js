// HARD RULE FOR EVERY RIG (2 December 2026): a character always has both arms with hands and both legs with feet,
// connected and animated. A character is never shown without an arm or a leg. This runs on every posed frame and stops
// loudly, naming the character, the limb and the time.
//   present   every limb mesh exists, is in the character's group, is visible, and the group is in a scene
//   joined    no gap at shoulder, elbow, wrist, hip, knee or ankle, nor anywhere along the limb
//   whole     no limb is collapsed to nothing, or buried so deep in the head or body that it disappears
//   animated  a walk moves both arms and both legs (checkWalk, called on whole moves)
// A limb hidden behind the body from the camera's side is natural and is NOT a failure: nothing here looks from a camera.
//   const guard = limbGuard({ who, items, hands, group, sizes })   once, after the bind
//   guard.check(j, time)                                           at the end of every skinTo
import * as THREE from "three";
import { depthInBody } from "./body.rules.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const NAME = { arm0: "right arm", arm1: "left arm", leg0: "right leg", leg1: "left leg" };
const JOINTS = { arm: ["shoulder", "elbow", "wrist"], leg: ["hip", "knee", "ankle"] };
const BINS = 12;
/** metres. gap: the most two neighbouring pieces of one limb may stand apart; shrink: the least share of the built length
 *  and thickness a limb may keep; buried: the share of a forearm and hand (shin and foot) that may be inside head or body;
 *  travel: how far each hand and foot must move over a walk */
export const LIMB_RULE = { gap: 0.035, shrink: 0.55, buried: 0.95, travel: 0.05 };

/** at most n of the list, evenly */
const some = (list, n) => (list.length <= n ? list : list.filter((_, i) => i % Math.ceil(list.length / n) === 0));
const point = (p) => V().fromBufferAttribute(p.item.mesh.geometry.attributes.position, p.i);
const nearestGap = (a, b) => { let best = Infinity; for (const p of a) for (const q of b) { const d = p.distanceToSquared(q); if (d < best) best = d; } return Math.sqrt(best); };
const middle = (list) => list.reduce((a, p) => a.add(p), V()).divideScalar(list.length || 1);

export function limbGuard({ who, items, hands, group, sizes }) {
  // ---------- which points belong to which limb, from the bind ----------
  const pick = (test, weightOf) => { const out = []; for (const item of items) for (const f of item.inf) if (test(f)) for (let i = 0; i < item.count; i++) if (f.w[i] > weightOf) out.push({ item, i, k: f.k ? f.k[i] / 48 : 1 }); return out; };
  const isLimbMesh = new Set(), limbs = [];
  for (const kind of ["arm", "leg"]) for (const side of [0, 1]) {
    const key = kind + side, all = pick((f) => f.kind === "curve" && f.name === key, 0.5);
    const bins = Array.from({ length: BINS }, (_, b) => some(all.filter((p) => Math.min(BINS - 1, (p.k * BINS) | 0) === b), 90));
    const end = kind === "leg" ? pick((f) => f.kind === "solid" && (f.name === "shoe" + side || f.name === "tip" + side), 0.5) : [];
    const meshes = new Set([...all, ...end].map((p) => p.item.mesh));
    const five = kind === "arm" ? hands?.[side] : null;   // five finger hands are their own meshes; mitten hands are items bound to "hand0", "hand1"
    if (five) for (const m of five.meshes) meshes.add(m);
    else if (kind === "arm") for (const p of pick((f) => f.kind === "solid" && f.name === "hand" + side, 0.5)) { meshes.add(p.item.mesh); end.push(p); }
    for (const m of meshes) isLimbMesh.add(m);
    limbs.push({ key, kind, side, bins, end: some(end, 260), five, meshes: [...meshes] });
  }
  const bodyPoints = some(pick((f) => f.name === "torso" || f.name === "legR" || f.name === "legL", 0.5), 1600);

  /** the meshes that must be on show: -> list of what is wrong */
  function shown() {
    const wrong = [];
    let g = group;
    while (g.parent) { if (!g.visible) wrong.push("the whole character: hidden"); g = g.parent; }
    if (!g.isScene || !g.visible) wrong.push("the whole character: not in a visible scene");
    if ([group.scale.x, group.scale.y, group.scale.z].some((s) => Math.abs(s) < 0.05)) wrong.push("the whole character: scaled to nothing");
    for (const l of limbs) {
      const bad = l.meshes.find((m) => m.parent !== group || !m.visible || m.material?.visible === false || Math.min(Math.abs(m.scale.x), Math.abs(m.scale.y), Math.abs(m.scale.z)) < 0.05);
      if (bad) wrong.push(`${NAME[l.key]}: a mesh is hidden, removed or scaled away (${bad.userData.name})`);
    }
    return wrong;
  }

  /** the shape of one limb as it stands: -> { length, thick, gaps: [m between neighbour pieces], bins: [points] } */
  function shape(l) {
    const bins = l.bins.map((b) => b.map(point)), full = bins.map((b, i) => ({ b, i })).filter((x) => x.b.length > 2);
    const mids = full.map((x) => middle(x.b.slice()));
    let length = 0, thick = 0;
    for (let i = 1; i < mids.length; i++) length += mids[i].distanceTo(mids[i - 1]);
    full.forEach((x, n) => (thick += x.b.reduce((a, p) => a + p.distanceTo(mids[n]), 0) / x.b.length / full.length));
    const gaps = full.slice(1).map((x, n) => ({ at: x.i / BINS, gap: nearestGap(full[n].b, x.b) }));
    return { bins, length, thick, gaps };
  }

  // the limbs as built (the meshes still stand in their bind pose here): what "collapsed" is measured against
  const built = limbs.map((l) => { const s = shape(l); return { length: s.length, thick: s.thick }; });
  /** -> { problems: [text], worst: { joint: gap in m } } for the pose now on the meshes. j: the joints it was skinned to */
  function look(j) {
    const problems = shown(), worst = {}, body = bodyPoints.map(point);
    const note = (name, gap) => (worst[name] = Math.max(worst[name] || 0, gap));
    const shapes = limbs.map(shape);
    limbs.forEach((l, n) => {
      const s = shapes[n], name = NAME[l.key], [root, mid, far] = JOINTS[l.kind];
      const at = l.five?.geos[0].attributes.position;
      const tip = at ? some(Array.from({ length: at.count }, (_, k) => V().fromBufferAttribute(at, k)), 260) : l.end.map(point);
      const flat = s.bins.flat();
      if (flat.length < 20) problems.push(`${name}: not there`);
      if (tip.length < 20) problems.push(`${name}: no ${l.kind === "arm" ? "hand" : "foot"}`);
      if (flat.length < 20 || tip.length < 20) return;
      if (flat.some((p) => !Number.isFinite(p.x + p.y + p.z)) || tip.some((p) => !Number.isFinite(p.x + p.y + p.z))) problems.push(`${name}: broken positions`);
      const joint = (label, gap) => { note(label, gap); if (gap > LIMB_RULE.gap) problems.push(`${name}: gap of ${(gap * 1000).toFixed(0)} mm at the ${label}`); };
      const start = s.bins.slice(0, 3).flat();
      joint(root, nearestGap(start, body));
      for (const g of s.gaps) joint(g.at > 0.35 && g.at < 0.65 ? mid : g.at <= 0.35 ? root : far, g.gap);
      joint(far, nearestGap(s.bins.slice(-3).flat(), tip));
      if (s.length < built[n].length * LIMB_RULE.shrink || s.thick < built[n].thick * LIMB_RULE.shrink) problems.push(`${name}: collapsed (length ${(s.length * 1000).toFixed(0)} mm, thickness ${(s.thick * 1000).toFixed(0)} mm)`);
      if (sizes && j) {
        const outer = some([...s.bins.slice(BINS / 2).flat(), ...tip], 50), only = { ...sizes, leg: sizes.leg.map(() => 0) };
        const inside = outer.filter((p) => depthInBody(j, only, [p]) > 0.012).length / outer.length;
        if (inside > LIMB_RULE.buried) problems.push(`${name}: buried in the head or body (${(inside * 100).toFixed(0)}% of it inside)`);
      }
    });
    return { problems: [...new Set(problems)], worst };
  }

  const stop = (problems, time) => { if (problems.length) throw new Error(`LIMB RULE | ${who} | ${time === undefined ? "this frame (pass time to skinTo to name it)" : "time " + time} | ${problems.join(" | ")}`); };
  // also at the moment of drawing, so a page cannot hide a limb after posing it
  const first = items.find((it) => !isLimbMesh.has(it.mesh)) || items[0];
  first.mesh.onBeforeRender = () => stop(shown(), guard.time);
  const guard = { time: undefined, worst: {}, look, shown, check(j, time) { guard.time = time; const r = look(j); for (const [k, v] of Object.entries(r.worst)) guard.worst[k] = Math.max(guard.worst[k] || 0, v); stop(r.problems, time); } };
  return guard;
}

/** frames: [{ j }] through one whole walk. Every hand must move against its shoulder and every foot against its hip.
 *  -> { travel: { limb: m }, still: [names of limbs that did not move] } */
export function checkWalk(frames) {
  const travel = {}, still = [];
  for (const kind of ["arm", "leg"]) for (const side of [0, 1]) {
    const rel = frames.map(({ j }) => (kind === "arm" ? j.arms[side].ha.clone().sub(j.arms[side].pts[0]) : j.legs[side].ft.clone().sub(j.legs[side].hip)));
    let far = 0; for (const a of rel) for (const b of rel) far = Math.max(far, a.distanceTo(b));
    travel[kind + side] = far; if (far < LIMB_RULE.travel) still.push(NAME[kind + side]);
  }
  return { travel, still };
}
