import { connect } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, homeSpot, type GameState, type ServerMessage } from '@pocketknives/core';
import { BURST } from './allowance.js';
import { createRoomRegistry, isRoomCode, MAX_SEATS, MIN_SEATS, seatsFor } from './rooms.js';
import { CLOSED, startRoomServer, type RoomServer } from './server.js';

let server: RoomServer | null = null;
afterEach(async () => {
  await server?.close();
  server = null;
});

/** A player's socket, with everything the room has sent it and a way to wait for the next of a kind. */
const join = async (port: number, path: string) => {
  const socket = new WebSocket(`ws://127.0.0.1:${port}${path}`);
  const heard: ServerMessage[] = [];
  const waiting: { type: string; done: (message: ServerMessage) => void }[] = [];
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(String(event.data)) as ServerMessage;
    heard.push(message);
    const at = waiting.findIndex((wait) => wait.type === message.type);
    if (at >= 0) waiting.splice(at, 1)[0]!.done(message);
  });
  const next = <T extends ServerMessage['type']>(type: T) =>
    new Promise<Extract<ServerMessage, { type: T }>>((done) => waiting.push({ type, done: done as (message: ServerMessage) => void }));
  const welcome = await next('welcome');
  return { socket, heard, next, welcome, send: (message: unknown) => socket.send(JSON.stringify(message)) };
};

const closeCode = (port: number, path: string) =>
  new Promise<number>((done) => new WebSocket(`ws://127.0.0.1:${port}${path}`).addEventListener('close', (event) => done(event.code)));

/** A connection made by hand, to send what no browser would: opens `path`, then sends `frame` as it is. Settles once the server hangs up. */
const byHand = (port: number, path: string, frame: readonly number[] = []) =>
  new Promise<void>((done) => {
    const line = connect(port, '127.0.0.1', () =>
      line.write(`GET ${path} HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n`),
    );
    line.once('data', () => (frame.length > 0 ? line.write(Buffer.from(frame)) : line.end()));
    line.on('error', () => {});
    line.on('close', () => done());
  });
/** The start of a frame that breaks the protocol. */
const BAD_FRAME = [0xff, 0xff, 0, 0, 0, 0, 0, 0, 0, 0];
const pause = (milliseconds: number) => new Promise((done) => setTimeout(done, milliseconds));

const throwFor = (state: GameState, playerId: string) => {
  const feet = homeSpot(state.match.board, playerId)!;
  return {
    type: 'throw',
    playerId,
    stance: { feet, facing: Math.atan2(-feet[1], -feet[0]) },
    intent: { aim: 0, pitch: DEFAULT_CONFIG.style.pitch, draw: 0.2, drift: 0 },
  };
};

