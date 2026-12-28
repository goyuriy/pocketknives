import { describe, expect, it } from 'vitest';
import type { PlayerId } from '../types.js';
import { homeSpot } from '../rules/standing.js';
import { DEFAULT_CONFIG } from '../throw/config.js';
import type { Command } from '../game/commands.js';
import { createGame, currentPlayer, type GameState } from '../game/state.js';
import type { ClientMessage } from './protocol.js';
import { createRoom, joinRoom, leaveRoom, receive, recipients, seatOf, tableOf, type Room, type RoomStep } from './room.js';

const game = createGame({ players: ['Red', 'Blue'] });

const throwFor = (state: GameState, playerId: PlayerId): Command => {
  const feet = homeSpot(state.match.board, playerId)!;
  return {
    type: 'throw',
    playerId,
    stance: { feet, facing: Math.atan2(-feet[1], -feet[0]) },
    intent: { aim: 0, pitch: DEFAULT_CONFIG.style.pitch, draw: 0.2, drift: 0 },
  };
};
const command = (id: number, asked: Command): ClientMessage => ({ type: 'command', id, command: asked });

/** Joins everyone in order, keeping only the room. */
const seated = (...connections: string[]): Room =>
  connections.reduce((room, connection) => joinRoom(room, connection).room, createRoom(game));

describe('a room', () => {
  it('seats players in turn order, the first as host, and then lets people watch', () => {
    const first = joinRoom(createRoom(game), 'a');
    const alone = { phase: 'playing', seats: [{ playerId: 'Red', by: 'person' }], host: 'Red', bots: {} };
    expect(first.out).toEqual([
      { to: 'one', connection: 'a', message: { type: 'welcome', you: 'Red', host: true, state: game, table: alone } },
      { to: 'everyone', except: 'a', message: { type: 'joined', playerId: 'Red' } },
      { to: 'everyone', except: 'a', message: { type: 'table', table: alone } },
    ]);
    const both = { ...alone, seats: [...alone.seats, { playerId: 'Blue', by: 'person' }] };
    const second = joinRoom(first.room, 'b');
    expect(second.out).toEqual([
      { to: 'one', connection: 'b', message: { type: 'welcome', you: 'Blue', host: false, state: game, table: both } },
      { to: 'everyone', except: 'b', message: { type: 'joined', playerId: 'Blue' } },
      { to: 'everyone', except: 'b', message: { type: 'table', table: both } },
    ]);
    const third = joinRoom(second.room, 'c');
    expect(third.out).toEqual([{ to: 'one', connection: 'c', message: { type: 'welcome', you: null, host: false, state: game, table: both } }]);
  });

  it('applies a player’s throw with the room’s seed, and tells everyone', () => {
    const room = seated('a', 'b');
    const step = receive(room, 'a', command(1, throwFor(game, 'Red')), 99);
    expect(step.room.game.throws[0]!.seed).toBe(99);
    expect(currentPlayer(step.room.game)).toBe('Blue');
    expect(step.out).toHaveLength(1);
    expect(step.out[0]).toMatchObject({ to: 'everyone', message: { type: 'update', state: step.room.game } });
  });

  it('lets nobody act for someone else, or play from the stands', () => {
    const room = seated('a', 'b', 'c');
    const refused = (step: RoomStep) => step.out[0]!.message;
    expect(refused(receive(room, 'b', command(7, throwFor(game, 'Red')), 1))).toEqual({ type: 'rejected', id: 7, reason: 'not_yours' });
    expect(refused(receive(room, 'c', command(8, throwFor(game, 'Red')), 1))).toEqual({ type: 'rejected', id: 8, reason: 'not_seated' });
    // Blue's own throw, out of turn: the game's reason, not the room's.
    expect(refused(receive(room, 'b', command(9, throwFor(game, 'Blue')), 1))).toEqual({ type: 'rejected', id: 9, reason: 'not_your_turn' });
  });

  it('keeps running the table to the host', () => {
    const room = seated('a', 'b');
    const again = command(3, { type: 'newMatch', players: ['Red', 'Blue'] });
    expect(receive(room, 'b', again, 1).out[0]!.message).toEqual({ type: 'rejected', id: 3, reason: 'host_only' });
    expect(receive(room, 'a', again, 1).out[0]!.message).toMatchObject({ type: 'update' });
  });

  it('passes presence on to everyone else, under the sender’s own seat', () => {
    const room = seated('a', 'b', 'c');
    const presence = { stance: { feet: [0, 0] as const, facing: 0 }, aim: 0.2, pitch: 0, draw: 0.5 };
    expect(receive(room, 'b', { type: 'presence', presence }, 1).out).toEqual([
      { to: 'everyone', except: 'b', message: { type: 'presence', playerId: 'Blue', presence } },
    ]);
    expect(receive(room, 'c', { type: 'presence', presence }, 1).out).toEqual([]);
  });

  it('frees a seat for the next to come, and hands the table on when the host goes', () => {
    const room = seated('a', 'b', 'c');
    const gone = leaveRoom(room, 'a');
    expect(gone.room.host).toBe('b');
    expect(gone.out.slice(0, 2)).toEqual([
      { to: 'everyone', message: { type: 'left', playerId: 'Red' } },
      { to: 'one', connection: 'b', message: { type: 'host' } },
    ]);
    const back = joinRoom(gone.room, 'd');
    expect(back.out[0]!.message).toMatchObject({ type: 'welcome', you: 'Red', host: false });
  });

  it('ignores anyone it has not seated', () => {
    const room = seated('a');
    expect(receive(room, 'stranger', command(1, throwFor(game, 'Red')), 1)).toEqual({ room, out: [] });
    expect(leaveRoom(room, 'stranger')).toEqual({ room, out: [] });
  });
});

