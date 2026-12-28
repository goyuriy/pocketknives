import type { PlayerId } from '../types.js';
import { applyCommand } from '../game/apply.js';
import type { Command } from '../game/commands.js';
import type { BotLevel } from '../bot/bot.js';
import { createGame, currentPlayer, type GameState, type PlayerState } from '../game/state.js';
import type { ClientMessage, RoomRejection, SeatedBy, ServerMessage, TableView } from './protocol.js';

/** One connection to the room: a browser tab, a phone. Chosen by whatever carries the messages. */
export type ConnectionId = string;

/** Whoever carries the messages may know a player across connections (a reload, a lost signal) by a key only their own browser holds. */
export type PlayerKey = string;

/**
 * A table people play at over a network: the game, and who is sitting where.
 *
 * Plain data, moved on only by the pure functions below, so the room's whole
 * behaviour — seating, who may ask for what, what everyone is told — is
 * tested without a network, and any server (a WebSocket process, a Colyseus
 * room, a worker) is only a thin shell that keeps a `Room`, feeds it what
 * arrives, and delivers what it answers.
 */
export type Room = {
  readonly game: GameState;
  /** Every seat there is, in turn order. A match may be started with fewer. */
  readonly laidFor: readonly PlayerId[];
  /** Gathering players, or playing a match. */
  readonly phase: TableView['phase'];
  /** Which player each seated connection plays for. Connections not listed are watching. */
  readonly seats: Readonly<Record<ConnectionId, PlayerId>>;
  /** Who each seat is kept for, once they have shown a key: the way back after a dropped connection. */
  readonly keys: Readonly<Record<PlayerId, PlayerKey>>;
  /** Seats the host has sat a bot in. The host's own screen plays them. */
  readonly bots: Readonly<Record<PlayerId, BotLevel>>;
  /** Everyone connected, in the order they came. */
  readonly connections: readonly ConnectionId[];
  /**
   * Who runs the table: starts a new match, tunes the sandbox, hands the turn
   * about. The first to join; when they leave, the next longest there, players first.
   */
  readonly host: ConnectionId | null;
};

/** A message for the transport to deliver: to one connection, or to everyone (but perhaps one). */
export type Outbound =
  | { readonly to: 'one'; readonly connection: ConnectionId; readonly message: ServerMessage }
  | { readonly to: 'everyone'; readonly except?: ConnectionId; readonly message: ServerMessage };

/** The room after something happened, and what to tell whom. */
export type RoomStep = { readonly room: Room; readonly out: readonly Outbound[] };

/** A table for `game`: already playing it, or gathering players for it first. */
export const createRoom = (game: GameState, phase: Room['phase'] = 'playing'): Room => ({
  game,
  laidFor: game.match.players,
  phase,
  seats: {},
  keys: {},
  bots: {},
  connections: [],
  host: null,
});

/** Which player `connection` plays for; null when watching or not here. */
export const seatOf = (room: Room, connection: ConnectionId): PlayerId | null => room.seats[connection] ?? null;

const isHere = (room: Room, playerId: PlayerId): boolean => Object.values(room.seats).includes(playerId);

const seatedBy = (room: Room, playerId: PlayerId): SeatedBy | null =>
  room.bots[playerId] ? 'bot' : isHere(room, playerId) ? 'person' : room.keys[playerId] ? 'away' : null;

/** The table as everyone sees it — see `TableView`. */
export const tableOf = (room: Room): TableView => ({
  phase: room.phase,
  seats: room.laidFor.flatMap((playerId) => {
    const by = seatedBy(room, playerId);
    return by ? [{ playerId, by }] : [];
  }),
  host: room.host ? seatOf(room, room.host) : null,
  bots: room.bots,
});

const toldTheTable = (room: Room, except?: ConnectionId): Outbound => ({
  to: 'everyone',
  ...(except === undefined ? {} : { except }),
  message: { type: 'table', table: tableOf(room) },
});

/**
 * Someone arrives: back to the seat kept for their `key`, or to the first
 * free one, or to watch if every seat is taken. The first to arrive hosts.
 * They are told where the game stands — a late joiner gets the whole state,
 * knives already lying where they fell — and everyone else sees them sit down.
 * If the turn is with someone still away, it passes on: when everyone drops at
 * once there is nobody to pass it to until the first of them is back.
 */
