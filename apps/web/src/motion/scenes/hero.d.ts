/** Scène reprise du prototype (hero.js) : seule cette frontière est typée. */
export interface SceneApi {
  resize(): void;
  start(): void;
  stop(): void;
  dispose(): void;
}
export declare function create(canvas: HTMLCanvasElement, host: HTMLElement, options: { reduced: boolean }): Promise<SceneApi>;
