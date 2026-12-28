import {
  applyCommand,
  type BotLevel,
  type Command,
  type GameEvent,
  type GameState,
  type PlayerId,
  type Presence,
  type RoomRejection,
  type TableView,
} from '@pocketknives/core';

/** A change to the game: where it stands now, and what happened to get there. */
export type SessionUpdate = { readonly state: GameState; readonly events: readonly GameEvent[] };

/**
 * Where the other players stand and point, as they move: lossy, never deciding
 * anything. `null` when a player has gone.
 */
export type PresenceChannel = {
  /** Tells the others where this screen's player is — or, `as` a bot this screen plays, where the bot is. Fire and forget. */
  readonly publish: (presence: Presence, as?: PlayerId) => void;
  readonly subscribe: (listener: (playerId: PlayerId, presence: Presence | null) => void) => () => void;
};

/**
 * The client's one line to the game — the seam multiplayer plugs into.
 *
 * The client never changes the game itself. It reads the latest state, sends
 * commands, and hears back what the authority decided. Whether that authority
 * is this browser (a hotseat game, the sandbox) or a room across the network
 * (`netSession.ts`) is the session's business alone: everything above it —
 * the HUD, the stage, the controls — is the same either way.
 */
export type Session = {
  readonly state: () => GameState;
  /**
   * Asks for something. The answer always comes back the same way, whoever
   * the authority is: the new state through `subscribe` if it went through,
   * the reason through `onRejected` if not — at once from a local session, a
   * moment later from a room.
   */
  readonly send: (command: Command) => void;
  readonly subscribe: (listener: (update: SessionUpdate) => void) => () => void;
  /** Hears every command of this screen's that was turned down, and why. */
  readonly onRejected: (listener: (reason: RoomRejection) => void) => () => void;
  /**
   * The players this screen plays for: every player at a hotseat table, one
   * seat in a room, none for someone watching. Only these may throw from here.
   */
  readonly controls: () => readonly PlayerId[];
  /** Whether this screen runs the table: a new match, the sandbox's settings, the turn. */
  readonly isHost: () => boolean;
  readonly presence: PresenceChannel;
  /** The room's table, for a game played in one; null for a game in this browser. The same value until it changes. */
  readonly table: () => TableView | null;
};

/** What only a room's session can be asked for. The host's to ask; anyone else is turned down through `onRejected`. */
export type RoomSession = Session & {
  /** Sits a bot of `level` in a free seat, or sends the one there away. Only while the table is gathering. */
  readonly seatBot: (playerId: PlayerId, level: BotLevel | null) => void;
  /** Ends the match and brings everyone back to the table. */
  readonly gather: () => void;
};

/** A seed for a throw's wobble, drawn by whoever is the authority. */
export const drawSeed = (): number => Math.floor(Math.random() * 0x1_0000_0000);

/** A presence channel for a screen with nobody else to tell. */
export const NO_PRESENCE: PresenceChannel = { publish: () => {}, subscribe: () => () => {} };

/**
 * A game run in this browser: this session is the authority. Every command is
 * checked and applied here, with the seed drawn here. `people` are the players
 * at this screen — everyone, unless bots are playing some of them.
 *
 * Effectful only in keeping the current state and telling listeners.
 */
export const createLocalSession = (initial: GameState, nextSeed: () => number = drawSeed, people?: readonly PlayerId[]): Session => {
  let state = initial;
  const listeners = new Set<(update: SessionUpdate) => void>();
  const refusals = new Set<(reason: RoomRejection) => void>();
  return {
    state: () => state,
    send: (command) => {
      const applied = applyCommand(state, command, { seed: nextSeed() });
      if (!applied.ok) {
        refusals.forEach((listener) => listener(applied.reason));
        return;
      }
      state = applied.state;
      const update = { state, events: applied.events };
      listeners.forEach((listener) => listener(update));
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    onRejected: (listener) => {
      refusals.add(listener);
      return () => refusals.delete(listener);
    },
    controls: () => people ?? state.match.players,
    isHost: () => true,
    presence: NO_PRESENCE,
    table: () => null,
  };
};