export const joinRoom = (room: Room, connection: ConnectionId, key?: PlayerKey): RoomStep => {
  if (room.connections.includes(connection)) return { room, out: [] };
  const free = (playerId: PlayerId) => !isHere(room, playerId) && !room.bots[playerId];
  const { players } = room.game.match;
  const kept = key === undefined ? undefined : players.find((playerId) => room.keys[playerId] === key && !room.bots[playerId]);
  // The same browser, back before the room noticed the old line had dropped: the new line takes the seat over, and the table with it.
  const old = kept === undefined ? undefined : Object.keys(room.seats).find((other) => room.seats[other] === kept);
  const seats = Object.fromEntries(Object.entries(room.seats).filter(([other]) => other !== old));
  const seat = kept ?? players.find((playerId) => free(playerId) && !room.keys[playerId]) ?? null;
  const next: Room = {
    ...room,
    seats: seat ? { ...seats, [connection]: seat } : seats,
    keys: seat && key !== undefined ? { ...room.keys, [seat]: key } : room.keys,
    connections: [...room.connections, connection],
    host: room.host === null || room.host === old ? connection : room.host,
  };
  const welcome: ServerMessage = { type: 'welcome', you: seat, host: next.host === connection, state: next.game, table: tableOf(next) };
  return passForTheAbsent({
    room: next,
    out: [
      { to: 'one', connection, message: welcome },
      ...(seat ? [{ to: 'everyone' as const, except: connection, message: { type: 'joined' as const, playerId: seat } }, toldTheTable(next, connection)] : []),
    ],
  });
};

/**
 * Someone goes. Mid-match, a player with a key has their seat kept: their
 * ground waits, their turns are passed for them (`passForTheAbsent`), and the
 * same browser can sit straight back down. Otherwise the seat comes free. If
 * they hosted, the next longest there takes over — a player before anyone
 * only watching.
 */
export const leaveRoom = (room: Room, connection: ConnectionId): RoomStep => {
  if (!room.connections.includes(connection)) return { room, out: [] };
  const seat = seatOf(room, connection);
  const connections = room.connections.filter((other) => other !== connection);
  const host = room.host === connection ? (connections.find((other) => seatOf(room, other)) ?? connections[0] ?? null) : room.host;
  const seats = Object.fromEntries(Object.entries(room.seats).filter(([seated]) => seated !== connection));
  const keys = room.phase === 'playing' ? room.keys : Object.fromEntries(Object.entries(room.keys).filter(([playerId]) => playerId !== seat));
  const next: Room = { ...room, seats, keys, connections, host };
  const out: Outbound[] = [];
  if (seat) out.push({ to: 'everyone', message: { type: 'left', playerId: seat } });
  if (host && host !== room.host) out.push({ to: 'one', connection: host, message: { type: 'host' } });
  if (seat || host !== room.host) out.push(toldTheTable(next));
  return passForTheAbsent({ room: next, out });
};

/**
 * Whether `connection` may ask for `command` at all, before the game is asked:
 * a player acts only for themselves, and only the host runs the table — and
 * plays its bots. The game then has its own say (`applyCommand`) — whose turn
 * it is, and the rest.
 */
export const mayAsk = (room: Room, connection: ConnectionId, command: Command): RoomRejection | null => {
  const hosting = room.host === connection;
  switch (command.type) {
    case 'throw':
    case 'passTurn':
    case 'chooseKnife':
    case 'introduce':
    case 'setSkill': {
      const seat = seatOf(room, connection);
      const theirs = command.playerId === seat || (hosting && room.bots[command.playerId] !== undefined);
      if (!theirs) return seat ? 'not_yours' : 'not_seated';
      const playing = command.type === 'throw' || command.type === 'passTurn';
      return playing && room.phase === 'waiting' ? 'not_started' : null;
    }
    case 'newMatch':
      if (!hosting) return 'host_only';
      return command.players.every((playerId) => isHere(room, playerId) || room.bots[playerId]) ? null : 'empty_seat';
    case 'configure':
    case 'giveTurn':
      return hosting ? null : 'host_only';
  }
};

/**
 * A message from `connection`, already checked (`parseClientMessage`).
 *
 * A command is allowed or turned down (`mayAsk`), then applied with the
 * room's own `seed` — the authority's dice — and everyone, the sender
 * included, hears the new state and what happened. Presence is passed on to
 * everyone else under the sender's seat; only the host may give another's,
 * and only a bot's.
 */
export const receive = (room: Room, connection: ConnectionId, message: ClientMessage, seed: number): RoomStep => {
  if (!room.connections.includes(connection)) return { room, out: [] };
  if (message.type === 'presence') {
    const forBot = message.as !== undefined && room.host === connection && room.bots[message.as] !== undefined;
    const playerId = forBot ? message.as! : message.as === undefined ? seatOf(room, connection) : null;
    return playerId
      ? { room, out: [{ to: 'everyone', except: connection, message: { type: 'presence', playerId, presence: message.presence } }] }
      : { room, out: [] };
  }
  const refused = (reason: RoomRejection): RoomStep => ({
    room,
    out: [{ to: 'one', connection, message: { type: 'rejected', id: message.id, reason } }],
  });
  if (message.type === 'seatBot') return seatBot(room, connection, message.playerId, message.level) ?? refused(botRefusal(room, connection));
  if (message.type === 'gather') return room.host === connection ? gather(room) : refused('host_only');

  const { command } = message;
  const notAllowed = mayAsk(room, connection, command);
  if (notAllowed) return refused(notAllowed);
  const applied = applyCommand(room.game, command, { seed });
  if (!applied.ok) return refused(applied.reason);
  const next: Room = { ...room, game: applied.state, phase: command.type === 'newMatch' ? 'playing' : room.phase };
  return passForTheAbsent({
    room: next,
    out: [
      { to: 'everyone', message: { type: 'update', state: applied.state, events: applied.events } },
      ...(command.type === 'newMatch' ? [toldTheTable(next)] : []),
    ],
  });
};

