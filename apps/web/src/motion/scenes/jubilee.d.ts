import type { SceneApi } from './hero.js';

export interface JubileeApi extends SceneApi {
  converge(): void;
}
export declare function create(canvas: HTMLCanvasElement, host: HTMLElement, options: { reduced: boolean }): Promise<JubileeApi>;
