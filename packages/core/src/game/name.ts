/** The longest name shown for a player: as much as fits beside their ground on a phone. */
export const LONGEST_NAME = 14;

/** A name as it may be shown: no control characters, single spaces, not too long. Empty when nothing is left. */
export const tidyName = (name: string): string =>
  [...name.replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, LONGEST_NAME).join('').trim();