describe('recipients', () => {
  it('sends to one, to everyone, or to everyone but one — and never to someone not here', () => {
    const here = ['a', 'b', 'c'];
    const message = { type: 'host' } as const;
    expect(recipients({ to: 'one', connection: 'b', message }, here)).toEqual(['b']);
    expect(recipients({ to: 'one', connection: 'z', message }, here)).toEqual([]);
    expect(recipients({ to: 'everyone', message }, here)).toEqual(here);
    expect(recipients({ to: 'everyone', except: 'a', message }, here)).toEqual(['b', 'c']);
  });
});

describe('the game over the wire', () => {
  it('arrives exactly as it was sent, throws and all', () => {
    let state = game;
    for (const seed of [3, 4, 5]) {
      const step = receive({ ...seated('a', 'b'), game: state }, currentPlayer(state) === 'Red' ? 'a' : 'b', command(seed, throwFor(state, currentPlayer(state))), seed);
      state = step.room.game;
    }
    expect(state.throws).toHaveLength(3);
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });
});

describe('a table gathering players', () => {
  const four = createGame({ players: ['Red', 'Blue', 'Gold', 'Mint'] });
  const waiting = (...connections: string[]): Room =>
    connections.reduce((room, connection) => joinRoom(room, connection, `key-${connection}`).room, createRoom(four, 'waiting'));
  const start = (room: Room, ...players: string[]) => receive(room, 'a', command(1, { type: 'newMatch', players, rounds: 6 }), 1);
  const reason = (step: RoomStep) => (step.out[0]!.message as { reason?: string }).reason;

  it('takes no throws until the host starts, and starts only with seats someone is in', () => {
    const room = waiting('a', 'b');
    expect(reason(receive(room, 'a', command(1, throwFor(four, 'Red')), 1))).toBe('not_started');
    expect(reason(start(room, 'Red', 'Gold'))).toBe('empty_seat');
    expect(reason(receive(room, 'b', command(1, { type: 'newMatch', players: ['Red', 'Blue'] }), 1))).toBe('host_only');
    const started = start(room, 'Red', 'Blue');
    expect(started.room.phase).toBe('playing');
    expect(started.room.game.match.players).toEqual(['Red', 'Blue']);
    expect(started.room.game.settings.rounds).toBe(6);
    expect(started.out.map((o) => o.message.type)).toEqual(['update', 'table']);
  });

  it('sits bots down for the host alone, whose screen then plays them', () => {
    const room = waiting('a', 'b');
    const seatBot = (from: string, playerId: string) => receive(room, from, { type: 'seatBot', id: 2, playerId, level: 'rookie' }, 1);
    expect(reason(seatBot('b', 'Gold'))).toBe('host_only');
    expect(reason(seatBot('a', 'Blue'))).toBe('seat_taken');
    const withBot = seatBot('a', 'Gold').room;
    expect(tableOf(withBot).seats).toContainEqual({ playerId: 'Gold', by: 'bot' });
    // Nobody can join into its seat, and only the host may act for it.
    expect(seatOf(joinRoom(withBot, 'c').room, 'c')).toBe('Mint');
    const playing = start(withBot, 'Gold', 'Red').room;
    expect(reason(receive(playing, 'b', command(1, throwFor(playing.game, 'Gold')), 1))).toBe('not_yours');
    expect(receive(playing, 'a', command(1, throwFor(playing.game, 'Gold')), 1).room.game.throws).toHaveLength(1);
    const presence = { stance: { feet: [0, 0] as const, facing: 0 }, aim: 0, pitch: 0, draw: null };
    expect(receive(playing, 'a', { type: 'presence', presence, as: 'Gold' }, 1).out).toHaveLength(1);
    expect(receive(playing, 'b', { type: 'presence', presence, as: 'Gold' }, 1).out).toHaveLength(0);
    expect(receive(playing, 'a', { type: 'presence', presence, as: 'Blue' }, 1).out).toHaveLength(0);
  });

  it('plays on without a player who drops out, and gives them their seat back', () => {
    const playing = start(waiting('a', 'b', 'c'), 'Red', 'Blue', 'Gold').room;
    // Red's turn, and Red goes: it passes on by itself.
    const gone = leaveRoom(playing, 'a');
    expect(currentPlayer(gone.room.game)).toBe('Blue');
    expect(tableOf(gone.room).seats).toContainEqual({ playerId: 'Red', by: 'away' });
    // A stranger does not get the seat; Red's own browser does, no longer as host.
    expect(seatOf(joinRoom(gone.room, 'd', 'key-d').room, 'd')).toBeNull();
    const back = joinRoom(gone.room, 'a2', 'key-a').room;
    expect(seatOf(back, 'a2')).toBe('Red');
    expect(back.host).toBe('b');
  });

  it('plays on when everyone drops at once and only one comes back', () => {
    const playing = start(waiting('a', 'b'), 'Red', 'Blue').room;
    const empty = leaveRoom(leaveRoom(playing, 'b').room, 'a').room;
    expect(currentPlayer(empty.game)).toBe('Red');
    const back = joinRoom(empty, 'b2', 'key-b');
    expect(currentPlayer(back.room.game)).toBe('Blue');
    expect(back.out.map(({ message }) => message.type)).toEqual(['welcome', 'joined', 'table', 'update']);
  });

  it('hands the table to a player before someone only watching', () => {
    const playing = start(waiting('a', 'b'), 'Red', 'Blue').room;
    const watched = joinRoom(leaveRoom(playing, 'b').room, 'watching', 'key-w').room;
    const back = joinRoom(watched, 'b2', 'key-b').room;
    expect(leaveRoom(back, 'a').room.host).toBe('b2');
  });

  it('gives a player back before their old line was missed the same seat, and the table with it', () => {
    const room = createRoom(four, 'waiting');
    const first = joinRoom(joinRoom(room, 'a', 'key-a').room, 'b', 'key-b').room;
    const { room: back } = joinRoom(first, 'a2', 'key-a');
    expect(seatOf(back, 'a2')).toBe(seatOf(first, 'a'));
    expect(seatOf(back, 'a')).toBeNull();
    expect(back.host).toBe('a2');
    // The old line dropping at last changes nothing.
    const later = leaveRoom(back, 'a').room;
    expect([seatOf(later, 'a2'), later.host]).toEqual([seatOf(first, 'a'), 'a2']);
  });

  it('gathers everyone back after a match, and seats whoever was watching', () => {
    const playing = start(waiting('a', 'b'), 'Red', 'Blue').room;
    const watched = joinRoom(playing, 'c', 'key-c').room;
    expect(seatOf(watched, 'c')).toBeNull();
    expect(reason(receive(watched, 'b', { type: 'gather', id: 3 }, 1))).toBe('host_only');
    const gathered = receive(watched, 'a', { type: 'gather', id: 3 }, 1);
    expect(gathered.room.phase).toBe('waiting');
    expect(gathered.room.game.match.players).toEqual(['Red', 'Blue', 'Gold', 'Mint']);
    expect(seatOf(gathered.room, 'c')).toBe('Gold');
    expect(gathered.out.at(-1)).toMatchObject({ to: 'one', connection: 'c', message: { type: 'welcome', you: 'Gold' } });
  });
});
