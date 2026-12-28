import {
  BOT_NAMES,
  createGame,
  longHandsAt,
  MATCH_RULES,
  SEAT_NAMES,
  type BotLevel,
  type GameState,
  type PlayerId,
} from '@pocketknives/core';

export const ARENA_RADIUS = 10;

/** A match to be played on this one screen. */
export type MatchPlan = {
  /** `bots`: one person against bots. `pass`: everyone on this screen, handing it round. */
  readonly kind: 'bots' | 'pass';
  /** How many are playing, 2 to 4. */
  readonly players: number;
  /** How well the bots play. */
  readonly level: BotLevel;
  /** Goes each; null plays to the last one standing. */
  readonly rounds: number | null;
};

export const FIRST_PLAN: MatchPlan = { kind: 'bots', players: 3, level: 'rookie', rounds: 5 };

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
      radius: ARENA_RADIUS,
      rules: MATCH_RULES,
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
    radius: ARENA_RADIUS,
    rules: MATCH_RULES,
    settings: { sandbox: true, passTurns: false },
    knives: { [seats[0]]: self.knifeId },
    levels: Object.fromEntries(seats.map((seat) => [seat, PRACTICE_LEVEL])),
  });
};

/** The order for another match: whoever went first last time goes last. */
export const nextOrder = (players: readonly PlayerId[]): readonly PlayerId[] => [...players.slice(1), ...players.slice(0, 1)];
