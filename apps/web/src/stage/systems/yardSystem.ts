import type { Stage } from '../engine/createStage.js';
import { createYardView } from '../views/yardView.js';
import type { System } from './system.js';

/** The yard round the circle. It stands there; nothing about a frame changes it. */
export const createYardSystem = ({ scene, playfield, shadows }: Stage): System<void> => {
  const yard = createYardView(scene, playfield, shadows);
  return { update: () => {}, dispose: yard.dispose };
};
