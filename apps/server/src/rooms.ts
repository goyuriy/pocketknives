import { createGame, createRoomHost, MATCH_RULES, SEAT_NAMES, USUAL_RADIUS, type GameState, type RoomHost } from '@pocketknives/core';

/** The fewest and the most players a room's match is laid out for. */
export const MIN_SEATS = 2;
export const MAX_SEATS = SEAT_NAMES.length;
/** The most rooms kept at once. Past it, new rooms are refused rather than the server run out of memory. */
export const MAX_ROOMS = 500;

/** A player's key, as it may arrive: something only their browser would know, of a sensible length. */
export const isPlayerKey = (key: string): boolean => /^[A-Za-z0-9-]{16,64}$/.test(key);

/** A room's code, as it appears in a join link: short, and safe in a URL. */
export const isRoomCode = (code: string): boolean => /^[a-z0-9-]{3,32}$/.test(code);

/** How many seats a new room has: what was asked for, kept within what a match can be. */
export const seatsFor = (asked: number | null): number =>
  asked === null || !Number.isFinite(asked) ? MAX_SEATS : Math.min(MAX_SEATS, Math.max(MIN_SEATS, Math.floor(asked)));

/** How many rounds a room's match lasts until its host says otherwise. */
const ROOM_ROUNDS = 8;

/** The match a new room is laid for: a real one — turns pass, nothing is tunable. */
export const newRoomGame = (seats: number): GameState =>
  createGame({ players: SEAT_NAMES.slice(0, seats), radius: USUAL_RADIUS, rules: MATCH_RULES, settings: { rounds: ROOM_ROUNDS } });

/** How long an empty room is kept, milliseconds: long enough for everyone's phone to lose signal at once and come back. */
export const KEEP_EMPTY = 60_000;

/**
 * Every room this server keeps, by code.
 *
 * A room is made by the first to open its link, gathering players, and
 * forgotten once it has stood empty for `keepEmpty` milliseconds.
 *
 * Effectful: holds the rooms, and a timer for each empty one.
 */
export const createRoomRegistry = (nextSeed: () => number, keepEmpty = KEEP_EMPTY) => {
  const rooms = new Map<string, RoomHost>();
  const forgetting = new Map<string, NodeJS.Timeout>();
  const keep = (code: string) => {
    clearTimeout(forgetting.get(code));
    forgetting.delete(code);
  };
  return {
    count: () => rooms.size,
    /** The room with this code, made with `seats` seats if nobody has opened it yet; null when the server is full. */
    open: (code: string, seats: number): RoomHost | null => {
      const known = rooms.get(code);
      if (known) return known;
      if (rooms.size >= MAX_ROOMS) return null;
      const room = createRoomHost(newRoomGame(seats), nextSeed, 'waiting');
      rooms.set(code, room);
      return room;
    },
    /** Forgets the room if it is empty and stays so. Call after every disconnect. */
    tidy: (code: string) => {
      if (rooms.get(code)?.size() !== 0) return;
      // Counted from the last time it emptied, not the first.
      keep(code);
      const forget = () => {
        forgetting.delete(code);
        if (rooms.get(code)?.size() === 0) rooms.delete(code);
      };
      forgetting.set(code, setTimeout(forget, keepEmpty));
    },
    /** Stops every timer; the rooms go with the process. */
    close: () => forgetting.forEach((timer) => clearTimeout(timer)),
  };
};
