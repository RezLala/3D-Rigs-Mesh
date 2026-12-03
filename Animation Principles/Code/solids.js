// Distances to simple solids, shared by the moves and the pages: point -> metres (below 0 inside).
import * as THREE from "three";
export const sdBox = (p, c, w, h, d) => { const x = Math.abs(p.x - c.x) - w / 2, y = Math.abs(p.y - c.y) - h / 2, z = Math.abs(p.z - c.z) - d / 2; return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0); };
/** a round bar from a to b, radius r */
export const sdRod = (p, a, b, r) => { const ab = b.clone().sub(a), t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq())); return p.distanceTo(a.clone().addScaledVector(ab, t)) - r; };
/** a ring of radius R and tube radius t, centred at c, its axis the unit vector n */
export const sdRing = (p, c, n, R, t) => { const q = p.clone().sub(c), h = q.dot(n), flat = q.addScaledVector(n, -h).length() - R; return Math.hypot(flat, h) - t; };
