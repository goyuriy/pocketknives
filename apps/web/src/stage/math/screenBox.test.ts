import { describe, expect, it } from 'vitest';
import type { CameraPose } from './cameraPose.js';
import { boxOnScreen, onScreen } from './screenBox.js';

const camera: CameraPose = { eye: [0, 0, 1], focus: [0, 10, 1] };

describe('finding things on the screen', () => {
  it('puts what the camera looks at in the middle, right to the right and up at the top', () => {
    expect(onScreen(camera, [0, 5, 1], 1000, 600)).toEqual([500, 300]);
    const [x, y] = onScreen(camera, [1, 5, 2], 1000, 600);
    expect(x).toBeGreaterThan(500);
    expect(y).toBeLessThan(300);
  });

  it('draws a box round something, the same shape as the thing', () => {
    const box = boxOnScreen(camera, [-1, 5, 0.5], [1, 5, 1.5], 1000, 600);
    expect(box.width / box.height).toBeCloseTo(2);
    expect(box.left + box.width / 2).toBeCloseTo(500);
  });
});
