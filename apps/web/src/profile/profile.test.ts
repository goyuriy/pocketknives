import { describe, expect, it } from 'vitest';
import { experienceAt } from '@pocketknives/core';
import { afterMatch, levelOf, NEW_PROFILE, parseProfile, withKnife, withName } from './profile.js';

describe('a profile', () => {
  it('starts new when nothing, or nonsense, was kept', () => {
    expect(parseProfile(null)).toEqual(NEW_PROFILE);
    expect(parseProfile('{oops')).toEqual(NEW_PROFILE);
    expect(parseProfile('{"experience":"lots","played":-3,"name":7}')).toEqual(NEW_PROFILE);
  });

  it('comes back as it was kept', () => {
    const profile = { ...NEW_PROFILE, name: 'Oksana', experience: experienceAt(4), knifeId: 'cleaver', played: 9, won: 4 };
    expect(parseProfile(JSON.stringify(profile))).toEqual(profile);
  });

  it('pockets no knife its level has not opened', () => {
    expect(withKnife(NEW_PROFILE, 'greatsword').knifeId).toBe(NEW_PROFILE.knifeId);
    expect(withKnife({ ...NEW_PROFILE, experience: experienceAt(2) }, 'kitchen').knifeId).toBe('kitchen');
  });

  it('grows with matches, and keeps its name when given an empty one', () => {
    const grown = afterMatch(NEW_PROFILE, 1000, true);
    expect(levelOf(grown).level).toBeGreaterThan(1);
    expect(grown).toMatchObject({ played: 1, won: 1 });
    expect(withName(grown, '   ').name).toBe(NEW_PROFILE.name);
  });
});
