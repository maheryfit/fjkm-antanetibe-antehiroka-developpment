/* global window, requestAnimationFrame, cancelAnimationFrame, performance, setTimeout, clearTimeout */
// Reprise du prototype (fjkm-antanetibe/src/scenes/common.js).
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export const std = (color, rough = 0.85, metal = 0, opts = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, flatShading: true, ...opts });

// `dpr` : rapport de pixels imposé (dans un worker il n'y a pas de `window`, la page le transmet) ; sinon celui de la fenêtre.
export function makeRenderer(canvas, { alpha = true, shadows = false, dpr } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(dpr ?? (typeof window === "undefined" ? 1 : window.devicePixelRatio) ?? 1, 2));
  renderer.setClearColor(0x000000, alpha ? 0 : 1);
  renderer.toneMapping = THREE.NoToneMapping; // garde les couleurs exactes du design system
  if (shadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }
  return renderer;
}

// Lumière d'atelier : reflets doux sur le métal et le bois, sans changer les teintes.
export function applyEnvironment(scene, renderer, intensity = 0.35) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = intensity;
  pmrem.dispose();
  return env;
}

// Boucle pausable : une scène ne consomme rien hors écran.
export function makeLoop(tick, { reduced }) {
  let raf = 0;
  let last = 0;
  // Un worker n'a pas toujours requestAnimationFrame (anciens navigateurs) : repli sur une temporisation d'une image à 60 Hz.
  const hasRaf = typeof requestAnimationFrame === "function";
  const request = hasRaf ? requestAnimationFrame : (cb) => setTimeout(() => cb(performance.now()), 16);
  const cancel = hasRaf ? cancelAnimationFrame : clearTimeout;
  const frame = (t) => {
    raf = request(frame);
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    tick(dt, t / 1000);
  };
  return {
    start() {
      if (reduced || raf) return;
      last = performance.now();
      raf = request(frame);
    },
    stop() {
      cancel(raf);
      raf = 0;
    },
    get running() {
      return !!raf;
    },
  };
}

export function disposeScene(scene, renderer) {
  scene.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
  });
  scene.environment?.dispose?.();
  renderer.dispose();
}

export function edges(mesh, color, opacity = 0.55) {
  const g = new THREE.EdgesGeometry(mesh.geometry, 20);
  const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
  mesh.add(l);
  return l;
}

export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
export const easeOutBack = (x) => {
  const c1 = 1.4, c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

// Ressort amorti : dépasse un peu la cible puis se pose (effet de construction).
export function spring(state, key, target, dt, k = 80, c = 12) {
  const v = state.v[key] ?? 0;
  const a = k * (target - state[key]) - c * v;
  state.v[key] = v + a * dt;
  state[key] += state.v[key] * dt;
}

// Particules rondes et douces (sprite procédural), taille en perspective.
export const SOFT_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uPx;
  varying vec3 vC;
  varying float vA;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uPx * (60.0 / -mv.z);
    vC = aColor;
    vA = 0.55 + 0.45 * sin(uTime * 1.3 + aPhase);
  }
`;
export const SOFT_FRAG = /* glsl */ `
  uniform float uAlpha;
  varying vec3 vC;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.05, d);
    gl_FragColor = linearToOutputTexel(vec4(vC, a * vA * uAlpha));
  }
`;
export function softPointsMaterial(renderer, alpha = 0.6, additive = false) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uTime: { value: 0 }, uPx: { value: renderer.getPixelRatio() }, uAlpha: { value: alpha } },
    vertexShader: SOFT_VERT,
    fragmentShader: SOFT_FRAG,
  });
}
