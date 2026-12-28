import { isUnlocked, KNIVES, progressAt, STARTING_KNIFE, tidyName, type Progress } from '@pocketknives/core';

/** Who plays on this device: what they are called, what they have earned, and the knife in their pocket. */
export type Profile = {
  /** Empty until they say. */
  readonly name: string;
  readonly experience: number;
  readonly knifeId: string;
  /** Matches finished, and won. */
  readonly played: number;
  readonly won: number;
};

export const NEW_PROFILE: Profile = { name: '', experience: 0, knifeId: STARTING_KNIFE, played: 0, won: 0 };

const count = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0);

/** A profile from whatever was kept, however old or tampered with: anything unreadable goes back to new. */
export const parseProfile = (text: string | null): Profile => {
  let kept: Partial<Record<keyof Profile, unknown>> = {};
  try {
    const read: unknown = JSON.parse(text ?? '{}');
    if (typeof read === 'object' && read !== null) kept = read;
  } catch {
    return NEW_PROFILE;
  }
  const profile: Profile = {
    name: (typeof kept.name === 'string' && tidyName(kept.name)) || NEW_PROFILE.name,
    experience: count(kept.experience),
    knifeId: typeof kept.knifeId === 'string' ? kept.knifeId : NEW_PROFILE.knifeId,
    played: count(kept.played),
    won: count(kept.won),
  };
  return withKnife(profile, profile.knifeId);
};

export const levelOf = (profile: Profile): Progress => progressAt(profile.experience);

/** The profile with another knife in its pocket — if its level has opened it; the one everybody starts with if not. */
export const withKnife = (profile: Profile, knifeId: string): Profile => {
  const knife = KNIVES.find((candidate) => candidate.id === knifeId);
  return { ...profile, knifeId: knife && isUnlocked(knife, levelOf(profile).level) ? knife.id : STARTING_KNIFE };
};

export const withName = (profile: Profile, name: string): Profile => ({ ...profile, name: tidyName(name) || profile.name });

export const afterMatch = (profile: Profile, earned: number, won: boolean): Profile => ({
  ...profile,
  experience: profile.experience + earned,
  played: profile.played + 1,
  won: profile.won + (won ? 1 : 0),
});
