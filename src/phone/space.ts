// Optional space background for the 3D stage: a starfield in three shells (slow parallax when you
// orbit the phone) and a few comets drifting across on long, slow passes. Nothing else.
// Turned off, none of this is in the scene.

import * as THREE from "three";

export type Space = {
  group: THREE.Group;
  /** t and dt in seconds */
  update: (t: number, dt: number) => void;
  dispose: () => void;
};

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const noRay = <T extends THREE.Object3D>(o: T) => { o.raycast = () => {}; return o; };

function onSphere(r: number): [number, number, number] {
  const u = rand(-1, 1), a = rand(0, Math.PI * 2), s = Math.sqrt(1 - u * u);
  return [r * s * Math.cos(a), r * u, r * s * Math.sin(a)];
}

/** Soft round dot used for stars, comet heads and tails. */
function dotTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,.85)");
  gr.addColorStop(0.6, "rgba(255,255,255,.18)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

const TINTS = [[1, 1, 1], [0.81, 0.88, 1], [0.66, 0.77, 1], [1, 0.91, 0.77], [0.75, 0.95, 0.92]];
const COMET_TINTS = [[0.84, 0.93, 1], [0.85, 1, 0.92], [1, 0.92, 0.8]];

/** @param still true when the viewer prefers reduced motion: same sky, nothing moves */
export function createSpace(still: boolean): Space {
  const root = new THREE.Group(); root.name = "space";
  const dot = dotTexture();

  /* ---- stars: shells at different distances; band = squeeze toward one great circle ---- */
  function starLayer(count: number, rMin: number, rMax: number, size: number, opacity: number, band = 0) {
    const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const p = onSphere(rand(rMin, rMax));
      if (band) p[1] *= Math.pow(Math.random(), band) * 0.35;
      pos.set(p, i * 3);
      const t = TINTS[Math.floor(Math.random() * TINTS.length)], b = Math.pow(Math.random(), 1.5) * 0.65 + 0.35;
      col.set([t[0] * b, t[1] * b, t[2] * b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size, map: dot, vertexColors: true, transparent: true, opacity, depthWrite: false,
      sizeAttenuation: false, blending: THREE.AdditiveBlending, toneMapped: false,
    });
    return noRay(new THREE.Points(geo, mat));
  }
  const sky = new THREE.Group();
  const far = starLayer(2200, 900, 1500, 2.6, 1);
  const near = starLayer(360, 450, 750, 4, 1);
  const bandStars = starLayer(1500, 1000, 1500, 2, 0.8, 1.6);
  bandStars.rotation.set(0.9, 0, 0.5);
  sky.add(far, near, bandStars); root.add(sky);

  /* ---- comets: each crosses on a slow straight pass, tail trailing; a new pass starts when one leaves ---- */
  const X = new THREE.Vector3(1, 0, 0);
  const HALF = 300; // half-length of a pass, in scene units (1 = 10 mm; the phone is about 16 tall)
  const comets = COMET_TINTS.map((tint, k) => {
    const group = new THREE.Group();
    const head = noRay(new THREE.Sprite(new THREE.SpriteMaterial({
      map: dot, color: new THREE.Color(tint[0], tint[1], tint[2]), transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false,
    })));
    head.scale.setScalar(rand(5, 7));
    const N = 70, TL = rand(55, 85), tp = new Float32Array(N * 3), tc = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const f = i / N, spread = 0.3 + f * 4;
      tp.set([-f * TL + rand(-0.4, 0.4), rand(-spread, spread) * 0.5, rand(-spread, spread) * 0.5], i * 3);
      const b = Math.pow(1 - f, 2.2) * 0.85;
      tc.set([tint[0] * b, tint[1] * b, tint[2] * b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(tp, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(tc, 3));
    const tail = noRay(new THREE.Points(geo, new THREE.PointsMaterial({
      size: 3.5, map: dot, vertexColors: true, transparent: true, depthWrite: false,
      sizeAttenuation: false, blending: THREE.AdditiveBlending, toneMapped: false,
    })));
    group.add(head, tail); root.add(group);
    return { k, group, head, tail, dir: new THREE.Vector3(), off: new THREE.Vector3(), s: 0, speed: rand(3.5, 6) };
  });
  type Comet = (typeof comets)[number];

  // First passes: heads start inside the default front view (also on a narrow phone screen),
  // well behind the phone, so the comets are visible at load and drift out over about a minute.
  const FIRST: [number[], number[]][] = [
    [[1, -0.25, 0.05], [-40, 60, -440]],
    [[-1, 0.15, -0.05], [45, -50, -500]],
    [[0.35, -0.94, 0], [10, 95, -560]],
  ];
  function place(c: Comet) {
    c.group.position.copy(c.off).addScaledVector(c.dir, c.s);
    const edge = Math.max(0, Math.min(1, (HALF - Math.abs(c.s)) / 60)); // fade in and out at the ends
    (c.head.material as THREE.SpriteMaterial).opacity = edge;
    (c.tail.material as THREE.PointsMaterial).opacity = edge;
  }
  function newPass(c: Comet, first: boolean) {
    if (first) {
      const [d, o] = FIRST[c.k];
      c.dir.set(d[0], d[1], d[2]).normalize(); c.off.set(o[0], o[1], o[2]); c.s = 0;
    } else {
      c.dir.set(...onSphere(1));
      // closest approach stays far out, so a comet is always background
      c.off.set(...onSphere(1)); c.off.addScaledVector(c.dir, -c.off.dot(c.dir)).normalize().multiplyScalar(rand(400, 560));
      c.s = -HALF;
    }
    c.group.quaternion.setFromUnitVectors(X, c.dir); // the tail lies along local -x
    place(c);
  }
  comets.forEach((c) => newPass(c, true));

  return {
    group: root,
    update(t, dt) {
      if (still) return;
      sky.rotation.y += dt * 0.0035; sky.rotation.x = Math.sin(t * 0.01) * 0.04;
      (near.material as THREE.PointsMaterial).opacity = 0.8 + Math.sin(t * 0.7) * 0.15;
      comets.forEach((c) => { c.s += dt * c.speed; if (c.s > HALF) newPass(c, false); else place(c); });
    },
    dispose() {
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!(o as THREE.Sprite).isSprite) m.geometry?.dispose(); // sprites share three's built-in quad
        const mat = m.material; if (mat) (Array.isArray(mat) ? mat : [mat]).forEach((x) => x.dispose());
      });
      dot.dispose();
    },
  };
}
