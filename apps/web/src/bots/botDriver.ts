import { currentPlayer, matchWinner, type BotLevel, type GameState, type PlayerId, type Presence, type Stance } from '@pocketknives/core';
import { drawSeed, type Session } from '../session/session.js';
import { startPlay, stepPlay, type BotPlay } from './botPlay.js';

/** How often a bot's go moves on, milliseconds: as often as a person's presence is told. */
const TICK = 100;
/** How long to wait for the game to answer before trying something else, milliseconds. */
const ANSWER_WAIT = 2500;

export type BotDriverInputs = {
  readonly session: Session;
  /** The bots this screen plays, and how well. */
  readonly bots: () => Readonly<Record<PlayerId, BotLevel>>;
  /** Whether the last throw has been shown: a bot waits for the screen, as a person would. */
  readonly ready: () => boolean;
  /** Told where a bot is, for this screen's own stage. */
  readonly onPresence: (playerId: PlayerId, presence: Presence) => void;
};

/**
 * Plays the bots of a table: whenever it is one's go, steps it through
 * (`stepPlay`) and sends what it decides through the session, exactly as a
 * person's screen would.
 *
 * Effectful: runs a timer until disposed, and draws seeds.
 */
export const createBotDriver = ({ session, bots, ready, onPresence }: BotDriverInputs): { readonly dispose: () => void } => {
  const stood = new Map<PlayerId, Stance>();
  let going: { readonly playerId: PlayerId; readonly throws: number; readonly play: BotPlay } | null = null;
  // Sent and not yet answered: a room takes a moment. Unanswered for long, it was turned down; think again.
  let sent: { readonly from: GameState; readonly at: number } | null = null;

  const tick = () => {
    const state = session.state();
    const playerId = currentPlayer(state);
    const level = bots()[playerId];
    if (!level || !ready() || matchWinner(state) || (sent?.from === state && performance.now() - sent.at < ANSWER_WAIT)) {
      if (!level) going = null;
      return;
    }
    sent = null;
    const throws = state.throws.length;
    if (going?.playerId !== playerId || going.throws !== throws) going = { playerId, throws, play: startPlay(state, playerId, stood.get(playerId) ?? null) };
    const { play, presence, command } = stepPlay(going.play, state, playerId, level, TICK / 1000, drawSeed());
    going = { playerId, throws, play };
    stood.set(playerId, presence.stance);
    onPresence(playerId, presence);
    session.presence.publish(presence, playerId);
    if (!command) return;
    going = null;
    sent = { from: state, at: performance.now() };
    session.send(command);
  };
  const timer = setInterval(tick, TICK);
  return { dispose: () => clearInterval(timer) };
};
