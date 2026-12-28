import { describe, expect, it } from 'vitest';
import { READY_SWING } from './bodyPose.js';
import { LOBBY_THROW, lobbyKnifeAt, lobbyThrow, SIGN, SIGN_SPOTS, signKick } from './lobbyScene.js';

describe('the lobby', () => {
  it('draws, lets go, and hits before it is time to leave', () => {
    expect(lobbyThrow(0)).toMatchObject({ swing: READY_SWING, flown: 0 });
    expect(lobbyThrow(0.26).swing).toBeCloseTo(-0.95);
    const end = lobbyThrow(LOBBY_THROW);
    expect(end.flown).toBe(1);
    expect(end.swing).toBeCloseTo(0);
    expect(end.sinceHit).toBeGreaterThan(0.3);
  });

  it('puts the knife in the board it was thrown at, point first', () => {
    for (const sign of SIGN_SPOTS) {
      const { position, bladeAngle } = lobbyKnifeAt([-1, 2.6, 1.6], sign, 1, 0.1);
      expect(Math.abs(position[0] - sign[0])).toBeLessThan(SIGN.width / 2);
      expect(Math.abs(position[2] - sign[2])).toBeLessThan(SIGN.height / 2);
      expect(Math.cos(bladeAngle)).toBeGreaterThan(0.9);
    }
  });

  it('only shakes a board that has been hit', () => {
    expect(signKick(-1)).toBe(0);
    expect(Math.abs(signKick(3))).toBeLessThan(0.001);
  });
});
