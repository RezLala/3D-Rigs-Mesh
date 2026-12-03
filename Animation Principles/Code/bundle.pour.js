// SAVED MOVE, THE POUR: a bundle of long rigid strands (dry spaghetti, sticks, straws) slides out of a tipped sleeve and
// comes to rest on whatever is under it.
// Nothing here knows about the character: give it the surfaces to rest on and where the sleeve is.
//   const field = restField(R)                      R: strand radius, metres
//   field.addMesh(positions, normals, indices, keep) surfaces to rest on (world space, up = +Y); keep(point) -> bool
//   field.rest / field.settle(centre, dir, length)  lays one strand (settle: into the nearest hollow): -> { p: centre, d: direction, contacts }; it then carries the next
//   field.lift(centre, dir, length)                 how far a strand in flight must rise to stay out of the surfaces
//   field.depth(centre, dir, length)                how deep a strand sits inside the surfaces, metres
//   slideAndFall(o)                                 where a strand is, k frames after it starts to go
import * as THREE from "three";
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export function restField(R, cell = 0.004) {
  let lastAt = "";
  const surf = new Map(), rods = new Map();
  const key = (x, z) => (Math.floor(x / cell) + 4096) * 8192 + Math.floor(z / cell) + 4096;
  const put = (map, p, extra) => { const k = key(p.x, p.z); let l = map.get(k); if (!l) map.set(k, (l = [])); l.push({ p, ...extra }); };
  function near(map, x, z, reach, fn) {
    const n = Math.ceil(reach / cell);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const q of map.get(key(x + i * cell, z + j * cell)) || []) { const d = Math.hypot(q.p.x - x, q.p.z - z); if (d < reach) fn(q, d); }
  }
  /** the surfaces to rest on, sampled every 1.5 mm */
  function addMesh(pos, nor, index, keep = () => true, tag = "", step = 0.0015) {
    const at = (a, i) => V(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => at(pos, index[t + k]));
      if (!keep(a) && !keep(b) && !keep(c)) continue;
      const [na, nb, nc] = [0, 1, 2].map((k) => at(nor, index[t + k]));
      const m = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / step));
      for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const u = i / m, v = j / m, w = 1 - u - v;
        put(surf, V().addScaledVector(a, w).addScaledVector(b, u).addScaledVector(c, v), { tag, n: V().addScaledVector(na, w).addScaledVector(nb, u).addScaledVector(nc, v).normalize() }); }
    }
  }
  const samples = (L) => { const m = Math.ceil(L / 0.003); return Array.from({ length: m + 1 }, (_, k) => (k / m - 0.5) * L); };
  /** the least height the strand's line may have over x, z: the surfaces (only those within `under` below `top`) and the strands already down */
  function floorAt(x, z, top = Infinity, withRods = true) {
    let h = -Infinity;
    near(surf, x, z, R + 0.0008, (q) => { if (q.p.y < top) h = Math.max(h, q.p.y + R); });
    if (withRods) near(rods, x, z, 2 * R, (q, d) => { if (q.p.y < top) h = Math.max(h, q.p.y + Math.sqrt(4 * R * R - d * d)); });
    return h;
  }
  /** lays a rigid strand on what is below: the lowest its centre can go with no point inside anything (its two resting points).
   *  dry: only try the place, nothing is laid down */
  function rest(centre, dir, L, dry = false) {
    const d = V(dir.x, 0, dir.z).normalize(), s = samples(L), h = s.map((k) => floorAt(centre.x + d.x * k, centre.z + d.z * k));
    const at = (b) => { let a = -Infinity; s.forEach((k, i) => (a = Math.max(a, h[i] - b * k))); return a; };
    let lo = -0.7, hi = 0.7;
    for (let it = 0; it < 60; it++) { const m = lo + (hi - lo) / 3, n = hi - (hi - lo) / 3; if (at(m) < at(n)) hi = n; else lo = m; }
    const b = (lo + hi) / 2, a = at(b);
    const contacts = s.filter((k, i) => a + b * k - h[i] < 0.0006);
    const out = { p: V(centre.x, a, centre.z), d: V(d.x, b, d.z).normalize(), contacts: contacts.length, steep: Math.abs(b) > 0.69 };
    const flat = Math.hypot(out.d.x, out.d.z);
    if (!dry) for (const k of samples(L)) put(rods, out.p.clone().addScaledVector(out.d, k / flat), {});
    return out;
  }
  /** a falling strand rolls into the nearest hollow: tries places up to `reach` metres to each side of `centre` and lays it in the lowest */
  function settle(centre, dir, L, reach = 0.008, step = 0.0012) {
    const side = V(-dir.z, 0, dir.x).normalize(); let best = null;
    for (let k = -Math.round(reach / step); k <= Math.round(reach / step); k++) {
      const c = centre.clone().addScaledVector(side, k * step), r = rest(c, dir, L, true), cost = r.p.y + 0.08 * Math.abs(k * step);
      if (!best || cost < best.cost) best = { cost, c };
    }
    return rest(best.c, dir, L);
  }
  const lift = (centre, dir, L) => samples(L).reduce((m, k) => { const q = centre.clone().addScaledVector(dir, k), h = floorAt(q.x, q.z, q.y + 0.012, false); return Math.max(m, h - q.y); }, 0);
  function depth(centre, dir, L) {
    let m = 0;
    for (const k of samples(L)) { const p = centre.clone().addScaledVector(dir, k); let best = null, bd = (R + 0.003) ** 2;
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const q of surf.get(key(p.x + i * cell, p.z + j * cell)) || []) { const x = p.distanceToSquared(q.p); if (x < bd) { bd = x; best = q; } }
      if (best) { const d = Math.sqrt(bd), inside = p.clone().sub(best.p).dot(best.n) < -0.5 * d, x = inside ? R + d : R - d;
        if (x > m && (!inside || d < 0.002)) { m = x; lastAt = `${best.tag} normal.y ${best.n.y.toFixed(2)} from ${(d * 1000).toFixed(1)}mm ${inside ? "inside" : "outside"}`; } } }
    return m;
  }
  return { addMesh, rest, settle, lift, depth, depthAt: () => lastAt };
}

/** one strand k frames after it starts to go. First it slides along the sleeve (gathering speed), then it tips off and drops
 *  to its resting place: forward early, down late, as a falling thing does.
 *  o: { from: centre inside the sleeve, axis: the sleeve's axis out of the mouth, slide: metres of sliding, slideFrames, fallFrames, to: { p, d } } */
export function slideAndFall(k, o) {
  const { from, axis, slide, slideFrames, fallFrames, to } = o;
  if (k <= 0) return { p: from.clone(), d: axis.clone(), phase: 0 };
  if (k <= slideFrames) return { p: from.clone().addScaledVector(axis, slide * (k / slideFrames) ** 2), d: axis.clone(), phase: 1 };
  const t = cl((k - slideFrames) / fallFrames), out = from.clone().addScaledVector(axis, slide);
  const fwd = 1 - (1 - t) * (1 - t), down = t * t, turn = t * t * (3 - 2 * t);
  const d = to.d.dot(axis) < 0 ? to.d.clone().negate() : to.d;
  return { p: V(out.x + (to.p.x - out.x) * fwd, out.y + (to.p.y - out.y) * down, out.z + (to.p.z - out.z) * fwd), d: axis.clone().lerp(d, turn).normalize(), phase: t >= 1 ? 3 : 2 };
}
