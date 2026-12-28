import type { GameState, PlayerId, Presence, RoomRejection, ServerMessage, TableView } from '@pocketknives/core';
import type { RoomSession, SessionUpdate } from './session.js';
import type { Transport } from './transport.js';

/**
 * A game run by a room across the network: the room is the authority, and
 * this session only asks and listens. The same shape as a local session, so
 * nothing above it knows the difference.
 *
 * Resolves once the room has said who this screen is and where the game
 * stands (its `welcome`) — for a late joiner, that is the whole match so far.
 *
 * Effectful: keeps the latest state the room sent, and tells listeners.
 */
export const connectNetSession = (transport: Transport): Promise<RoomSession> =>
  new Promise((resolve) => {
    let state: GameState | null = null;
    let you: PlayerId | null = null;
    let table: TableView | null = null;
    let host = false;
    let nextId = 0;
    const listeners = new Set<(update: SessionUpdate) => void>();
    const refusals = new Set<(reason: RoomRejection) => void>();
    const watchers = new Set<(playerId: PlayerId, presence: Presence | null) => void>();

    /** Something other than the game changed — who sits where, who runs the table: say so, with nothing to play back. */
    const tellOfTheTable = () => listeners.forEach((listener) => listener({ state: state!, events: [] }));

    const session: RoomSession = {
      state: () => state!,
      send: (command) => transport.send({ type: 'command', id: nextId++, command }),
      subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
      onRejected: (listener) => {
        refusals.add(listener);
        return () => refusals.delete(listener);
      },
      controls: () => (you ? [you] : []),
      isHost: () => host,
      presence: {
        publish: (presence, as) => {
          if (you || as) transport.send({ type: 'presence', presence, ...(as === undefined ? {} : { as }) });
        },
        subscribe: (listener) => {
          watchers.add(listener);
          return () => watchers.delete(listener);
        },
      },
      table: () => table,
      seatBot: (playerId, level) => transport.send({ type: 'seatBot', id: nextId++, playerId, level }),
      gather: () => transport.send({ type: 'gather', id: nextId++ }),
    };

    const hear = (message: ServerMessage) => {
      switch (message.type) {
        case 'welcome':
          // The first is the way in; another comes to someone watching who has been given a seat.
          ({ you, host, state, table } = message);
          resolve(session);
          tellOfTheTable();
          return;
        case 'update': {
          state = message.state;
          const update = { state: message.state, events: message.events };
          listeners.forEach((listener) => listener(update));
          return;
        }
        case 'rejected':
          refusals.forEach((listener) => listener(message.reason));
          return;
        case 'presence':
          watchers.forEach((listener) => listener(message.playerId, message.presence));
          return;
        case 'left':
          watchers.forEach((listener) => listener(message.playerId, null));
          return;
        case 'host':
          host = true;
          tellOfTheTable();
          return;
        case 'table':
          table = message.table;
          tellOfTheTable();
          return;
        case 'joined':
          return;
      }
    };
    transport.subscribe(hear);
  });
