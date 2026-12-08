import type { SceneApi } from './hero.js';

export interface TimelineApi extends SceneApi {
  setStage(index: number): void;
  setProgress(progress: number): void;
}
export declare function create(canvas: HTMLCanvasElement, host: HTMLElement, options: { reduced: boolean }): Promise<TimelineApi>;
