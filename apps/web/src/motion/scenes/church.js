/* global performance, requestAnimationFrame, cancelAnimationFrame */
// Écran de chargement repris du prototype (fjkm-antanetibe/src/scenes/loader.js) : seule la palette change.
import * as THREE from "three";
import { C } from "./palette.js";
import { std, makeRenderer, applyEnvironment, easeOutCubic, easeOutBack, disposeScene, edges } from "./common.js";

// Animation de chargement : une église se construit pièce par pièce pendant qu'on prépare la page du sampana.
// Séquence (0 → 1) : dalle, murs, charpente, toit, tilikambo, cloche, croix.
const seg = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));

export async function create(canvas, host) {
  const renderer = makeRenderer(canvas, { shadows: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  applyEnvironment(scene, renderer, 0.25);
  scene.add(new THREE.HemisphereLight(C.background, C.stone, 0.6));
  const sun = new THREE.DirectionalLight(C.background, 1.25);
  sun.position.set(-5, 8, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 24 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const stone = std(C.stone, 0.95);
  const bg = std(C.background, 0.95);
  const brand = std(C.brand, 0.75);
  const accent = std(C.accent, 0.55);
  const ink = std(C.ink, 0.7);
  const bellMat = std(C.brand, 0.32, 0.75, { flatShading: false });

  const world = new THREE.Group();
  scene.add(world);

  const ground = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 0.12, 64), bg);
  ground.position.y = -0.06;
  ground.receiveShadow = true;
  world.add(ground);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.02, 6, 96), brand);
  ring.rotation.x = Math.PI / 2;
  world.add(ring);

  // dimensions (1 unité ≈ 6 m)
  const L = 3.4, W = 1.7, H = 1.1, RH = 0.65, FRONT = -2.0;

  const slab = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), brand);
  slab.receiveShadow = slab.castShadow = true;
  world.add(slab);

  const nave = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), stone);
  nave.castShadow = nave.receiveShadow = true;
  edges(nave, C.brand, 0.7);
  world.add(nave);

  const rs = new THREE.Shape([new THREE.Vector2(-0.55, 0), new THREE.Vector2(0.55, 0), new THREE.Vector2(0, 1)]);
  const roofGeo = new THREE.ExtrudeGeometry(rs, { depth: 1, bevelEnabled: false });
  roofGeo.translate(0, 0, -0.5);
  const roof = new THREE.Mesh(roofGeo, accent);
  roof.rotation.y = Math.PI / 2;
  roof.castShadow = roof.receiveShadow = true;
  world.add(roof);

  const tower = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1, 0.85), brand);
  tower.castShadow = tower.receiveShadow = true;
  world.add(tower);
  const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(0.74, 0.65, 4), accent);
  towerRoof.rotation.y = Math.PI / 4;
  towerRoof.castShadow = true;
  world.add(towerRoof);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), bellMat);
  world.add(bell);
  const cross = new THREE.Group();
  const cv = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.06), ink);
  const ch = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.06), ink);
  ch.position.y = 0.1;
  cross.add(cv, ch);
  world.add(cross);

  // fenêtres en arche, une à une
  const arch = new THREE.Shape();
  arch.moveTo(-0.5, 0);
  arch.lineTo(0.5, 0);
  arch.lineTo(0.5, 0.65);
  arch.absarc(0, 0.65, 0.5, 0, Math.PI, false);
  arch.lineTo(-0.5, 0);
  const archGeo = new THREE.ShapeGeometry(arch, 10);
  const wins = [];
  for (let i = 0; i < 6; i++)
    for (const side of [1, -1]) {
      const w = new THREE.Mesh(archGeo, ink);
      w.rotation.y = side === 1 ? 0 : Math.PI;
      w.position.set(FRONT + 0.85 + i * 0.46, 0.22, (W / 2 + 0.006) * side);
      w.scale.set(0.15, 0, 1);
      world.add(w);
      wins.push(w);
    }

  // gabarit de chantier en pointillés, il s'efface quand l'église est finie
  const unit = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
  const frame = new THREE.LineSegments(
    unit,
    new THREE.LineDashedMaterial({ color: C.accent, dashSize: 0.12, gapSize: 0.09, transparent: true, opacity: 0.8, depthWrite: false })
  );
  frame.computeLineDistances();
  frame.scale.set(L + 0.06, H + RH + 0.06, W + 0.06);
  frame.position.set(FRONT + L / 2, (H + RH) / 2, 0);
  world.add(frame);

  const set = (m, sx, sy, sz) => m.scale.set(Math.max(0.0001, sx), Math.max(0.0001, sy), Math.max(0.0001, sz));

  function build(p, t) {
    const s = easeOutCubic(seg(p, 0, 0.14));
    set(slab, (L + 0.3) * s, 0.08, (W + 0.3) * s);
    slab.position.set(FRONT + L / 2, 0.04, 0);

    const w = easeOutCubic(seg(p, 0.12, 0.5));
    set(nave, L, H * w, W);
    nave.position.set(FRONT + L / 2, (H * w) / 2 + 0.08, 0);
    nave.position.y = (H * w) / 2;

    const r = easeOutBack(seg(p, 0.46, 0.7));
    set(roof, W * 1.08 * Math.max(r, 0.0001), RH * r, L * 1.02);
    roof.position.set(FRONT + L / 2, H, 0);

    const tw = easeOutCubic(seg(p, 0.58, 0.82));
    const th = 2.8 * tw;
    const tv = tw > 0.01 ? 1 : 0.0001;
    set(tower, tv, th, tv);
    tower.position.set(FRONT - 0.1, th / 2, 0);

    const tr = easeOutBack(seg(p, 0.8, 0.92));
    towerRoof.scale.setScalar(Math.max(0.0001, tr));
    towerRoof.position.set(FRONT - 0.1, 2.8 + 0.32 * tr, 0);
    const bl = easeOutBack(seg(p, 0.84, 0.95));
    bell.scale.setScalar(Math.max(0.0001, bl));
    bell.position.set(FRONT - 0.1, 2.35, 0.44);
    const cr = easeOutBack(seg(p, 0.92, 1));
    cross.scale.setScalar(Math.max(0.0001, cr));
    cross.position.set(FRONT - 0.1, 2.8 + 0.65 + 0.2 * cr, 0);

    wins.forEach((win, i) => {
      const k = easeOutBack(seg(p, 0.4 + (i >> 1) * 0.015, 0.52 + (i >> 1) * 0.015));
      win.scale.set(0.15 * k, (0.5 / 1.15) * Math.max(0.0001, k), 1);
    });

    frame.material.opacity = 0.8 * (1 - easeOutCubic(seg(p, 0.86, 1)));
    // légère impulsion quand la cloche apparaît
    world.position.y = Math.sin(seg(p, 0.9, 1) * Math.PI) * 0.03;

    const ang = -0.78 + p * 0.55 + Math.sin(t * 0.4) * 0.02;
    const d = Math.max(11, 7.2 / Math.max(0.5, camera.aspect));
    camera.position.set(Math.sin(ang) * d, d * 0.36, Math.cos(ang) * d);
    camera.lookAt(0.2, 1.1, 0);
  }

  function layout() {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  let raf = 0;
  const api = {
    resize: layout,
    draw(p) {
      build(p, performance.now() / 1000);
      renderer.render(scene, camera);
    },
    // joue la construction pendant `duration` secondes ; onProgress reçoit 0..1
    play(duration, onProgress) {
      layout();
      return new Promise((resolve) => {
        const t0 = performance.now();
        const frame = (now) => {
          const p = Math.min(1, (now - t0) / 1000 / duration);
          api.draw(p);
          onProgress?.(p);
          if (p < 1) raf = requestAnimationFrame(frame);
          else resolve();
        };
        raf = requestAnimationFrame(frame);
      });
    },
    dispose() {
      cancelAnimationFrame(raf);
      disposeScene(scene, renderer);
    },
  };
  build(0, 0);
  return api;
}
