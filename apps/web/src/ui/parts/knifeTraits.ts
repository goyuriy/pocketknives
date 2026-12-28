import { DEFAULT_CONFIG, KNIVES, stickWindow, weightFactor, type KnifeChoice, type ThrowConfig } from '@pocketknives/core';

/** What sets a knife apart, each 0 to 1 against the rest of the rack, read off the physics that flies it. */
export type KnifeTraits = {
  /** How far a full draw sends it. */
  readonly reach: number;
  /** How crooked it can come down and still stick. */
  readonly forgiveness: number;
};

const configOf = (knife: KnifeChoice): ThrowConfig => ({ ...DEFAULT_CONFIG, knife: knife.spec });

/** Where `value` sits among `all`, from a sliver for the least to full for the most. */
const placed = (value: number, all: readonly number[]): number => {
  const [least, most] = [Math.min(...all), Math.max(...all)];
  return 0.15 + 0.85 * ((value - least) / (most - least || 1));
};

export const knifeTraits = (knife: KnifeChoice): KnifeTraits => ({
  reach: placed(weightFactor(configOf(knife)), KNIVES.map((other) => weightFactor(configOf(other)))),
  forgiveness: placed(Math.log(stickWindow(configOf(knife))), KNIVES.map((other) => Math.log(stickWindow(configOf(other))))),
});
