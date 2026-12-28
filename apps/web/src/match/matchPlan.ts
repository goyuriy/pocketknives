import {
  BOT_NAMES,
  createGame,
  longHandsAt,
  MATCH_RULES,
  RADIUS_RANGE,
  SEAT_NAMES,
  USUAL_RADIUS,
  type BotLevel,
  type GameState,
  type PlayerId,
  type Stand,
} from '@pocketknives/core';

/** What is played, whoever plays it and wherever: the circle, where people stand, and how long it goes on. */
export type MatchShape = {
  /** Throws each; null plays to the last one standing. */
  readonly rounds: number | null;
  /** How big the circle is, metres from the middle to the rim. */
  readonly radius: number;
  readonly stand: Stand;
};

export const FIRST_SHAPE: MatchShape = { rounds: 5, radius: USUAL_RADIUS, stand: 'inside' };

/** The sizes a circle can be set to, half a metre at a time. */
export const RADII = { ...RADIUS_RANGE, step: 0.5 } as const;

/** The ways to stand a match can be set to. */
export const STAND_CHOICES: readonly { readonly stand: Stand; readonly name: string; readonly about: string }[] = [
  { stand: 'inside', name: 'In the circle', about: 'On your own ground' },
  { stand: 'around', name: 'Round the outside', about: 'Each at their own slice' },
];

/** A match to be played on this one screen. */
export type MatchPlan = MatchShape & {
  /** `bots`: one person against bots. `pass`: everyone on this screen, handing it round. */
  readonly kind: 'bots' | 'pass';
  /** How many are playing, 2 to 4. */
  readonly players: number;
  /** How well the bots play. */
  readonly level: BotLevel;
};

export const FIRST_PLAN: MatchPlan = { kind: 'bots', players: 3, level: 'rookie', ...FIRST_SHAPE };

/** The lengths a match can be set to. */
export const LENGTHS: readonly { readonly rounds: number | null; readonly name: string; readonly about: string }[] = [
  { rounds: 5, name: 'Quick', about: '5 throws each' },
  { rounds: 8, name: 'Full', about: '8 throws each' },
  { rounds: null, name: 'Last one standing', about: 'No limit' },
];

/** Who the player at this screen is, as far as a match cares. */
export type Self = { readonly name: string; readonly level: number; readonly knifeId: string };

export type PlannedMatch = {
  readonly game: GameState;
  /** The players at this screen. */
  readonly people: readonly PlayerId[];
  readonly bots: Readonly<Record<PlayerId, BotLevel>>;
  /** Whose experience the match counts towards; null when the screen is shared. */
  readonly self: PlayerId | null;
};

/** Sets a match up. Long hands comes with the character's level; bots of theirs match it, so growing never makes a match lopsided. */
export const matchFor = (plan: MatchPlan, self: Self): PlannedMatch => {
  const seats = SEAT_NAMES.slice(0, plan.players);
  const [first, ...rest] = seats;
  const alone = plan.kind === 'bots';
  const reach = { longHands: longHandsAt(self.level) };
  const all = <T>(value: (seat: PlayerId) => T): Record<PlayerId, T> => Object.fromEntries(seats.map((seat) => [seat, value(seat)]));
  return {
    game: createGame({
      players: seats,
      radius: plan.radius,
      rules: { ...MATCH_RULES, stand: plan.stand },
      settings: { rounds: plan.rounds },
      names: alone ? { ...all((seat) => BOT_NAMES[seat] ?? seat), [first!]: self.name } : {},
      knives: alone ? { [first!]: self.knifeId } : all(() => self.knifeId),
      levels: alone ? { [first!]: self.level } : all(() => self.level),
      skills: alone ? all(() => reach) : {},
    }),
    people: alone ? [first!] : seats,
    bots: alone ? Object.fromEntries(rest.map((seat) => [seat, plan.level])) : {},
    self: alone ? first! : null,
  };
};

/** The level a practice table is played at: high enough to have every knife in the rack. */
const PRACTICE_LEVEL = 50;

/** The practice table: every knife, every setting open to tuning, and the turn staying put until told otherwise. */
export const practiceGame = (self: Self): GameState => {
  const seats = SEAT_NAMES;
  return createGame({
    players: seats,
    radius: FIRST_SHAPE.radius,
    rules: MATCH_RULES,
    settings: { sandbox: true, passTurns: false },
    knives: { [seats[0]]: self.knifeId },
    levels: Object.fromEntries(seats.map((seat) => [seat, PRACTICE_LEVEL])),
  });
};

/** The order for another match: whoever went first last time goes last. */
export const nextOrder = (players: readonly PlayerId[]): readonly PlayerId[] => [...players.slice(1), ...players.slice(0, 1)];
