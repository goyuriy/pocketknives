import { describe, expect, it } from 'vitest';
import { CUES } from './cues.js';

describe('the match’s sounds', () => {
  it('are all something a speaker can play: pitches above zero, never loud enough to clip', () => {
    for (const { tones = [], sweeps = [] } of Object.values(CUES)) {
      expect(tones.length + sweeps.length).toBeGreaterThan(0);
      for (const part of [...tones, ...sweeps]) {
        expect(Math.min(part.from, part.to, part.gain, part.seconds)).toBeGreaterThan(0);
        expect(part.gain).toBeLessThanOrEqual(0.5);
      }
    }
  });
});
