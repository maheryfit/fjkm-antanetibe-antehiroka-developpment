/* global performance, requestAnimationFrame */
// Écran de chargement repris du prototype (fjkm-antanetibe/src/scenes/dove.js) : seule la palette change.
import * as THREE from "three";
import { gsap } from "gsap";
import { C } from "./palette.js";
import { std, makeRenderer, applyEnvironment, disposeScene, softPointsMaterial, edges } from "./common.js";

// Écran de chargement de la page Jobily : une colombe vole et rapporte un rameau d'olivier (Gen 8:11).
// La timeline GSAP pilote le trajet ; les ailes battent en continu, même quand le chargement attend les photos.

const FLAP_HZ = 2.6;

export async function create(canvas, host) {
  const renderer = makeRenderer(canvas, { shadows: false });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  applyEnvironment(scene, renderer, 0.3);
  scene.add(new THREE.HemisphereLight(C.background, C.stone, 0.75));
  const sun = new THREE.DirectionalLight(C.background, 1.1);
  sun.position.set(-3, 6, 6);
  scene.add(sun);

  const cream = std(0xfffdf7, 0.8, 0, { flatShading: true });
  const feather = std(C.background, 0.85);
  const shade = std(C.stone, 0.9);
  const brand = std(C.brand, 0.7);
  const accent = std(C.accent, 0.6);
  const ink = std(C.ink, 0.6);

  // ----- décor : un halo doux et deux nuages qui dérivent
  const aura = new THREE.Mesh(
    new THREE.CircleGeometry(1.85, 64),
    new THREE.MeshBasicMaterial({ color: C.accent, transparent: true, opacity: 0, depthWrite: false })
  );
  aura.position.set(0.1, 0.75, -2.4);
  scene.add(aura);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.85, 0.014, 6, 96),
    new THREE.MeshBasicMaterial({ color: C.brand, transparent: true, opacity: 0, depthWrite: false })
  );
  ring.position.copy(aura.position);
  scene.add(ring);
  const clouds = [];
  for (const [x, y, z, s] of [[-1.8, 1.25, -1.6, 1], [1.9, -0.35, -1.9, 0.8]]) {
    const g = new THREE.Group();
    for (const [dx, dy, r] of [[-0.28, 0, 0.2], [0, 0.07, 0.28], [0.3, 0, 0.19]]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), shade);
      m.position.set(dx, dy, 0);
      m.scale.set(1.3, 0.7, 0.6);
      g.add(m);
    }
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    g.userData = { x, s };
    scene.add(g);
    clouds.push(g);
  }

  // ----- la colombe (axe +x vers l'avant, +y vers le haut, ailes le long de ±z)
  const flight = new THREE.Group(); // position + cap
  const banker = new THREE.Group(); // roulis dans les virages
  const bird = new THREE.Group();
  bird.rotation.y = -Math.PI / 2; // +x (avant) -> +z, pour utiliser lookAt
  banker.add(bird);
  flight.add(banker);
  flight.scale.setScalar(1.25);
  scene.add(flight);

  const part = (geo, mtl, outline = true) => {
    const m = new THREE.Mesh(geo, mtl);
    if (outline) edges(m, C.brand, 0.3);
    bird.add(m);
    return m;
  };
  const body = part(new THREE.SphereGeometry(0.3, 18, 14), cream);
  body.scale.set(1.7, 0.78, 0.74);
  const neck = part(new THREE.SphereGeometry(0.15, 14, 10), cream, false);
  neck.position.set(0.42, 0.1, 0);
  const head = part(new THREE.SphereGeometry(0.115, 16, 12), cream, false);
  head.position.set(0.55, 0.17, 0);
  const beak = part(new THREE.ConeGeometry(0.032, 0.14, 8), brand, false);
  beak.rotation.z = -Math.PI / 2 - 0.15;
  beak.position.set(0.69, 0.145, 0);
  for (const s of [1, -1]) {
    const eye = part(new THREE.SphereGeometry(0.018, 8, 6), ink, false);
    eye.position.set(0.6, 0.2, 0.075 * s);
  }

  // plume : ellipse allongée sur +x, extrudée en fine plaque
  const plume = (len, wid) => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.quadraticCurveTo(len * 0.35, wid, len, wid * 0.12);
    sh.quadraticCurveTo(len * 1.02, 0, len, -wid * 0.1);
    sh.quadraticCurveTo(len * 0.4, -wid * 0.75, 0, 0);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.014, bevelEnabled: false });
    g.translate(0, 0, -0.007);
    g.rotateX(Math.PI / 2); // à plat dans le plan x/z
    return g;
  };

  // queue : éventail de 5 plumes
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(plume(0.5 - Math.abs(i - 2) * 0.04, 0.12), i % 2 ? feather : cream);
    m.rotation.y = Math.PI + (i - 2) * 0.16;
    m.rotation.z = 0.12;
    m.position.set(-0.42, 0.02, 0);
    bird.add(m);
  }

  // aile : base + 7 rémiges qui s'ouvrent en éventail
  function makeWing() {
    const g = new THREE.Group();
    const feathers = [];
    for (let i = 0; i < 7; i++) {
      const len = 0.95 - i * 0.075;
      const m = new THREE.Mesh(plume(len, 0.27), i % 2 ? feather : cream);
      m.rotation.y = -(Math.PI / 2 + 0.08 + i * 0.17); // balayage vers l'arrière
      m.rotation.x = 0.04 * i;
      m.position.set(-0.02 * i, 0.002 * i, 0.02);
      edges(m, C.brand, 0.28);
      g.add(m);
      feathers.push(m);
    }
    const cov = new THREE.Mesh(plume(0.55, 0.46), cream);
    cov.rotation.y = -(Math.PI / 2 + 0.55);
    cov.position.set(0.04, 0.012, 0.02);
    edges(cov, C.brand, 0.28);
    g.add(cov);
    return { g, feathers };
  }
  const wingR = new THREE.Group();
  const wingL = new THREE.Group();
  const wr = makeWing();
  const wl = makeWing();
  wl.g.scale.z = -1;
  wingR.position.set(0.06, 0.13, 0.12);
  wingL.position.set(0.06, 0.13, -0.12);
  wingR.add(wr.g);
  wingL.add(wl.g);
  bird.add(wingR, wingL);

  // rameau d'olivier dans le bec
  const sprig = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 6), brand);
  stem.rotation.z = Math.PI / 2;
  stem.position.x = 0.09;
  sprig.add(stem);
  for (let i = 0; i < 5; i++) {
    for (const s of [1, -1]) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 6), accent);
      leaf.scale.set(1.9, 0.38, 0.8);
      leaf.position.set(0.03 + i * 0.055, 0.004, 0.035 * s);
      leaf.rotation.y = 0.7 * s;
      sprig.add(leaf);
    }
  }
  sprig.position.set(0.76, 0.11, 0);
  sprig.rotation.z = -0.15;
  bird.add(sprig);

  // ----- traînée : points doux derrière la colombe
  const N = 26;
  const pos = new Float32Array(N * 3);
  const size = new Float32Array(N);
  const phase = new Float32Array(N);
  const col = new Float32Array(N * 3);
  const cA = new THREE.Color(C.accent), cB = new THREE.Color(C.brand);
  for (let i = 0; i < N; i++) {
    phase[i] = Math.random() * 6.28;
    (i % 3 ? cA : cB).toArray(col, i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  geo.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
  geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
  const pMat = softPointsMaterial(renderer, 0.8);
  const trail = new THREE.Points(geo, pMat);
  trail.frustumCulled = false;
  scene.add(trail);
  const hist = [];

  // ----- trajet : entre par la gauche, boucle, se pose en vol au centre
  const path = new THREE.CatmullRomCurve3(
    [
      [-3.4, -0.8, 0.5], [-2.0, 0.0, 0.3], [-0.4, 0.3, 0.0], [1.1, 0.9, -0.3], [1.9, 1.5, -0.2],
      [1.0, 1.95, 0.1], [-0.3, 1.5, 0.4], [-0.9, 0.9, 0.5], [-0.4, 0.6, 0.5], [0.3, 0.7, 0.5],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    "centripetal"
  );
  const S = { u: 0, olive: 0, glow: 0 };
  const tl = gsap.timeline({ paused: true });
  tl.to(S, { u: 1, duration: 1, ease: "power1.inOut" }, 0)
    .to(S, { olive: 1, duration: 0.25, ease: "back.out(2)" }, 0.08)
    .to(S, { glow: 1, duration: 0.6, ease: "sine.out" }, 0.25);

  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const tg = new THREE.Vector3();
  const tg2 = new THREE.Vector3();
  let lastBank = 0;
  function render() {
    const t = performance.now() / 1000;
    const u = Math.min(1, Math.max(0, S.u));
    path.getPointAt(u, p0);
    path.getTangentAt(u, tg);
    path.getTangentAt(Math.min(1, u + 0.03), tg2);
    // à l'arrivée la colombe se redresse et plane
    const land = Math.pow(Math.max(0, (u - 0.86) / 0.14), 1.4);
    const hover = new THREE.Vector3(Math.sin(t * 1.1) * 0.05, Math.sin(t * 1.7) * 0.06, 0);
    flight.position.copy(p0).addScaledVector(hover, land);
    p1.copy(p0).add(tg.clone().lerp(V3(1, 0.05, 0.12), land).normalize());
    flight.lookAt(p1);
    // roulis = vitesse de rotation du cap
    const turn = tg.x * tg2.z - tg.z * tg2.x;
    lastBank += (THREE.MathUtils.clamp(-turn * 6, -0.9, 0.9) * (1 - land) - lastBank) * 0.15;
    banker.rotation.z = lastBank;
    // le tangage vient déjà du cap (lookAt)

    // battement : descente plus lente que la remontée ; tout bat plus fort à l'arrivée
    const ph = (t * FLAP_HZ) % 1;
    const f = (ph < 0.55 ? -Math.cos((ph / 0.55) * Math.PI) : Math.cos(((ph - 0.55) / 0.45) * Math.PI)) * 0.5 + 0.0; // -0.5..0.5
    const amp = 1.0 + land * 0.25;
    const ang = f * 1.5 * amp + 0.15;
    wingR.rotation.x = -ang;
    wingL.rotation.x = ang;
    // l'extrémité des ailes retarde sur la base : on plie les rémiges
    for (const w of [wr, wl]) w.feathers.forEach((m, i) => (m.rotation.x = 0.04 * i + f * 0.12 * (i + 1) * 0.35));
    bird.position.y = -f * 0.07;

    sprig.scale.setScalar(Math.max(0.0001, S.olive));

    // décor
    aura.material.opacity = 0.14 * S.glow;
    ring.material.opacity = 0.5 * S.glow;
    aura.scale.setScalar(0.9 + 0.1 * S.glow + Math.sin(t * 1.2) * 0.015);
    clouds.forEach((c, i) => (c.position.x = c.userData.x + Math.sin(t * 0.25 + i * 2) * 0.25));

    // traînée
    hist.unshift(flight.position.clone());
    if (hist.length > N * 3) hist.length = N * 3;
    const a = geo.attributes.position;
    const sz = geo.attributes.aSize;
    for (let i = 0; i < N; i++) {
      const h = hist[Math.min(hist.length - 1, i * 3 + 4)] || flight.position;
      a.setXYZ(i, h.x - 0.02 * i, h.y + Math.sin(t * 2 + i) * 0.03, h.z - 0.05);
      sz.setX(i, (1 - i / N) * 2.2 * (1 - land * 0.7));
    }
    a.needsUpdate = true;
    sz.needsUpdate = true;
    pMat.uniforms.uTime.value = t;

    const d = Math.max(7.6, 7.4 / Math.max(0.5, camera.aspect));
    camera.position.set(1.1, 2.7, d);
    camera.lookAt(0.0, 0.8, 0);
    renderer.render(scene, camera);
  }
  function V3(x, y, z) {
    return new THREE.Vector3(x, y, z);
  }

  function layout() {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  let run = null;
  let idling = false;
  const api = {
    resize: layout,
    draw(p) {
      tl.progress(p);
      render();
    },
    // joue le vol pendant `duration` secondes ; onProgress reçoit 0..1
    play(duration, onProgress) {
      layout();
      hist.length = 0;
      tl.progress(0);
      return new Promise((resolve) => {
        run = gsap.to(tl, {
          progress: 1,
          duration,
          ease: "none",
          onUpdate: () => {
            render();
            onProgress?.(tl.progress());
          },
          onComplete: () => {
            // la colombe plane tant que les photos se chargent
            idling = true;
            const idle = () => {
              if (!idling) return;
              render();
              requestAnimationFrame(idle);
            };
            requestAnimationFrame(idle);
            resolve();
          },
        });
      });
    },
    stop() {
      idling = false;
      run?.kill();
      run = null;
    },
    dispose() {
      idling = false;
      run?.kill();
      run = null;
      tl.kill();
      disposeScene(scene, renderer);
    },
  };
  tl.progress(0);
  render();
  return api;
}
