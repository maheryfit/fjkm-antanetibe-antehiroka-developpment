/* global AbortController, addEventListener, innerWidth, innerHeight, scrollY, window */
// Reprise du prototype (fjkm-antanetibe/src/scenes/hero.js). Seuls changements : palette lue dans les jetons, écouteurs
// retirés à la libération de la scène, et la page (taille, défilement, souris) passe par `env` pour que la scène puisse
// tourner aussi dans un Web Worker (hero.worker.js) sans changer ce qu'elle dessine.
import * as THREE from "three";
import { C } from "./palette.js";
import { std, makeRenderer, applyEnvironment, makeLoop, disposeScene, easeOutBack, easeOutCubic, softPointsMaterial } from "./common.js";

// Scène A : la tour se lève, la cloche sonne, la lumière dorée balaie la nef, la poussière monte.
export async function create(canvas, host, { reduced, env: given }) {
  const listeners = new AbortController();
  const env = given ?? domEnv(canvas, host, listeners.signal);
  const renderer = makeRenderer(canvas, { shadows: true, dpr: env.dpr() });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  applyEnvironment(scene, renderer, 0.3);

  scene.add(new THREE.HemisphereLight(C.background, C.stone, 0.55));
  const sun = new THREE.DirectionalLight(C.background, 1.25);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 5;
  scene.add(sun);

  const brand = std(C.brand, 0.78);
  const accent = std(C.accent, 0.6);
  const stone = std(C.stone, 0.95);
  const ink = std(C.ink, 0.7);
  const bellMat = std(C.brand, 0.32, 0.75, { side: THREE.DoubleSide, flatShading: false });

  const church = new THREE.Group();
  scene.add(church);

  const add = (geo, m, x, y, z) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    church.add(mesh);
    return mesh;
  };

  // sol
  const ground = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 0.14, 72), stone);
  ground.position.set(-1.6, -0.07, 0);
  ground.receiveShadow = true;
  church.add(ground);

  // nef
  add(new THREE.BoxGeometry(4.2, 1.9, 2.2), stone, -3.0, 0.95, 0);
  const roofShape = new THREE.Shape([new THREE.Vector2(-1.25, 0), new THREE.Vector2(1.25, 0), new THREE.Vector2(0, 1.0)]);
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 4.3, bevelEnabled: false });
  roofGeo.translate(0, 0, -2.15);
  const roof = add(roofGeo, accent, -3.0, 1.9, 0);
  roof.rotation.y = Math.PI / 2;

  const arch = new THREE.Shape();
  arch.moveTo(-0.17, 0);
  arch.lineTo(0.17, 0);
  arch.lineTo(0.17, 0.5);
  arch.absarc(0, 0.5, 0.17, 0, Math.PI, false);
  arch.lineTo(-0.17, 0);
  const archGeo = new THREE.ShapeGeometry(arch, 12);
  for (let i = 0; i < 4; i++) {
    const w = new THREE.Mesh(archGeo, ink);
    w.position.set(-4.5 + i * 0.95, 0.5, 1.105);
    church.add(w);
  }

  // tour
  const tower = new THREE.Group();
  church.add(tower);
  const tAdd = (geo, m, x, y, z) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    tower.add(mesh);
    return mesh;
  };
  tAdd(new THREE.BoxGeometry(1.7, 3.4, 1.7), brand, 0, 1.7, 0);
  for (const y of [1.0, 2.3]) {
    const d = new THREE.Mesh(archGeo, ink);
    d.position.set(0, y - 0.45, 0.855);
    d.scale.set(1.1, y === 1.0 ? 1.15 : 0.9, 1);
    tower.add(d);
  }
  tAdd(new THREE.BoxGeometry(2.0, 0.14, 2.0), stone, 0, 3.47, 0);
  for (const sx of [-0.78, 0.78])
    for (const sz of [-0.78, 0.78]) tAdd(new THREE.BoxGeometry(0.22, 1.5, 0.22), brand, sx, 4.29, sz);
  const arcGeo = new THREE.TorusGeometry(0.67, 0.06, 8, 32, Math.PI);
  for (const [ry, x, z] of [
    [0, 0, 0.78],
    [0, 0, -0.78],
    [Math.PI / 2, 0.78, 0],
    [Math.PI / 2, -0.78, 0],
  ]) {
    const a = tAdd(arcGeo, brand, x, 4.2, z);
    a.rotation.y = ry;
  }
  tAdd(new THREE.BoxGeometry(2.0, 0.18, 2.0), brand, 0, 5.13, 0);
  const cone = tAdd(new THREE.ConeGeometry(1.5, 1.5, 4), accent, 0, 5.97, 0);
  cone.rotation.y = Math.PI / 4;
  tAdd(new THREE.BoxGeometry(0.07, 0.55, 0.07), ink, 0, 6.97, 0);
  tAdd(new THREE.BoxGeometry(0.32, 0.07, 0.07), ink, 0, 6.85, 0);

  // cloche
  const pivot = new THREE.Group();
  pivot.position.set(0, 5.0, 0);
  tower.add(pivot);
  const profile = [
    [0.04, 0], [0.17, -0.06], [0.2, -0.32], [0.28, -0.58], [0.4, -0.82], [0.5, -0.92], [0.52, -0.99], [0.43, -0.99],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const bell = new THREE.Mesh(new THREE.LatheGeometry(profile, 28), bellMat);
  bell.position.y = -0.12;
  bell.castShadow = true;
  pivot.add(bell);
  const clapperPivot = new THREE.Group();
  clapperPivot.position.y = -0.2;
  pivot.add(clapperPivot);
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), ink);
  clapper.position.y = -0.82;
  clapperPivot.add(clapper);

  // poussière de lumière
  const N = 520;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const size = new Float32Array(N);
  const phase = new Float32Array(N);
  const spd = new Float32Array(N);
  const cBrand = new THREE.Color(C.brand);
  const cAccent = new THREE.Color(C.accent);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 20;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 11;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 9 - 1;
    spd[i] = 0.08 + Math.random() * 0.22;
    size[i] = 0.5 + Math.random() * 1.4;
    phase[i] = Math.random() * 6.28;
    const c = Math.random() > 0.55 ? cBrand : cAccent;
    col.set([c.r, c.g, c.b], i * 3);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  pg.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
  pg.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  pg.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
  const dustMat = softPointsMaterial(renderer, 0.55);
  const dust = new THREE.Points(pg, dustMat);
  scene.add(dust);

  // ondes sonores : anneaux qui partent de la cloche quand elle sonne
  const WAVES = 4;
  const waveGeo = new THREE.RingGeometry(0.965, 1, 96);
  const waves = [];
  for (let i = 0; i < WAVES; i++) {
    const m = new THREE.Mesh(
      waveGeo,
      new THREE.MeshBasicMaterial({ color: i % 2 ? C.accent : C.brand, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })
    );
    m.visible = false;
    m.userData.age = 99;
    scene.add(m);
    waves.push(m);
  }
  const wp = new THREE.Vector3();
  let waveNext = 0;
  const pulse = (strength = 1) => {
    if (reduced) return;
    for (let k = 0; k < 3; k++) {
      const w = waves[(waveNext++) % WAVES];
      w.userData.age = -k * 0.22; // trois ondes en cascade
      w.userData.str = strength;
    }
  };
  function updateWaves(dt) {
    pivot.getWorldPosition(wp);
    for (const w of waves) {
      w.userData.age += dt;
      const a = w.userData.age;
      if (a < 0 || a > 2.6) {
        w.visible = false;
        continue;
      }
      const u = a / 2.6;
      w.visible = true;
      w.position.copy(wp);
      w.position.y -= 0.5 * baseS;
      w.quaternion.copy(camera.quaternion);
      w.scale.setScalar((0.5 + easeOutCubic(u) * 6.5) * baseS);
      w.material.opacity = (1 - u) * (1 - u) * 0.42 * (w.userData.str || 1);
    }
  }

  // état animé
  let swing = 0, vel = 0, clap = 0, clapV = 0;
  let intro = reduced ? 1 : 0; // séquence d'ouverture unique
  let tStart = -1;
  let rang = reduced;
  const ray = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  const ring = (power) => {
    vel += power;
    pulse(Math.min(1, power / 3.4));
    if (reduced) renderOnce();
  };
  // Clic sur la cloche : coordonnées normalisées (-1 à 1) fournies par l'environnement.
  env.onPointerDown((nx, ny) => {
    mouse.set(nx, ny);
    ray.setFromCamera(mouse, camera);
    if (ray.intersectObject(bell).length) ring(3.4);
  });

  let mx = 0, my = 0, tx = 0, ty = 0;
  env.onPointerMove((x, y) => {
    tx = x;
    ty = y;
  });

  let baseX = 4, baseY = -2.5, baseS = 0.72, baseZ = 12;
  function layout() {
    const [w, h] = env.size();
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const narrow = camera.aspect < 0.9;
    baseS = narrow ? 0.36 : 0.72;
    baseX = narrow ? 0.9 : 4.0;
    baseY = narrow ? -3.5 : -2.5;
    camera.updateProjectionMatrix();
    applyPose(0);
  }

  function applyPose(t) {
    const e = easeOutBack(Math.min(1, intro / 0.6)); // la tour se lève avec un petit rebond
    const up = Math.max(0.001, e);
    church.scale.set(baseS, baseS * up, baseS);
    const sy = Math.min(1, env.scrollY() / Math.max(1, env.viewportHeight()));
    church.position.set(baseX, baseY - sy * 0.9, 0);
    church.rotation.y = -0.38 + mx * 0.05 + sy * 0.25;
    church.rotation.x = my * 0.02;
    dust.position.y = sy * 1.6;
    // dolly d'entrée
    camera.position.set(mx * 0.2, 0.6, baseZ + (1 - easeOutCubic(Math.min(1, intro / 1.4))) * 3.5);
    camera.lookAt(0, 0, 0);
    // lumière dorée qui balaie la nef (révèle les volumes, déplace les ombres)
    const a = -0.9 + Math.sin(t * 0.1) * 0.4;
    sun.position.set(Math.cos(a) * 9, 8 + Math.sin(t * 0.07), Math.sin(a) * 9 + 4);
    sun.target.position.set(baseX * 0.2, 0, 0);
    sun.target.updateMatrixWorld();
  }

  const renderOnce = () => {
    pivot.rotation.z = 0.16 + swing;
    applyPose(0);
    renderer.render(scene, camera);
  };

  const loop = makeLoop((dt, t) => {
    if (tStart < 0) tStart = t;
    intro = t - tStart; // temps réel : la séquence dure pareil sur un téléphone lent
    if (!rang && intro > 0.75) {
      rang = true;
      vel += 5.2; // la cloche sonne à la fin de la montée
      pulse(1);
    }
    const k = 14, c = 0.9;
    vel += (-k * swing - c * vel) * dt;
    swing += vel * dt;
    const idle = Math.sin(t * 2.1) * 0.07 * Math.min(1, intro / 3); // ~0,33 Hz, loin des 0,2 Hz inconfortables
    pivot.rotation.z = swing + idle;
    clapV += (-22 * (clap - pivot.rotation.z * -0.8) - 2.2 * clapV) * dt;
    clap += clapV * dt;
    clapperPivot.rotation.z = clap;

    const p = pg.attributes.position;
    for (let i = 0; i < N; i++) {
      let y = p.getY(i) + spd[i] * dt;
      if (y > 5.5) y = -5.5;
      p.setY(i, y);
      p.setX(i, p.getX(i) + Math.sin(t * 0.4 + phase[i]) * 0.0025);
    }
    p.needsUpdate = true;
    dustMat.uniforms.uTime.value = t;

    mx += (tx - mx) * 0.05;
    my += (ty - my) * 0.05;
    applyPose(t);
    updateWaves(dt);
    renderer.render(scene, camera);
  }, { reduced });

  return {
    resize() {
      layout();
      if (!loop.running) renderOnce();
    },
    start() {
      layout();
      if (reduced) renderOnce();
      else loop.start();
    },
    stop() {
      loop.stop();
    },
    dispose() {
      listeners.abort();
      loop.stop();
      disposeScene(scene, renderer);
    },
  };
}

// Environnement de la page : tailles, défilement et souris lus dans le DOM. Dans un worker, la page envoie ces valeurs par messages.
function domEnv(canvas, host, signal) {
  return {
    size: () => [host.clientWidth || 1, host.clientHeight || 1],
    dpr: () => window.devicePixelRatio || 1,
    scrollY: () => scrollY,
    viewportHeight: () => innerHeight,
    onPointerDown(callback) {
      host.parentElement.addEventListener("pointerdown", (e) => {
        const r = canvas.getBoundingClientRect();
        callback(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      }, { signal });
    },
    onPointerMove(callback) {
      addEventListener("pointermove", (e) => callback((e.clientX / innerWidth - 0.5) * 2, (e.clientY / innerHeight - 0.5) * 2), { signal });
    },
  };
}
