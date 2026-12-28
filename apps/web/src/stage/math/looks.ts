import type { PlayerId } from '@pocketknives/core';

/** How a character is made up: what is on their head, and the colours that are theirs rather than the player's. */
export type Look = {
  /** The haircut or hat, by the name of its parts in the model (`look-<head>-…`, see `scripts/character/sculpt.mjs`). */
  readonly head: 'cap' | 'mop' | 'tail' | 'beanie';
  readonly skin: string;
  readonly hair: string;
};

const LOOKS: Readonly<Record<string, Look>> = {
  Red: { head: 'cap', skin: '#eeb994', hair: '#8a3f1d' },
  Blue: { head: 'mop', skin: '#dba27c', hair: '#33211a' },
  Gold: { head: 'tail', skin: '#f2c5a2', hair: '#c98f3d' },
  Mint: { head: 'beanie', skin: '#a86c47', hair: '#1f1714' },
};

/** The kid who plays each seat: a different head at every one, so they can be told apart by more than colour. */
export const lookOf = (playerId: PlayerId): Look => LOOKS[playerId] ?? LOOKS.Red!;

/** Whether a part of the model belongs on this head. Parts that are not headwear belong to everyone. */
export const wears = (look: Look, part: string): boolean => {
  const head = /^look-([a-z]+)/.exec(part)?.[1];
  return head === undefined || head === look.head;
};
