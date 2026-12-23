/* global self */
// Scène du héro dans un Web Worker : Three.js (évaluation, création de la scène, dessin) quitte le fil principal de la page.
// La page (heroWorker.ts) transfère le canvas (OffscreenCanvas) et envoie par messages ce que la scène lisait dans le DOM :
// taille, rapport de pixels, défilement, souris. Messages : init, resize, scroll, pointermove, pointerdown, start, stop, dispose.
import { create } from "./hero.js";

let scene;
let state = { w: 1, h: 1, dpr: 1, scrollY: 0, vh: 1 };
const callbacks = {};

// Ce que `create` lit habituellement dans la page.
const env = {
  size: () => [state.w, state.h],
  dpr: () => state.dpr,
  scrollY: () => state.scrollY,
  viewportHeight: () => state.vh,
  onPointerDown: (callback) => {
    callbacks.down = callback;
  },
  onPointerMove: (callback) => {
    callbacks.move = callback;
  },
};

async function handle(message) {
  switch (message.type) {
    case "init":
      state = { ...state, ...message.state };
      scene = await create(message.canvas, null, { reduced: message.reduced, env });
      self.postMessage({ type: "ready" });
      break;
    case "resize":
      state = { ...state, ...message.state };
      scene?.resize();
      break;
    case "scroll":
      state = { ...state, ...message.state };
      break;
    case "pointermove":
      callbacks.move?.(message.x, message.y);
      break;
    case "pointerdown":
      callbacks.down?.(message.x, message.y);
      break;
    case "start":
      scene?.start();
      break;
    case "stop":
      scene?.stop();
      break;
    case "dispose":
      scene?.dispose();
      scene = undefined;
      self.close();
      break;
    default:
      break;
  }
}

// Les messages sont traités dans l'ordre : ceux qui arrivent pendant la création de la scène attendent qu'elle soit prête.
let queue = Promise.resolve();
self.onmessage = (event) => {
  queue = queue
    .then(() => handle(event.data))
    .catch((error) => {
      self.postMessage({ type: "error", message: String((error && error.message) || error) });
    });
};
