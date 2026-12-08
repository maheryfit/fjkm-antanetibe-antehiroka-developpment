/* global performance, requestAnimationFrame */
// Écran de chargement repris du prototype (fjkm-antanetibe/src/scenes/prayer.js) : seule la palette change.
import * as THREE from "three";
import { gsap } from "gsap";
import { C } from "./palette.js";
import { std, makeRenderer, applyEnvironment, disposeScene, softPointsMaterial } from "./common.js";

// Écran de chargement des pages « année » : une personne se met à genoux et prie.
// Le temps est piloté par une timeline GSAP ; Three.js dessine chaque image.
// Les articulations passent d'une pose debout à une pose agenouillée, mains jointes, tête inclinée.

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const lerpV = (out, a, b, t) => out.copy(a).lerp(b, t);

// poses : x vers l'avant (le visage regarde +x), y vers le haut, z gauche/droite
const STAND = {
  ankle: V(0, 0.1), knee: V(0.03, 0.55), hip: V(0, 1.0), shoulder: V(0, 1.62), head: V(0.02, 1.88),
  elbow: V(0.06, 1.32), hand: V(0.1, 1.04),
};
const KNEEL = {
  ankle: V(-0.38, 0.1), knee: V(0.22, 0.12), hip: V(0.04, 0.74), shoulder: V(0.2, 1.3), head: V(0.34, 1.54),
  elbow: V(0.34, 1.0), hand: V(0.58, 1.22),
};
// pendant que les mains montent : bras repliés devant la poitrine
const PRAY = { elbow: V(0.42, 1.04), hand: V(0.6, 1.3) };

