// Optional space background for the 3D stage: a starfield in three shells (slow parallax when you
// orbit the phone) and a few comets drifting slowly across the view. Nothing else.
// Turned off, none of this is in the scene.

import * as THREE from "three";

export type Space = {
  group: THREE.Group;
  /** t and dt in seconds; cam is the stage camera, used to aim comet passes into view */
  update: (t: number, dt: number, cam: THREE.PerspectiveCamera) => void;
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
  const comets = COMET_TINTS.map((tint) => {
    const group = new THREE.Group(); group.visible = false;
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
    return { group, head, tail, tailLen: TL, dir: new THREE.Vector3(), off: new THREE.Vector3(), s: 0, half: 1, wait: 0, speed: rand(3.5, 6) };
  });
  type Comet = (typeof comets)[number];

  function place(c: Comet) {
    c.group.position.copy(c.off).addScaledVector(c.dir, c.s);
    const edge = Math.max(0, Math.min(1, (c.half - Math.abs(c.s)) / 60)); // fade in and out at the ends
    (c.head.material as THREE.SpriteMaterial).opacity = edge;
    (c.tail.material as THREE.PointsMaterial).opacity = edge;
  }

  // Every pass is aimed through what the camera sees right now, far behind the phone, so comets
  // stay visible on a narrow phone screen and after the viewer has orbited the model.
  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  function aim(c: Comet, cam: THREE.PerspectiveCamera, first: boolean) {
    cam.getWorldDirection(fwd);
    right.crossVectors(fwd, cam.up).normalize(); up.crossVectors(right, fwd).normalize();
    const depth = rand(420, 560);
    const halfH = depth * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), halfW = halfH * cam.aspect;
    c.off.copy(cam.position).addScaledVector(fwd, depth)
      .addScaledVector(right, rand(-0.35, 0.35) * halfW).addScaledVector(up, rand(-0.6, 0.6) * halfH);
    const a = rand(-0.6, 0.6) + (Math.random() < 0.5 ? 0 : Math.PI); // mostly sideways, either way
    c.dir.copy(right).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)).addScaledVector(fwd, rand(-0.1, 0.1)).normalize();
    // long enough to enter, cross and leave the frame, tail included
    c.half = (Math.abs(Math.cos(a)) * halfW + Math.abs(Math.sin(a)) * halfH) * 1.15 + c.tailLen + 20;
    c.s = first ? rand(-0.5, 0.15) * c.half : -c.half; // first passes start already in view
    c.group.quaternion.setFromUnitVectors(X, c.dir); // the tail lies along local -x
    c.group.visible = true;
    place(c);
  }
  let started = false;

  return {
    group: root,
    update(t, dt, cam) {
      if (!started) { comets.forEach((c) => aim(c, cam, true)); started = true; }
      if (still) return;
      sky.rotation.y += dt * 0.0035; sky.rotation.x = Math.sin(t * 0.01) * 0.04;
      (near.material as THREE.PointsMaterial).opacity = 0.8 + Math.sin(t * 0.7) * 0.15;
      comets.forEach((c) => {
        if (c.wait > 0) { c.wait -= dt; if (c.wait <= 0) aim(c, cam, false); return; }
        c.s += dt * c.speed;
        if (c.s > c.half) { c.group.visible = false; c.wait = rand(2, 10); } // a short gap before the next pass
        else place(c);
      });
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
