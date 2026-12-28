import { useCallback, useState } from 'react';
import { parseProfile, type Profile } from './profile.js';

const KEY = 'pocketknives.profile';

const read = (): Profile => {
  try {
    return parseProfile(window.localStorage.getItem(KEY));
  } catch {
    return parseProfile(null);
  }
};

/**
 * This device's profile, and a way to change it.
 *
 * Effectful: reads and writes `localStorage`. Where storage is forbidden the
 * profile lives as long as the page.
 */
export const useProfile = () => {
  const [profile, setProfile] = useState(read);
  const change = useCallback((step: (profile: Profile) => Profile) => {
    setProfile((before) => {
      const after = step(before);
      try {
        window.localStorage.setItem(KEY, JSON.stringify(after));
      } catch {
        // Not kept, but still true for this visit.
      }
      return after;
    });
  }, []);
  return { profile, change };
};

export type ProfileState = ReturnType<typeof useProfile>;
