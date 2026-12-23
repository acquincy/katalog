import { Box3, type BufferGeometry, Mesh, type Object3D, Ray, Triangle, Vector3 } from "three";

/*
 * For the tests of the 3D scenes: whether two pieces cut into each other.
 */

export type Solid = { name: string; box: Box3; faces: { t: Triangle; box: Box3 }[] };

/** Every visible surface of a piece, where it stands right now. */
export function solid(name: string, piece: Object3D): Solid | null {
  const faces: Solid["faces"] = [];
  const box = new Box3();
  if (!piece.visible) return null;
  piece.traverseVisible((o) => {
    if (!(o instanceof Mesh)) return;
    const g = o.geometry as BufferGeometry;
    const at = g.getAttribute("position");
    const index = g.getIndex();
    const range = g.drawRange;
    const count = Math.min(index ? index.count : at.count, range.start + range.count);
    const corner = (i: number) => new Vector3().fromBufferAttribute(at, index ? index.getX(i) : i).applyMatrix4(o.matrixWorld);
    for (let i = range.start; i + 2 < count; i += 3) {
      const t = new Triangle(corner(i), corner(i + 1), corner(i + 2));
      const b = new Box3().setFromPoints([t.a, t.b, t.c]);
      faces.push({ t, box: b });
      box.union(b);
    }
  });
  return faces.length ? { name, box, faces } : null;
}

const ray = new Ray();
const hit = new Vector3();
function edgeCuts(from: Vector3, to: Vector3, face: Triangle): boolean {
  ray.origin.copy(from);
  ray.direction.subVectors(to, from);
  const long = ray.direction.length();
  if (long < 1e-6) return false;
  ray.direction.divideScalar(long);
  const at = ray.intersectTriangle(face.a, face.b, face.c, false, hit);
  return at !== null && at.distanceTo(from) < long - 1e-4 && at.distanceTo(from) > 1e-4;
}

/** True when any face of one goes through a face of the other. */
export function cuts(a: Solid, b: Solid): boolean {
  if (!a.box.intersectsBox(b.box)) return false;
  const near = b.faces.filter((f) => f.box.intersectsBox(a.box));
  for (const f of a.faces) {
    if (!f.box.intersectsBox(b.box)) continue;
    for (const g of near) {
      if (!f.box.intersectsBox(g.box)) continue;
      const [s, t] = [f.t, g.t];
      if (
        edgeCuts(s.a, s.b, t) || edgeCuts(s.b, s.c, t) || edgeCuts(s.c, s.a, t) ||
        edgeCuts(t.a, t.b, s) || edgeCuts(t.b, t.c, s) || edgeCuts(t.c, t.a, s)
      ) return true;
    }
  }
  return false;
}
