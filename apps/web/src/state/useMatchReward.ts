import { useEffect, useRef, useState } from 'react';
import { experienceFrom, type PlayerId } from '@pocketknives/core';
import { afterMatch } from '../profile/profile.js';
import type { ProfileState } from '../profile/useProfile.js';
import type { Session } from '../session/session.js';
import type { Earned } from '../ui/match/Results.js';

/**
 * Pays this device's player for a match the moment it is won, and says what
 * they got until the next one starts. `self` is who they were; null when the
 * match is nobody's in particular.
 *
 * Effectful: listens to the session and adds to the profile.
 */
export const useMatchReward = (session: Session, self: PlayerId | null, { profile, change }: ProfileState): Earned | null => {
  const [earned, setEarned] = useState<Earned | null>(null);
  const experience = useRef(profile.experience);
  experience.current = profile.experience;
  useEffect(
    () =>
      session.subscribe(({ state, events }) => {
        if (events.some((event) => event.type === 'matchStarted')) setEarned(null);
        const won = events.find((event) => event.type === 'won');
        if (!won || !self || state.settings.sandbox) return;
        const gained = experienceFrom(state, self);
        setEarned({ experience: gained, before: experience.current });
        change((before) => afterMatch(before, gained, won.type === 'won' && won.playerId === self));
      }),
    [session, self, change],
  );
  return earned;
};
