/* global AbortController */
// Reprise du prototype (fjkm-antanetibe/src/scenes/timeline.js) : palette des jetons et écouteurs libérés.
import * as THREE from "three";
import { C } from "./palette.js";
import { std, makeRenderer, applyEnvironment, makeLoop, disposeScene, edges, spring, softPointsMaterial } from "./common.js";

// Scène B : maquette de l'église. Chaque jalon la fait grandir : les volumes montent avec un ressort,
// un nuage de poussière se lève du sol, l'ombre du soleil suit. Cotes du PDF (1 unité = 6 m).
const STAGES = [
  { L: 1.7, W: 1.0, H: 0.7, rh: 0.4, tw: 0, fl: 0, p: 1 }, // 1873 trano zozoro
  { L: 2.5, W: 1.17, H: 0.95, rh: 0.5, tw: 0, fl: 0, p: 1 }, // 1920 15 m × 7 m
  { L: 3.33, W: 2.0, H: 1.2, rh: 0.7, tw: 0, fl: 0, p: 1 }, // 1957 20 m × 12 m
  { L: 3.33, W: 2.0, H: 1.2, rh: 0.7, tw: 3.2, fl: 0, p: 1 }, // 1962 tilikambo
  { L: 5.0, W: 2.0, H: 1.2, rh: 0.7, tw: 3.2, fl: 0, p: 1 }, // 2000 30 m × 12 m
  { L: 5.0, W: 2.0, H: 2.1, rh: 0.7, tw: 3.8, fl: 2, p: 1 }, // 2013–2023 R+3
];
const NONE = { L: 1.7, W: 1.0, H: 0.7, rh: 0.4, tw: 0, fl: 0, p: 0 };
const KEYS = ["L", "W", "H", "rh", "tw", "fl", "p"];