describe('the room server', () => {
  it('seats two players in one room, and shows each the other’s throw', async () => {
    server = await startRoomServer(0, { keepEmpty: 0 });
    const red = await join(server.port, '/rooms/yard?seats=2');
    const blue = await join(server.port, '/rooms/yard');
    expect([red.welcome.you, red.welcome.host]).toEqual(['Red', true]);
    expect([blue.welcome.you, blue.welcome.host]).toEqual(['Blue', false]);
    expect(blue.welcome.table.phase).toBe('waiting');
    const started = Promise.all([red.next('update'), blue.next('update')]);
    red.send({ type: 'command', id: 0, command: { type: 'newMatch', players: ['Red', 'Blue'] } });
    expect((await started)[1].state.match.players).toEqual(['Red', 'Blue']);

    const seen = Promise.all([red.next('update'), blue.next('update')]);
    red.send({ type: 'command', id: 1, command: throwFor(red.welcome.state, 'Red') });
    const [redSaw, blueSaw] = await seen;
    expect(blueSaw.events[0]!.type).toBe('thrown');
    expect(blueSaw.state).toEqual(redSaw.state);
    expect(blueSaw.state.throws).toHaveLength(1);
  });

  it('turns down a throw for someone else’s seat, and survives rubbish', async () => {
    server = await startRoomServer(0, { keepEmpty: 0 });
    const red = await join(server.port, '/rooms/yard');
    const blue = await join(server.port, '/rooms/yard');
    blue.socket.send('not json at all');
    const refused = blue.next('rejected');
    blue.send({ type: 'command', id: 9, command: throwFor(red.welcome.state, 'Red') });
    expect(await refused).toEqual({ type: 'rejected', id: 9, reason: 'not_yours' });
  });

  it('keeps rooms apart, and forgets one when the last player leaves', async () => {
    server = await startRoomServer(0, { keepEmpty: 0 });
    const here = await join(server.port, '/rooms/yard');
    const there = await join(server.port, '/rooms/alley');
    expect([here.welcome.you, there.welcome.you]).toEqual(['Red', 'Red']);
    expect(server.rooms()).toBe(2);
    const gone = new Promise((done) => there.socket.addEventListener('close', done));
    there.socket.close();
    await gone;
    await expect.poll(() => server!.rooms()).toBe(1);
  });

  it('hands the table on when the host leaves', async () => {
    server = await startRoomServer(0, { keepEmpty: 0 });
    const red = await join(server.port, '/rooms/yard');
    const blue = await join(server.port, '/rooms/yard');
    const promoted = blue.next('host');
    red.socket.close();
    expect(await promoted).toEqual({ type: 'host' });
  });

  it('gives a player who dropped out their seat back, in a match that went on without them', async () => {
    server = await startRoomServer(0);
    const key = 'reds-own-browser-0001';
    const red = await join(server.port, `/rooms/yard?key=${key}`);
    const blue = await join(server.port, '/rooms/yard?key=blues-own-browser-01');
    const started = blue.next('update');
    red.send({ type: 'command', id: 0, command: { type: 'newMatch', players: ['Red', 'Blue'] } });
    await started;
    // Red's turn, and Red's signal goes: Blue is given the turn.
    const passed = blue.next('update');
    red.socket.close();
    expect((await passed).events.at(-1)).toEqual({ type: 'turn', playerId: 'Blue' });
    const back = await join(server.port, `/rooms/yard?key=${key}`);
    expect(back.welcome).toMatchObject({ you: 'Red', host: false, table: { phase: 'playing' } });
  });

  it('closes a socket that names no room', async () => {
    server = await startRoomServer(0, { keepEmpty: 0 });
    expect(await closeCode(server.port, '/somewhere')).toBe(CLOSED.noSuchRoom);
    expect(await closeCode(server.port, '/rooms/Not%20A%20Code')).toBe(CLOSED.noSuchRoom);
  });
});

// Vitest fails the run on an uncaught error, which is what each of these used to be.
describe('one bad connection', () => {
  it('does not bring the server down, whatever address it asks for or rubbish it sends', async () => {
    server = await startRoomServer(0, { keepEmpty: 0 });
    await byHand(server.port, '//');
    await byHand(server.port, '/nowhere', BAD_FRAME);
    await byHand(server.port, '/rooms/yard', BAD_FRAME);
    expect((await join(server.port, '/rooms/yard')).welcome.you).toBe('Red');
  });

  it('is hung up on when it floods, and the others play on', async () => {
    server = await startRoomServer(0, { keepEmpty: 0 });
    const red = await join(server.port, '/rooms/yard');
    const flood = await join(server.port, '/rooms/yard');
    const closed = new Promise<number>((done) => flood.socket.addEventListener('close', (event) => done(event.code)));
    const left = red.next('left');
    for (let i = 0; i < BURST * 2; i++) flood.socket.send('x');
    expect(await closed).toBe(CLOSED.tooFast);
    await left;
    expect(red.heard).toContainEqual({ type: 'left', playerId: 'Blue' });
  });

  it('is told when there is no listening on a port already taken', async () => {
    server = await startRoomServer(0);
    await expect(startRoomServer(server.port)).rejects.toThrow(/EADDRINUSE/);
  });
});

describe('an empty room', () => {
  it('is kept for its whole time from when it last emptied', async () => {
    const registry = createRoomRegistry(() => 1, 200);
    const room = registry.open('yard', 2)!;
    const visit = () => {
      room.connect('a', () => {});
      room.disconnect('a');
      registry.tidy('yard');
    };
    visit();
    await pause(130);
    visit();
    await pause(130);
    expect(registry.count()).toBe(1);
    await pause(130);
    expect(registry.count()).toBe(0);
  });
});

describe('room codes and seats', () => {
  it('takes short lower-case codes, and nothing that needs escaping', () => {
    expect(['yard', 'a-b-3', 'x'.repeat(32)].every(isRoomCode)).toBe(true);
    expect(['', 'ab', 'Yard', 'a b', 'a/b', 'x'.repeat(33)].some(isRoomCode)).toBe(false);
  });

  it('lays a room out for two to four, whatever is asked', () => {
    expect([null, 1, 2, 3, 9, NaN].map(seatsFor)).toEqual([MAX_SEATS, MIN_SEATS, 2, 3, MAX_SEATS, MAX_SEATS]);
  });
});