const botRefusal = (room: Room, connection: ConnectionId): RoomRejection =>
  room.host !== connection ? 'host_only' : room.phase === 'playing' ? 'match_under_way' : 'seat_taken';

/** A bot sat down in a free seat, or sent away from it. Null when it may not be. */
const seatBot = (room: Room, connection: ConnectionId, playerId: PlayerId, level: BotLevel | null): RoomStep | null => {
  if (room.host !== connection || room.phase !== 'waiting') return null;
  const seat = room.game.players[playerId];
  if (!seat || isHere(room, playerId)) return null;
  const others = Object.fromEntries(Object.entries(room.bots).filter(([id]) => id !== playerId));
  const game: GameState = { ...room.game, players: { ...room.game.players, [playerId]: { ...seat, name: level ? BOT_NAMES[playerId] ?? 'Bot' : playerId } } };
  const next: Room = { ...room, game, bots: level ? { ...others, [playerId]: level } : others };
  return { room: next, out: [{ to: 'everyone', message: { type: 'update', state: game, events: [{ type: 'introduced', playerId }] } }, toldTheTable(next)] };
};

/** What a bot goes by in each seat. */
export const BOT_NAMES: Readonly<Record<PlayerId, string>> = { Red: 'Rusty', Blue: 'Sasha', Gold: 'Misha', Mint: 'Lesya' };

/**
 * The match put away and every seat laid again. Seats kept for players who
 * never came back are given up, and whoever was watching sits down in them.
 */
const gather = (room: Room): RoomStep => {
  const known = Object.values(room.game.players);
  const read = <T>(pick: (player: PlayerState) => T): Record<PlayerId, T> => Object.fromEntries(known.map((player) => [player.id, pick(player)]));
  const game = createGame({
    players: room.laidFor,
    radius: room.game.match.board.radius,
    rules: room.game.match.rules,
    settings: room.game.settings,
    knives: read((player) => player.knifeId),
    names: read((player) => player.name),
    levels: read((player) => player.level),
  });
  const keys = Object.fromEntries(Object.entries(room.keys).filter(([playerId]) => isHere(room, playerId)));
  const free = room.laidFor.filter((playerId) => !isHere(room, playerId) && !room.bots[playerId]);
  const watching = room.connections.filter((connection) => !seatOf(room, connection));
  const seatedNow = watching.slice(0, free.length).map((connection, i) => [connection, free[i]!] as const);
  const next: Room = { ...room, game, phase: 'waiting', keys, seats: { ...room.seats, ...Object.fromEntries(seatedNow) } };
  return {
    room: next,
    out: [
      { to: 'everyone', message: { type: 'update', state: game, events: [{ type: 'matchStarted' }] } },
      toldTheTable(next),
      ...seatedNow.map(([connection, you]): Outbound => ({
        to: 'one',
        connection,
        message: { type: 'welcome', you, host: next.host === connection, state: game, table: tableOf(next) },
      })),
    ],
  };
};

/**
 * Passes the turn on while it is with someone who is not here, so one lost
 * connection never stops a match. Leaves an empty table be: with nobody there
 * to play, there is nobody to pass to.
 */
const passForTheAbsent = (step: RoomStep): RoomStep => {
  let { room } = step;
  const out = [...step.out];
  const somebody = room.game.match.players.some((playerId) => isHere(room, playerId));
  // A turn can come round to each player at most once before someone here has it.
  for (let i = 0; somebody && room.phase === 'playing' && i < room.game.match.players.length; i++) {
    const playerId = currentPlayer(room.game);
    if (isHere(room, playerId) || room.bots[playerId]) break;
    const passed = applyCommand(room.game, { type: 'passTurn', playerId }, { seed: 0 });
    if (!passed.ok) break;
    room = { ...room, game: passed.state };
    out.push({ to: 'everyone', message: { type: 'update', state: passed.state, events: passed.events } });
  }
  return { room, out };
};

/** Who, of `connections`, an outbound message is for. */
export const recipients = (outbound: Outbound, connections: readonly ConnectionId[]): readonly ConnectionId[] => {
  if (outbound.to === 'one') return connections.includes(outbound.connection) ? [outbound.connection] : [];
  const { except } = outbound;
  return connections.filter((connection) => connection !== except);
};