export async function create(canvas, host, { reduced }) {
  const listeners = new AbortController();
  const renderer = makeRenderer(canvas, { shadows: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  applyEnvironment(scene, renderer, 0.25);

  scene.add(new THREE.HemisphereLight(C.background, C.stone, 0.6));
  const sun = new THREE.DirectionalLight(C.background, 1.3);
  sun.position.set(-6, 9, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 4;
  scene.add(sun);

  const stone = std(C.stone, 0.95);
  const bg = std(C.background, 0.95);
  const brand = std(C.brand, 0.75);
  const accent = std(C.accent, 0.55);
  const ink = std(C.ink, 0.7);

  const turntable = new THREE.Group();
  scene.add(turntable);

  const ground = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.3, 0.14, 72), bg);
  ground.position.y = -0.07;
  ground.receiveShadow = true;
  turntable.add(ground);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.025, 6, 96), brand);
  ring.rotation.x = Math.PI / 2;
  turntable.add(ring);

  // quelques arbres bas autour du terrain (échelle et ombres)
  const treeTrunk = new THREE.CylinderGeometry(0.05, 0.07, 0.3, 6);
  const treeTop = new THREE.ConeGeometry(0.26, 0.75, 6);
  [[2.9, 2.4], [-3.2, 2.0], [3.4, -1.9], [-3.0, -2.5], [0.6, -3.5], [1.8, 3.4]].forEach(([x, z], i) => {
    const g = new THREE.Group();
    const t = new THREE.Mesh(treeTrunk, brand);
    t.position.y = 0.15;
    const c = new THREE.Mesh(treeTop, accent);
    c.position.y = 0.65;
    c.rotation.y = i;
    t.castShadow = c.castShadow = true;
    g.add(t, c);
    g.position.set(x, 0, z);
    g.scale.setScalar(0.9 + (i % 3) * 0.2);
    turntable.add(g);
  });

  const FRONT = -2.7;

  const nave = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), stone);
  nave.castShadow = nave.receiveShadow = true;
  edges(nave, C.brand, 0.7);
  turntable.add(nave);

  const rs = new THREE.Shape([new THREE.Vector2(-0.55, 0), new THREE.Vector2(0.55, 0), new THREE.Vector2(0, 1)]);
  const roofGeo = new THREE.ExtrudeGeometry(rs, { depth: 1, bevelEnabled: false });
  roofGeo.translate(0, 0, -0.5);
  const roof = new THREE.Mesh(roofGeo, accent);
  roof.rotation.y = Math.PI / 2;
  roof.castShadow = roof.receiveShadow = true;
  turntable.add(roof);

  const bandGeo = new THREE.BoxGeometry(1, 1, 1);
  const bands = [0, 1].map(() => {
    const b = new THREE.Mesh(bandGeo, brand);
    b.castShadow = true;
    turntable.add(b);
    return b;
  });

  const tower = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1, 0.9), brand);
  tower.castShadow = tower.receiveShadow = true;
  turntable.add(tower);
  const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(0.78, 0.7, 4), accent);
  towerRoof.rotation.y = Math.PI / 4;
  towerRoof.castShadow = true;
  turntable.add(towerRoof);
  const towerBell = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), std(C.stone, 0.4, 0.5, { flatShading: false }));
  turntable.add(towerBell);

  const arch = new THREE.Shape();
  arch.moveTo(-0.5, 0);
  arch.lineTo(0.5, 0);
  arch.lineTo(0.5, 0.65);
  arch.absarc(0, 0.65, 0.5, 0, Math.PI, false);
  arch.lineTo(-0.5, 0);
  const archGeo = new THREE.ShapeGeometry(arch, 10);
  const wins = [];
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < 9; i++)
      for (const side of [1, -1]) {
        const w = new THREE.Mesh(archGeo, ink);
        w.rotation.y = side === 1 ? 0 : Math.PI;
        w.userData = { row, i, side };
        turntable.add(w);
        wins.push(w);
      }

  // nuage de poussière à chaque étape
  const PN = 70;
  const pp = new Float32Array(PN * 3);
  const pc = new Float32Array(PN * 3);
  const ps = new Float32Array(PN);
  const pph = new Float32Array(PN);
  const vel = [];
  const cc = new THREE.Color(C.inkMuted);
  for (let i = 0; i < PN; i++) {
    pc.set([cc.r, cc.g, cc.b], i * 3);
    ps[i] = 1.6 + Math.random() * 1.8;
    pph[i] = Math.random() * 6.28;
    vel.push(new THREE.Vector3());
  }
  const puffGeo = new THREE.BufferGeometry();
  puffGeo.setAttribute("position", new THREE.BufferAttribute(pp, 3));
  puffGeo.setAttribute("aColor", new THREE.BufferAttribute(pc, 3));
  puffGeo.setAttribute("aSize", new THREE.BufferAttribute(ps, 1));
  puffGeo.setAttribute("aPhase", new THREE.BufferAttribute(pph, 1));
  const puffMat = softPointsMaterial(renderer, 0);
  const puff = new THREE.Points(puffGeo, puffMat);
  puff.frustumCulled = false;
  turntable.add(puff);
  let puffT = 99;
  function burst(cx, cz, rx, rz) {
    puffT = 0;
    for (let i = 0; i < PN; i++) {
      const a = Math.random() * 6.28;
      pp.set([cx + Math.cos(a) * rx * Math.random(), 0.05, cz + Math.sin(a) * rz * Math.random()], i * 3);
      vel[i].set(Math.cos(a) * (0.3 + Math.random() * 0.9), 0.25 + Math.random() * 0.5, Math.sin(a) * (0.3 + Math.random() * 0.9));
    }
    puffGeo.attributes.position.needsUpdate = true;
  }

  // gabarit de chantier : le volume visé apparaît en pointillés tant que la construction n'a pas rattrapé
  const unit = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
  const mkGhost = () => {
    const l = new THREE.LineSegments(
      unit,
      new THREE.LineDashedMaterial({ color: C.accent, dashSize: 0.12, gapSize: 0.09, transparent: true, opacity: 0, depthWrite: false })
    );
    l.computeLineDistances();
    turntable.add(l);
    return l;
  };
  const ghostNave = mkGhost();
  const ghostTower = mkGhost();
  const fadeIn = (m, v) => (m.material.opacity += (v - m.material.opacity) * 0.2);

  const cur = { ...NONE, v: {} };
  let target = { ...NONE };
  let progress = 0;
  let camLook = 1.0;

  function apply() {
    const p = Math.max(cur.p, 0.0001);
    const L = Math.max(0.001, cur.L * p), W = Math.max(0.001, cur.W * p), H = Math.max(0.001, cur.H * p), rh = Math.max(0.001, cur.rh * p);
    nave.scale.set(L, H, W);
    nave.position.set(FRONT + L / 2, H / 2, 0);
    roof.scale.set(W * 1.08, rh, L * 1.02);
    roof.position.set(FRONT + L / 2, H, 0);
    for (let b = 0; b < 2; b++) {
      const on = Math.max(0, Math.min(1, cur.fl - b));
      bands[b].scale.set(Math.max(0.001, (L + 0.04) * on), 0.035, Math.max(0.001, (W + 0.04) * on));
      bands[b].position.set(FRONT + L / 2, (H * (b + 1)) / 3, 0);
    }
    const th = Math.max(cur.tw, 0.001) * p;
    const tv = cur.tw > 0.05 ? 1 : 0.001;
    tower.scale.set(tv, th, tv);
    tower.position.set(FRONT - 0.15, th / 2, 0);
    towerRoof.scale.setScalar(tv);
    towerRoof.position.set(FRONT - 0.15, th + 0.35, 0);
    towerBell.scale.setScalar(tv);
    towerBell.position.set(FRONT - 0.15, th - 0.45, 0.46);
    for (const w of wins) {
      const { row, i, side } = w.userData;
      const x = FRONT + 0.95 + i * 0.5;
      const show = x < FRONT + L - 0.3 && (row === 0 || cur.fl > 0.5) && p > 0.2;
      const wh = Math.min(0.5, H * 0.38);
      w.visible = show;
      w.scale.set(0.17 * Math.min(1, wh / 0.5 + 0.3), wh / 1.15, 1);
      w.position.set(x, row === 0 ? H * 0.15 : H * 0.55, (W / 2 + 0.006) * side);
    }
  }

  function update(dt, snap = false) {
    for (const k of KEYS) {
      if (snap) {
        cur[k] = target[k];
        cur.v[k] = 0;
      } else spring(cur, k, target[k], dt, k === "p" ? 55 : 70, k === "p" ? 9 : 11);
    }
    apply();
    // poussière
    if (puffT < 3) {
      puffT += dt;
      const pa = puffGeo.attributes.position;
      for (let i = 0; i < PN; i++) {
        pa.setXYZ(i, pa.getX(i) + vel[i].x * dt, pa.getY(i) + vel[i].y * dt, pa.getZ(i) + vel[i].z * dt);
        vel[i].multiplyScalar(1 - dt * 1.6);
      }
      pa.needsUpdate = true;
      puffMat.uniforms.uAlpha.value = Math.max(0, 0.55 * (1 - puffT / 1.6));
    } else puffMat.uniforms.uAlpha.value = 0;
  }


  function updateGhost(t) {
    const g = (k) => Math.abs(target[k] - cur[k]);
    const gapNave = g("L") / Math.max(target.L, 1) + g("H") / Math.max(target.H, 1) + Math.abs(target.p - cur.p);
    const gapTower = g("tw") / 4;
    const live = target.p > 0.5 ? 1 : 0;
    const shimmer = 0.75 + Math.sin(t * 6) * 0.25;
    const T = target;
    ghostNave.scale.set(T.L + 0.06, T.H + 0.06, T.W + 0.06);
    ghostNave.position.set(FRONT + T.L / 2, T.H / 2, 0);
    fadeIn(ghostNave, live * Math.min(0.9, gapNave * 1.4) * shimmer);
    ghostTower.scale.set(0.96, Math.max(T.tw, 0.01), 0.96);
    ghostTower.position.set(FRONT - 0.15, Math.max(T.tw, 0.01) / 2, 0);
    fadeIn(ghostTower, (T.tw > 0.05 ? 1 : 0) * Math.min(0.9, gapTower * 2.2) * shimmer);
  }

  function layout() {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function pose(t = 0) {
    const d = Math.max(11.5, 9.0 / (0.574 * camera.aspect));
    // la caméra tourne autour de la maquette avec le défilement et monte légèrement
    const ang = -0.55 + progress * 0.9 + spin + Math.sin(t * 0.25) * 0.03;
    camera.position.set(Math.sin(ang) * d, d * (0.34 - progress * 0.06), Math.cos(ang) * d);
    camLook += (1.0 + cur.H * 0.25 - camLook) * 0.05;
    camera.lookAt(0, camLook, 0);
    sun.position.set(-6 + Math.sin(t * 0.15) * 2, 9, 6);
  }

  const render = () => renderer.render(scene, camera);

  // rotation directe de la maquette (Apple : réponse immédiate, suivi 1:1, projection d'élan, transfert de vitesse)
  const DECEL = 0.998;
  const project = (v) => ((v / 1000) * DECEL) / (1 - DECEL); // px/s -> px, forme exponentielle d'Apple
  const SNAP = Math.PI / 2; // les quatre faces de l'église
  const K = 2.6; // rad pour une largeur de glissement
  let spin = 0, spinV = 0, spinTarget = 0, dragging = false, x0 = 0, spin0 = 0;
  let hist = [];
  canvas.style.touchAction = "pan-y"; // le défilement vertical reste au navigateur
  canvas.style.cursor = "grab";
  const width = () => Math.max(1, host.clientWidth);
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    dragging = true;
    x0 = e.clientX;
    spin0 = spin; // on part de la valeur affichée : interruptible à tout instant
    spinV = 0;
    hist = [{ t: e.timeStamp, x: e.clientX }];
    canvas.style.cursor = "grabbing";
  }, { signal: listeners.signal });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    spin = spin0 + ((e.clientX - x0) * K) / width();
    hist.push({ t: e.timeStamp, x: e.clientX });
    while (hist.length > 2 && e.timeStamp - hist[0].t > 100) hist.shift();
    if (!loop.running) {
      pose();
      render();
    }
  }, { signal: listeners.signal });
  const release = () => {
    if (!dragging) return;
    dragging = false;
    canvas.style.cursor = "grab";
    const a = hist[0], b = hist[hist.length - 1];
    const vpx = b.t > a.t ? ((b.x - a.x) / (b.t - a.t)) * 1000 : 0; // px/s
    const k = K / width();
    spinV = vpx * k; // la vitesse du doigt devient la vitesse initiale du ressort
    spinTarget = Math.round((spin + project(vpx) * k) / SNAP) * SNAP; // face la plus proche du point projeté
    if (reduced || !loop.running) {
      spin = spinTarget;
      spinV = 0;
      pose();
      render();
    }
  };
  canvas.addEventListener("pointerup", release, { signal: listeners.signal });
  canvas.addEventListener("pointercancel", release, { signal: listeners.signal });
  function stepSpin(dt) {
    if (dragging) return;
    // amortissement 0.8 car le geste portait de l'élan ; réponse ~0.35 s
    const w = (2 * Math.PI) / 0.35;
    spinV += ((spinTarget - spin) * w * w - spinV * 2 * 0.8 * w) * dt;
    spin += spinV * dt;
  }


  const loop = makeLoop((dt, t) => {
    update(dt);
    stepSpin(Math.min(dt, 0.05));
    updateGhost(t);
    pose(t);
    render();
  }, { reduced });

  apply();

  return {
    resize() {
      layout();
      if (!loop.running) {
        update(1, true);
        pose();
        render();
      }
    },
    start() {
      layout();
      if (reduced) {
        update(1, true);
        pose();
        render();
      } else loop.start();
    },
    stop() {
      loop.stop();
    },
    setStage(i) {
      const next = i < 0 ? { ...NONE } : { ...STAGES[i] };
      const grew = next.L > target.L || next.tw > target.tw || next.H > target.H || next.p > target.p;
      target = next;
      if (grew && !reduced) burst(FRONT + next.L / 2, 0, next.L / 2, next.W / 2);
      if (reduced || !loop.running) {
        update(1, true);
        pose();
        render();
      }
    },
    setProgress(p) {
      progress = p;
      if (reduced || !loop.running) {
        pose();
        render();
      }
    },
    dispose() {
      listeners.abort();
      loop.stop();
      disposeScene(scene, renderer);
    },
  };
}
