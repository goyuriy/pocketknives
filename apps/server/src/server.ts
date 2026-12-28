import { randomInt, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { WebSocketServer, type WebSocket } from 'ws';
import { fullAllowance, spend } from './allowance.js';
import { createRoomRegistry, isPlayerKey, isRoomCode, seatsFor } from './rooms.js';

/** The longest message a player may send, bytes. A throw is a few hundred; a whole tuning a few thousand. */
const MAX_MESSAGE = 16 * 1024;
/** How often every connection is pinged, milliseconds. One that missed the last ping is gone. */
const HEARTBEAT = 30_000;
/** Bytes a connection may leave unread before it is hung up on: many whole matches' worth, so only a dead or stuck one gets there. */
const MOST_UNREAD = 8 * 1024 * 1024;
/** Close codes this server uses, from the range WebSocket leaves to applications. */
export const CLOSED = { noSuchRoom: 4404, tooFast: 4429, broken: 4500, full: 4503 } as const;

export type RoomServer = {
  /** The port it is listening on — the one asked for, or the one the system gave for port 0. */
  readonly port: number;
  readonly rooms: () => number;
  readonly close: () => Promise<void>;
};

/** What a request asks for: `/rooms/<code>?seats=3&key=<the player's own>`. */
const roomOf = (url: string | undefined): { code: string; seats: number; key: string | undefined } | null => {
  const address = `http://room${url ?? '/'}`;
  if (!URL.canParse(address)) return null;
  const { pathname, searchParams } = new URL(address);
  const code = /^\/rooms\/([^/]+)$/.exec(pathname)?.[1];
  if (!code || !isRoomCode(code)) return null;
  const asked = searchParams.get('seats');
  const key = searchParams.get('key');
  return { code, seats: seatsFor(asked === null ? null : Number(asked)), key: key !== null && isPlayerKey(key) ? key : undefined };
};

/**
 * The room server: WebSockets in, the core's rooms behind them.
 *
 * Everything that decides anything is in `@pocketknives/core` — who sits
 * where, who may ask for what, what a throw comes to. This only carries: a
 * socket opened on `/rooms/<code>` joins that room, its text goes to the room,
 * the room's replies go back down the sockets they are for, and closing the
 * socket leaves. The seeds are drawn here, where no player can reach them.
 *
 * A player who gives the same `key` again gets back the seat it was given for.
 *
 * One player can never bring it down for the rest: a connection that breaks the
 * protocol, floods, stops reading or trips over a bug is closed by itself.
 *
 * Effectful: listens on `port` (0 for any free one), keeps the rooms, pings.
 * Rejects if it cannot listen there.
 */
export const startRoomServer = (port: number, options: { readonly keepEmpty?: number } = {}): Promise<RoomServer> =>
  new Promise((resolve, reject) => {
    const registry = createRoomRegistry(() => randomInt(0, 2 ** 32), options.keepEmpty);
    const http = createServer((_request, response) => {
      response.writeHead(200, { 'content-type': 'text/plain' }).end('Pocket Knives rooms\n');
    });
    const sockets = new WebSocketServer({ server: http, maxPayload: MAX_MESSAGE });
    const alive = new WeakSet<WebSocket>();

    sockets.on('connection', (socket, request) => {
      // First of all: a socket with nobody listening for its errors takes the whole process down with it.
      socket.on('error', () => socket.terminate());
      const asked = roomOf(request.url);
      if (!asked) return socket.close(CLOSED.noSuchRoom, 'no such room');
      const room = registry.open(asked.code, asked.seats);
      if (!room) return socket.close(CLOSED.full, 'the server is full');

      const id = randomUUID();
      /** Does something for this connection alone: if it fails, so does the connection, and nothing else. */
      const guarded = (step: () => void) => {
        try {
          step();
        } catch (error) {
          console.error(`Room ${asked.code}:`, error);
          socket.close(CLOSED.broken, 'something went wrong in the room');
        }
      };
      let allowance = fullAllowance(performance.now());
      alive.add(socket);
      socket.on('pong', () => alive.add(socket));
      socket.on('message', (data, isBinary) => {
        const left = spend(allowance, performance.now());
        if (!left) return socket.close(CLOSED.tooFast, 'too many messages');
        allowance = left;
        if (!isBinary) guarded(() => room.receive(id, data.toString()));
      });
      socket.on('close', () => {
        guarded(() => room.disconnect(id));
        registry.tidy(asked.code);
      });
      const deliver = (wire: string) => {
        if (socket.bufferedAmount > MOST_UNREAD) socket.terminate();
        else socket.send(wire);
      };
      guarded(() => room.connect(id, deliver, asked.key));
    });

    // The usual WebSocket heartbeat: a connection that did not answer the last ping is dropped.
    const heartbeat = setInterval(() => {
      for (const socket of sockets.clients) {
        if (!alive.has(socket)) socket.terminate();
        else {
          alive.delete(socket);
          socket.ping();
        }
      }
    }, HEARTBEAT);

    const failed = (error: Error) => {
      clearInterval(heartbeat);
      reject(error);
    };
    sockets.once('error', failed);
    http.listen(port, () => {
      sockets.off('error', failed);
      sockets.on('error', (error) => console.error(error));
      const address = http.address();
      resolve({
        port: typeof address === 'object' && address ? address.port : port,
        rooms: registry.count,
        close: () =>
          new Promise((closed) => {
            clearInterval(heartbeat);
            registry.close();
            for (const socket of sockets.clients) socket.terminate();
            sockets.close(() => http.close(() => closed()));
          }),
      });
    });
  });