export async function create(canvas, host) {
  const renderer = makeRenderer(canvas, { shadows: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  applyEnvironment(scene, renderer, 0.25);
  scene.add(new THREE.HemisphereLight(C.background, C.stone, 0.65));
  const sun = new THREE.DirectionalLight(C.background, 1.2);
  sun.position.set(-3, 7, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 18 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const brand = std(C.brand, 0.75);
  const accent = std(C.accent, 0.6);
  const stone = std(C.stone, 0.95);
  const bg = std(C.background, 0.95);
  const ink = std(C.ink, 0.7);

  const world = new THREE.Group();
  scene.add(world);

  const ground = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.1, 64), bg);
  ground.position.y = -0.05;
  ground.receiveShadow = true;
  world.add(ground);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.018, 6, 96), brand);
  ring.rotation.x = Math.PI / 2;
  world.add(ring);
  // tapis de prière : un lamba posé au sol
  const mat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.03, 0.9), stone);
  mat.position.set(0, 0.015, 0);
  mat.receiveShadow = true;
  world.add(mat);
  const matEdge = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.034, 0.06), accent);
  const matEdge2 = matEdge.clone();
  matEdge.position.set(0, 0.016, 0.42);
  matEdge2.position.set(0, 0.016, -0.42);
  world.add(matEdge, matEdge2);

  // halo derrière la personne (aura) et anneaux qui s'élargissent
  const aura = new THREE.Mesh(
    new THREE.CircleGeometry(1.5, 48),
    new THREE.MeshBasicMaterial({ color: C.accent, transparent: true, opacity: 0, depthWrite: false })
  );
  aura.position.set(0.15, 1.2, -1.1);
  world.add(aura);
  const halos = [0, 1].map(() => {
    const h = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.012, 6, 72),
      new THREE.MeshBasicMaterial({ color: C.accent, transparent: true, opacity: 0, depthWrite: false })
    );
    h.position.set(0.3, 1.55, 0);
    h.rotation.y = Math.PI / 2;
    world.add(h);
    return h;
  });

  // ----- le corps : capsules entre deux articulations
  const person = new THREE.Group();
  world.add(person);
  const capsule = (r, mtl) => {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, 1, 4, 10), mtl);
    m.castShadow = true;
    person.add(m);
    return m;
  };
  const place = (m, a, b, len0 = 1) => {
    const d = new THREE.Vector3().subVectors(b, a);
    const len = Math.max(0.0001, d.length());
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    m.scale.set(1, len / len0, 1);
  };
  const shinL = capsule(0.07, accent), shinR = capsule(0.07, accent);
  const thighL = capsule(0.1, accent), thighR = capsule(0.1, accent);
  const torso = capsule(0.19, accent);
  const lamba = capsule(0.215, stone); // le lamba posé sur les épaules
  const armL = capsule(0.055, stone), armR = capsule(0.055, stone);
  const foreL = capsule(0.05, brand), foreR = capsule(0.05, brand);
  const neck = capsule(0.055, brand);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 16), brand);
  head.castShadow = true;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.157, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), ink);
  hair.castShadow = true;
  const hands = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), brand);
  hands.scale.set(0.8, 1.4, 0.8);
  hands.castShadow = true;
  person.add(head, hair, hands);

  const P = { ankle: V(0, 0), knee: V(0, 0), hip: V(0, 0), shoulder: V(0, 0), head: V(0, 0), elbow: V(0, 0), hand: V(0, 0) };
  const Z = 0.11; // demi-largeur du bassin
  const ZS = 0.2; // demi-largeur des épaules

  const S = { rise: 0, kneel: 0, hands: 0, bow: 0, light: 0, orbit: 0, spark: 0 };
  let breathe = 0;

  // particules de prière : points doux qui montent depuis les mains
  const N = 46;
  const pos = new Float32Array(N * 3);
  const size = new Float32Array(N);
  const phase = new Float32Array(N);
  const col = new Float32Array(N * 3);
  const base = [];
  const cA = new THREE.Color(C.accent), cB = new THREE.Color(C.brand);
  for (let i = 0; i < N; i++) {
    base.push({ x: 0.55 + (Math.random() - 0.5) * 0.5, z: (Math.random() - 0.5) * 0.5, s: 0.4 + Math.random() * 0.9, d: Math.random() });
    size[i] = 1.1 + Math.random() * 1.7;
    phase[i] = Math.random() * 6.28;
    (i % 3 ? cA : cB).toArray(col, i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  geo.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
  geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
  const pMat = softPointsMaterial(renderer, 0.9);
  const points = new THREE.Points(geo, pMat);
  points.frustumCulled = false;
  world.add(points);

  const t1 = new THREE.Vector3();
  function pose() {
    const k = S.kneel;
    for (const key of ["ankle", "knee", "hip", "shoulder", "head"]) lerpV(P[key], STAND[key], KNEEL[key], k);
    // bras : le long du corps -> mains qui se rejoignent
    const el = lerpV(V(0, 0), lerpV(t1.clone(), STAND.elbow, KNEEL.elbow, k), PRAY.elbow, S.hands);
    const hd = lerpV(V(0, 0), lerpV(t1.clone(), STAND.hand, KNEEL.hand, k), PRAY.hand, S.hands);
    P.elbow.copy(el);
    P.hand.copy(hd);
    // la tête s'incline
    P.head.x += 0.07 * S.bow;
    P.head.y -= 0.06 * S.bow;

    const L = (v, z) => V(v.x, v.y, z);
    place(shinL, L(P.ankle, Z), L(P.knee, Z));
    place(shinR, L(P.ankle, -Z), L(P.knee, -Z));
    place(thighL, L(P.knee, Z), L(P.hip, Z * 0.7));
    place(thighR, L(P.knee, -Z), L(P.hip, -Z * 0.7));
    place(torso, L(P.hip, 0), L(P.shoulder, 0).add(V(0, -0.1)));
    place(lamba, L(P.hip, 0).add(V(0, 0.38)), L(P.shoulder, 0).add(V(0.0, 0.02)));
    lamba.scale.x = lamba.scale.z = 1.04 + 0.03 * Math.sin(breathe);
    // épaules ouvertes en haut puis mains jointes (z -> 0)
    const handZ = ZS * (1 - S.hands) + 0.025 * S.hands;
    place(armL, L(P.shoulder, ZS), L(P.elbow, ZS * 0.85 * (1 - S.hands) + 0.1 * S.hands));
    place(armR, L(P.shoulder, -ZS), L(P.elbow, -ZS * 0.85 * (1 - S.hands) - 0.1 * S.hands));
    place(foreL, L(P.elbow, ZS * 0.85 * (1 - S.hands) + 0.1 * S.hands), L(P.hand, handZ));
    place(foreR, L(P.elbow, -ZS * 0.85 * (1 - S.hands) - 0.1 * S.hands), L(P.hand, -handZ));
    place(neck, L(P.shoulder, 0).add(V(0, -0.02)), L(P.head, 0).add(V(-0.02, -0.1)));
    head.position.set(P.head.x, P.head.y, 0);
    hair.position.set(P.head.x - 0.01, P.head.y + 0.01, 0);
    hair.rotation.z = -0.35 * S.bow;
    head.rotation.z = -0.3 * S.bow;
    hands.position.set(P.hand.x, P.hand.y, 0);
    hands.rotation.z = -0.5 * S.hands;

    // apparition : la personne se déploie depuis le sol, tout en douceur
    const r = S.rise;
    person.scale.setScalar(0.0001 + r);
    person.position.y = (1 - r) * -0.15;
    person.position.x = -0.1 * k; // reste centrée une fois à genoux
  }

  function lights(t) {
    const l = S.light;
    aura.material.opacity = 0.11 * l;
    aura.scale.setScalar(0.85 + 0.15 * l + 0.02 * Math.sin(t * 1.4));
    halos.forEach((h, i) => {
      const ph = ((t * 0.5 + i * 0.5) % 1) * l;
      h.scale.setScalar(0.25 + ph * 1.5);
      h.material.opacity = l * (1 - ph) * 0.45;
    });
    pMat.uniforms.uTime.value = t;
    pMat.uniforms.uAlpha.value = 0.9 * S.spark;
    const a = geo.attributes.position;
    for (let i = 0; i < N; i++) {
      const b = base[i];
      const u = (t * 0.22 * b.s + b.d) % 1;
      a.setXYZ(i, b.x + Math.sin(t * 0.8 + i) * 0.06 + u * 0.12, 1.25 + u * 1.7, b.z * (0.6 + u));
    }
    a.needsUpdate = true;
  }

  function cam() {
    const ang = 0.95 - S.orbit * 0.65; // le regard tourne doucement autour de la personne
    const d = Math.max(6.6, 5.8 / Math.max(0.5, camera.aspect));
    camera.position.set(Math.sin(ang) * d * 0.5 + d * 0.5, 1.5 + d * 0.12, Math.cos(ang) * d * 0.9);
    camera.lookAt(0.12, 1.05, 0);
  }

  // ----- la timeline GSAP (0 → 1 réparti sur la durée demandée)
  const tl = gsap.timeline({ paused: true, defaults: { ease: "power2.inOut" } });
  tl.to(S, { rise: 1, duration: 0.14, ease: "power3.out" }, 0)
    .to(S, { kneel: 1, duration: 0.34, ease: "power2.inOut" }, 0.12)
    .to(S, { hands: 1, duration: 0.24, ease: "power2.out" }, 0.42)
    .to(S, { bow: 1, duration: 0.2, ease: "sine.inOut" }, 0.5)
    .to(S, { light: 1, duration: 0.3, ease: "sine.out" }, 0.58)
    .to(S, { spark: 1, duration: 0.25, ease: "sine.out" }, 0.62)
    .to(S, { orbit: 1, duration: 1, ease: "none" }, 0);

  function render() {
    const t = performance.now() / 1000;
    breathe = t * 2.1;
    pose();
    lights(t);
    cam();
    renderer.render(scene, camera);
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
    // joue la prière pendant `duration` secondes ; onProgress reçoit 0..1
    play(duration, onProgress) {
      layout();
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
            // la personne reste un instant dans le recueillement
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
    // appelé quand l'écran de chargement se ferme : la boucle de repos s'arrête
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
