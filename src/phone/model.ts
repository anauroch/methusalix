// three.js model of the concept phone: about 157 × 73 × 9.6 mm, 6.3" display,
// two-part screwed back cover, modular internals. Units: 1 = 10 mm.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createSpace, type Space } from "./space";
import { CH, CW, type PhoneUI } from "./ui";

export type Colourway = "blue" | "green" | "graphite";
export type View = "front" | "back" | "side" | "exploded";
export type PhoneModel = {
  colour: (k: Colourway) => void;
  go: (v: View) => void;
  spin: (on: boolean) => void;
  /** Space background: starfield and comets. */
  fx: (on: boolean) => void;
  press: () => void;
  /** Call after ui.frame() returned true. */
  screenChanged: () => void;
  frame: (dt: number) => void;
  destroy: () => void;
};

const COL: Record<Colourway, [number, number, number]> = {
  blue: [0x2b4fa0, 0x22407f, 0x1d3770],
  green: [0x2f4a3b, 0x263d31, 0x223529],
  graphite: [0x1c1d20, 0x17181a, 0x111214],
};
const VIEWS: Record<View, [number, number, number]> = { front: [9, 4, 37], back: [-12, 5, -36], side: [37, 6, 5], exploded: [-33, 10, -19] };

export function createPhoneModel(stage: HTMLElement, glc: HTMLCanvasElement, labelsEl: HTMLElement, ui: PhoneUI): PhoneModel {
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ac = new AbortController();
  const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(28, 1, 0.5, 3000);
  cam.position.fromArray(VIEWS.front);
  const ctr = new OrbitControls(cam, glc);
  ctr.enableDamping = true; ctr.enablePan = false; ctr.minDistance = 16; ctr.maxDistance = 80; ctr.autoRotateSpeed = 1.4;

  const pm = new THREE.PMREMGenerator(renderer);
  const envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  // Physical light units (three r155+): intensities are π × the legacy values.
  scene.add(new THREE.HemisphereLight(0xffffff, 0x30343a, 0.55 * Math.PI));
  const key = new THREE.DirectionalLight(0xffffff, 1.1 * Math.PI); key.position.set(6, 12, 14); scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfd0ff, 0.7 * Math.PI); rim.position.set(-10, 4, -12); scene.add(rim);

  const W = 7.328, H = 15.657, D = 0.82, R0 = 0.95, BV = 0.14;
  function rshape(w: number, h: number, tl: number, tr: number, br: number, bl: number) {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + bl, y); s.lineTo(x + w - br, y); if (br) s.quadraticCurveTo(x + w, y, x + w, y + br);
    s.lineTo(x + w, y + h - tr); if (tr) s.quadraticCurveTo(x + w, y + h, x + w - tr, y + h);
    s.lineTo(x + tl, y + h); if (tl) s.quadraticCurveTo(x, y + h, x, y + h - tl);
    s.lineTo(x, y + bl); if (bl) s.quadraticCurveTo(x, y, x + bl, y);
    return s;
  }
  const r4 = (w: number, h: number, r: number) => rshape(w, h, r, r, r, r);
  function ext(shape: THREE.Shape, depth: number, bv: number, seg = 3) {
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bv > 0, bevelThickness: bv, bevelSize: bv, bevelSegments: seg, curveSegments: 28 });
    geo.translate(0, 0, -depth / 2);
    return geo;
  }
  function cTex(w: number, h: number, fn: (x: CanvasRenderingContext2D, w: number, h: number) => void) {
    const c = document.createElement("canvas"); c.width = w; c.height = h; fn(c.getContext("2d")!, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  const std = (color: number, roughness: number, metalness: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: 0.7, ...extra });

  const mCover = std(0, 0.5, 0.05), mFrame = std(0, 0.38, 0.35), mIsland = std(0, 0.32, 0.1);
  const mInner = std(0x141517, 0.8, 0), mMetal = std(0x9aa0a8, 0.3, 0.95), mDark = std(0x08090a, 0.5, 0), mFp = std(0x2a2c30, 0.22, 0.6);
  const mGlass = new THREE.MeshPhysicalMaterial({ color: 0x050607, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05 });
  const mLens = new THREE.MeshPhysicalMaterial({ color: 0x0a1020, roughness: 0.05, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02 });
  function colour(k: Colourway) { const c = COL[k]; mCover.color.setHex(c[0]); mFrame.color.setHex(c[1]); mIsland.color.setHex(c[2]); }
  colour("blue");

  const phone = new THREE.Group(); scene.add(phone);
  phone.add(new THREE.Mesh(ext(r4(W - 2 * BV, H - 2 * BV, R0 - BV), D - 2 * BV, BV, 4), [mInner, mFrame]));
  const glass = new THREE.Mesh(ext(r4(W - 0.12, H - 0.12, R0 - 0.06), 0.03, 0.012, 2), mGlass); glass.position.z = D / 2 + 0.03; phone.add(glass);

  // Display: the UI canvas as an emissive texture under a glossy surface.
  const tex = new THREE.CanvasTexture(ui.canvas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const sw = 6.72, sh = (sw * CH) / CW;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshPhysicalMaterial({
    color: 0x000000, emissive: 0xffffff, emissiveMap: tex, roughness: 0.3, metalness: 0, specularIntensity: 0.35, envMapIntensity: 0.2, toneMapped: false,
  }));
  screen.position.z = D / 2 + 0.062; phone.add(screen);

  // Two-part back cover with camera island and T5 screws.
  const ins = 0.16, gap = 0.05, topH = 4.35, cw = W - 2 * ins, botH = H - 2 * ins - topH - gap, rc = R0 - ins;
  const coverT = new THREE.Group(), coverB = new THREE.Group(); phone.add(coverT, coverB);
  coverT.position.set(0, H / 2 - ins - topH / 2, -D / 2 - 0.075);
  coverT.add(new THREE.Mesh(ext(rshape(cw, topH, rc, rc, 0.05, 0.05), 0.08, 0.035), mCover));
  coverB.position.set(0, -H / 2 + ins + botH / 2, -D / 2 - 0.075);
  coverB.add(new THREE.Mesh(ext(rshape(cw, botH, 0.05, 0.05, rc, rc), 0.08, 0.035), mCover));
  const isl = new THREE.Group(); isl.position.set(-cw / 2 + 1.225, topH / 2 - 2.125, -0.165); coverT.add(isl);
  isl.add(new THREE.Mesh(ext(r4(1.95, 3.75, 0.75), 0.1, 0.04), mIsland));
  const cyl = (r: number, h: number, m: THREE.Material, seg = 48) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m); o.rotation.x = Math.PI / 2; return o; };
  const mCore = std(0x1b2a4a, 0.1, 0.4);
  ([[0.95, 0.66], [-0.6, 0.58]] as const).forEach(([y, r]) => {
    const a = cyl(r, 0.1, mMetal); a.position.set(0, y, -0.12);
    const b = cyl(r * 0.78, 0.11, mLens); b.position.set(0, y, -0.125);
    const c = cyl(r * 0.3, 0.112, mCore, 32); c.position.set(0, y, -0.126);
    isl.add(a, b, c);
  });
  const fl = cyl(0.16, 0.1, std(0xfff3d6, 0.4, 0, { emissive: 0xfff3d6, emissiveIntensity: 0.25 }), 24); fl.position.set(0, -1.45, -0.12); isl.add(fl);
  const screw = (grp: THREE.Group, x: number, y: number) => {
    const s = cyl(0.085, 0.03, mMetal, 20); s.position.set(x, y, -0.087);
    const h = cyl(0.035, 0.032, mDark, 6); h.position.set(x, y, -0.088);
    grp.add(s, h);
  };
  const sx = cw / 2 - 0.35;
  [[sx, botH / 2 - 0.32], [-sx, botH / 2 - 0.32], [sx, 0], [-sx, 0], [sx, -botH / 2 + 0.35], [-sx, -botH / 2 + 0.35]].forEach(([x, y]) => screw(coverB, x, y));
  [[sx, topH / 2 - 0.35], [sx, -topH / 2 + 0.32]].forEach(([x, y]) => screw(coverT, x, y));
  const decal = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.95), new THREE.MeshBasicMaterial({
    transparent: true,
    map: cTex(1024, 256, (x, w) => {
      x.fillStyle = "rgba(255,255,255,.42)"; x.textAlign = "center";
      x.font = "500 46px Geist,system-ui,sans-serif"; x.fillText("Open hardware · 12 user-replaceable parts", w / 2, 110);
      x.font = "400 38px Geist,system-ui,sans-serif"; x.fillText("Opens with a T5 star driver", w / 2, 180);
    }),
  }));
  decal.rotation.y = Math.PI; decal.position.set(0, -botH / 2 + 1.3, -0.077); coverB.add(decal);

  // Side keys, USB-C, speaker and mic holes.
  const power = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.25, 0.36), mFp); power.position.set(W / 2 + 0.03, 1.4, 0); phone.add(power);
  const vol = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.1, 0.32), mFrame); vol.position.set(W / 2 + 0.025, 3.8, 0); phone.add(vol);
  const usb = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.3), mDark); usb.position.set(0, -H / 2 + 0.03, 0); phone.add(usb);
  const holeGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.06, 12);
  for (let i = 0; i < 6; i++) { const h = new THREE.Mesh(holeGeo, mDark); h.position.set(1.3 + i * 0.22, -H / 2 + 0.01, 0); phone.add(h); }
  for (let i = 0; i < 2; i++) { const h = new THREE.Mesh(holeGeo, mDark); h.position.set(-1.6 - i * 0.22, -H / 2 + 0.01, 0); phone.add(h); }

  // Internals revealed by the exploded view.
  const bLab = cTex(512, 672, (x, w, h) => {
    x.fillStyle = "#2a2d33"; x.fillRect(0, 0, w, h); x.fillStyle = "#d9dce1"; x.textAlign = "center";
    x.font = "600 46px Geist,system-ui,sans-serif"; x.fillText("Battery module", w / 2, 300);
    x.font = "400 32px Geist,system-ui,sans-serif"; x.fillStyle = "#9aa0a8";
    x.fillText("Swap in under five minutes", w / 2, 356); x.fillText("No glue, no heat gun", w / 2, 400);
  });
  const mBs = std(0x2a2d33, 0.6, 0.2);
  const batt = new THREE.Mesh(new THREE.BoxGeometry(5.7, 7.4, 0.36), [mBs, mBs, mBs, mBs, mBs, std(0xffffff, 0.6, 0.1, { map: bLab })]);
  batt.position.set(0, -2.7, -0.05); phone.add(batt);
  const board = new THREE.Mesh(new THREE.BoxGeometry(6.4, 4.6, 0.1), std(0x17352c, 0.5, 0.2)); board.position.set(0, 4.7, -0.1); phone.add(board);
  [[1.2, 0.6, 1.4, 1.1], [-0.4, -1.2, 1.6, 0.9], [2.2, -1.2, 0.8, 0.8]].forEach(([x, y, w, h]) => {
    const ch = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), std(0x1a1b1e, 0.35, 0.5)); ch.position.set(x, y, -0.08); board.add(ch);
  });

  const EX = ([[coverT, -4.2], [coverB, -3.6], [batt, -2.2], [board, -1.1]] as [THREE.Object3D, number][]).map(([o, dz]) => ({ o, dz, z0: o.position.z }));
  const LB = ([
    [coverT, "Back cover, top · 2 × T5", [W / 2 - 0.7, 1, -0.3]],
    [coverB, "Back cover, bottom · 6 × T5", [W / 2 - 0.7, 1.6, -0.3]],
    [batt, "Battery module", [-W / 2 + 1.2, -2.8, -0.2]],
    [board, "Mainboard", [-W / 2 + 1.2, 1.2, -0.1]],
  ] as [THREE.Object3D, string, number[]][]).map(([o, t, p]) => {
    const el = document.createElement("div"); el.className = "lbl"; el.textContent = t; labelsEl.appendChild(el);
    const a = new THREE.Object3D(); a.position.fromArray(p); o.add(a);
    return { el, a };
  });

  // Camera moves between named views along a sphere, never through the phone.
  let ex = 0, exT = 0, tw: number | null = null;
  const sA = new THREE.Spherical(), sB = new THREE.Spherical(), sp = new THREE.Spherical(), v3 = new THREE.Vector3();
  function go(v: View) {
    sA.setFromVector3(cam.position); sB.setFromVector3(v3.fromArray(VIEWS[v]));
    const d = sB.theta - sA.theta; if (d > Math.PI) sB.theta -= 2 * Math.PI; if (d < -Math.PI) sB.theta += 2 * Math.PI;
    tw = 0; exT = v === "exploded" ? 1 : 0;
  }
  ctr.addEventListener("start", () => { tw = null; });

  // Optional space background, created on first use.
  let space: Space | null = null, spaceOn = false, clock = 0;
  function fx(on: boolean) {
    spaceOn = on;
    if (on) { if (!space) space = createSpace(RM); scene.add(space.group); }
    else if (space) scene.remove(space.group);
  }

  // Taps on the 3D screen are mapped to UI coordinates; the side key is the power key.
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let down: [number, number] | null = null;
  function pick(e: PointerEvent) {
    const r = glc.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    return ray.intersectObjects([screen, power], false)[0];
  }
  glc.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; }, { signal: ac.signal });
  glc.addEventListener("pointerup", (e) => {
    if (!down) return;
    const m = Math.hypot(e.clientX - down[0], e.clientY - down[1]); down = null;
    if (m > 6) return;
    const h = pick(e); if (!h) return;
    if (h.object === power) ui.powerKey(); else if (h.uv) ui.tap(h.uv.x * CW, (1 - h.uv.y) * CH);
  }, { signal: ac.signal });
  glc.addEventListener("pointermove", (e) => { if (e.buttons) return; glc.style.cursor = pick(e) ? "pointer" : "grab"; }, { signal: ac.signal });

  const ro = new ResizeObserver(() => {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h < 0.75 ? 36 : 28; cam.updateProjectionMatrix();
  });
  ro.observe(stage);

  return {
    colour, go, fx,
    spin: (on) => { ctr.autoRotate = on; },
    press() { power.position.x = W / 2 + 0.005; setTimeout(() => { power.position.x = W / 2 + 0.03; }, 140); },
    screenChanged() { tex.needsUpdate = true; },
    frame(dt) {
      if (tw !== null) {
        tw = Math.min(1, tw + dt / (RM ? 0.01 : 0.9));
        const e = 1 - Math.pow(1 - tw, 3);
        sp.set(sA.radius + (sB.radius - sA.radius) * e, sA.phi + (sB.phi - sA.phi) * e, sA.theta + (sB.theta - sA.theta) * e);
        cam.position.setFromSpherical(sp);
        if (tw >= 1) tw = null;
      }
      clock += dt;
      if (spaceOn && space) space.update(clock, dt, cam);
      ex += (exT - ex) * Math.min(1, dt * (RM ? 60 : 4.5));
      EX.forEach((q) => { q.o.position.z = q.z0 + q.dz * ex; });
      ctr.update();
      renderer.render(scene, cam);
      const w = stage.clientWidth, h = stage.clientHeight;
      LB.forEach(({ el, a }) => {
        a.getWorldPosition(v3).project(cam);
        el.style.opacity = ex > 0.6 && v3.z < 1 ? String((ex - 0.6) / 0.4) : "0";
        el.style.transform = `translate(${(v3.x * 0.5 + 0.5) * w}px,${(-v3.y * 0.5 + 0.5) * h - 12}px)`;
      });
    },
    destroy() {
      ac.abort(); ro.disconnect(); ctr.dispose();
      if (space) { scene.remove(space.group); space.dispose(); space = null; }
      LB.forEach(({ el }) => el.remove());
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) { m.geometry.dispose(); (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose()); }
      });
      tex.dispose(); envTex.dispose(); pm.dispose(); renderer.dispose();
    },
  };
}
