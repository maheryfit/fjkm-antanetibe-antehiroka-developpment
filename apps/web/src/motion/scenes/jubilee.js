/* global AbortController, document, getComputedStyle, performance */
// Reprise du prototype (fjkm-antanetibe/src/scenes/jubilee.js) : palette des jetons et écouteurs libérés.
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { C } from "./palette.js";
import { makeRenderer, makeLoop, disposeScene, easeOutCubic } from "./common.js";

// Scène C : des particules de lumière convergent pour former « 150 », une onde les traverse,
// un reflet balaie les chiffres, le pointeur les écarte. Halo (bloom) sur fond --ink.
export async function create(canvas, host, { reduced }) {
  const listeners = new AbortController();
  try {
    // next/font renomme la police : son nom réel est dans la variable CSS posée sur la page.
    await document.fonts.load(`700 200px ${getComputedStyle(host).getPropertyValue('--font-lora') || 'serif'}`);
  } catch {
    // Police indisponible : le « 150 » se dessine avec la police de repli.
  }

  const renderer = makeRenderer(canvas, { alpha: false });
  renderer.setClearColor(C.ink, 1);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.ink);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 9);

  // échantillonnage des pixels du texte « 150 » (Lora 700)
  const cv = document.createElement("canvas");
  cv.width = 720;
  cv.height = 300;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.font = `700 260px ${getComputedStyle(host).getPropertyValue('--font-lora') || 'serif'}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("150", cv.width / 2, cv.height / 2 + 12);
  const data = ctx.getImageData(0, 0, cv.width, cv.height).data;
  const targets = [];
  const step = 4;
  for (let y = 0; y < cv.height; y += step)
    for (let x = 0; x < cv.width; x += step)
      if (data[(y * cv.width + x) * 4 + 3] > 128) targets.push([(x - cv.width / 2) / 100, -(y - cv.height / 2) / 100]);

  const N = targets.length;
  const pos = new Float32Array(N * 3);
  const start = new Float32Array(N * 3);
  const delay = new Float32Array(N);
  const size = new Float32Array(N);
  const phase = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    start[i * 3] = (Math.random() - 0.5) * 24;
    start[i * 3 + 1] = (Math.random() - 0.5) * 12;
    start[i * 3 + 2] = (Math.random() - 0.5) * 10;
    delay[i] = Math.random() * 0.5;
    size[i] = 0.7 + Math.random() * 0.9;
    phase[i] = Math.random() * 6.28;
  }
  pos.set(start);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  geo.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPx: { value: renderer.getPixelRatio() },
      uColor: { value: new THREE.Color(C.background) },
    },
    vertexShader: /* glsl */ `
      attribute float aSize; attribute float aPhase;
      uniform float uTime; uniform float uPx;
      varying float vL;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPx * (46.0 / -mv.z);
        // reflet qui balaie les chiffres de gauche à droite + scintillement individuel
        float sweep = smoothstep(0.9, 0.0, abs(position.x - (mod(uTime * 1.6, 14.0) - 7.0)));
        vL = 0.5 + 0.2 * sin(uTime * 1.7 + aPhase) + 0.9 * sweep;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; varying float vL;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(uColor * vL, a * min(1.0, vL));
      }`,
  });
  const points = new THREE.Points(geo, mat);
  scene.add(points);

  // halo
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.35, 0.3);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let t0 = -1;
  let pulseT = -1;
  let pulsed = false;
  const DUR = 2.6;
  const ease = easeOutCubic;
  const pointer = new THREE.Vector2(99, 99);
  const world = new THREE.Vector3();
  host.addEventListener("pointermove", (e) => {
    const r = host.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ny = -((e.clientY - r.top) / r.height) * 2 + 1;
    world.set(nx, ny, 0.5).unproject(camera);
    const dir = world.sub(camera.position).normalize();
    const k = -camera.position.z / dir.z;
    pointer.set(camera.position.x + dir.x * k, camera.position.y + dir.y * k);
  }, { signal: listeners.signal });
  host.addEventListener("pointerleave", () => pointer.set(99, 99), { signal: listeners.signal });

  const disp = new Float32Array(N * 2); // décalage lissé (répulsion du pointeur)

  function setPositions(time, dt) {
    const p = geo.attributes.position;
    const done = t0 >= 0 && time - t0 > DUR + 0.6;
    if (done && !pulsed) {
      pulsed = true;
      pulseT = time; // onde de choc une fois les chiffres formés
    }
    const pr = pulseT >= 0 ? time - pulseT : -1;
    for (let i = 0; i < N; i++) {
      const [tx, ty] = targets[i];
      const e = t0 < 0 ? 0 : ease(Math.min(1, Math.max(0, (time - t0 - delay[i]) / DUR)));
      let x = start[i * 3] + (tx - start[i * 3]) * e;
      let y = start[i * 3 + 1] + (ty - start[i * 3 + 1]) * e;
      const z = start[i * 3 + 2] * (1 - e);
      if (e >= 1) {
        x += Math.sin(time * 1.2 + i * 0.7) * 0.02;
        y += Math.cos(time * 1.1 + i * 0.5) * 0.02;
        // onde de choc radiale
        if (pr >= 0 && pr < 3) {
          const dist = Math.hypot(tx, ty);
          const front = pr * 6;
          const amp = 0.38 * Math.exp(-Math.pow(dist - front, 2) / 0.9) * Math.exp(-pr * 0.9);
          x += (tx / (dist || 1)) * amp;
          y += (ty / (dist || 1)) * amp;
        }
        // le pointeur écarte les particules proches
        const dx = tx - pointer.x, dy = ty - pointer.y;
        const d2 = dx * dx + dy * dy;
        const push = d2 < 1.2 ? (1.2 - d2) * 0.55 : 0;
        const d = Math.sqrt(d2) || 1;
        const k = 1 - Math.exp(-dt * 7);
        disp[i * 2] += ((dx / d) * push - disp[i * 2]) * k;
        disp[i * 2 + 1] += ((dy / d) * push - disp[i * 2 + 1]) * k;
        x += disp[i * 2];
        y += disp[i * 2 + 1];
      }
      p.setXYZ(i, x, y, z);
    }
    p.needsUpdate = true;
  }

  const loop = makeLoop((dt, t) => {
    mat.uniforms.uTime.value = t;
    setPositions(t, dt);
    composer.render();
  }, { reduced });

  function layout() {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.position.z = Math.max(6, 7.8 / (0.63 * camera.aspect));
    camera.updateProjectionMatrix();
  }

  return {
    resize() {
      layout();
      if (!loop.running) composer.render();
    },
    start() {
      layout();
      if (reduced) {
        t0 = 0;
        setPositions(100, 0.016);
        composer.render();
      } else loop.start();
    },
    stop() {
      loop.stop();
    },
    converge() {
      if (t0 < 0) t0 = performance.now() / 1000;
    },
    dispose() {
      listeners.abort();
      loop.stop();
      composer.dispose();
      disposeScene(scene, renderer);
    },
  };
}
