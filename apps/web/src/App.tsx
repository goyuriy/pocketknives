import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { type BotLevel, type PlayerId } from '@pocketknives/core';
import { GameScreen } from './GameScreen.js';
import { FIRST_PLAN, FIRST_SHAPE, matchFor, nextOrder, practiceGame, type MatchPlan, type MatchShape, type PlannedMatch } from './match/matchPlan.js';
import { levelOf } from './profile/profile.js';
import { useProfile } from './profile/useProfile.js';
import { LOBBY, type Route } from './route.js';
import { createLocalSession, type RoomSession, type Session } from './session/session.js';
import { useRoom } from './state/useRoom.js';
import { useRoute } from './state/useRoute.js';
import { Lobby } from './ui/lobby/Lobby.js';
import { MatchSetup } from './ui/lobby/MatchSetup.js';
import { RoomTable } from './ui/lobby/RoomTable.js';
import { Sheet } from './ui/parts/Sheet.js';

type LocalMatch = PlannedMatch & { readonly kind: MatchPlan['kind']; readonly session: Session };

const NO_BOTS: Readonly<Record<PlayerId, BotLevel>> = {};

/** The room's game and table as they stand, kept up to date. */
const useTableOf = (session: RoomSession | null) => {
  const subscribe = useCallback((changed: () => void) => session?.subscribe(changed) ?? (() => {}), [session]);
  const table = useSyncExternalStore(subscribe, () => session?.table() ?? null);
  const state = useSyncExternalStore(subscribe, () => session?.state() ?? null);
  return { table, state };
};

/**
 * The whole game: which screen is up, and what leads to which.
 *
 * The lobby stays behind everything up to a match — setting one up, waiting
 * at a room's table — as boards laid over the same yard. A match, wherever it
 * is played, is always `GameScreen` on a `Session`.
 */
export const App = () => {
  const [route, go] = useRoute();
  const profileState = useProfile();
  const { profile } = profileState;
  const [plan, setPlan] = useState<MatchPlan>(FIRST_PLAN);
  const [match, setMatch] = useState<LocalMatch | null>(null);
  const [onlineShape, setOnlineShape] = useState<MatchShape>({ ...FIRST_SHAPE, rounds: 8 });
  const { connection, tryAgain } = useRoom(route.at === 'room' ? route.code : null);
  const room = connection && connection.kind !== 'lost' ? connection.session : null;
  const { table, state: roomState } = useTableOf(room);

  // The way back out of a match, by any road, leaves it behind.
  useEffect(() => {
    if (route.at !== 'play') setMatch(null);
  }, [route]);

  const self = { name: profile.name || 'You', level: levelOf(profile).level, knifeId: profile.knifeId };
  const practice = useMemo(() => (route.at === 'practice' ? createLocalSession(practiceGame(self)) : null), [route.at]);

  const start = (chosen: MatchPlan) => {
    const planned = matchFor(chosen, self);
    setMatch({ ...planned, kind: chosen.kind, session: createLocalSession(planned.game, undefined, planned.people) });
  };
  const again = ({ session, bots }: LocalMatch) => {
    // The character may have grown since the match was set up, and the bots' reach grows with it.
    const { players } = session.state().match;
    if (Object.keys(bots).length > 0) session.send({ type: 'introduce', playerId: 'Red', name: self.name, level: self.level });
    session.send({ type: 'newMatch', players: nextOrder(players) });
  };
  const leave = () => go(LOBBY);

  if (practice) return <GameScreen kind="practice" session={practice} bots={NO_BOTS} profile={profileState} onAgain={null} onTable={null} onLeave={leave} />;
  if (match) {
    return <GameScreen kind={match.kind} session={match.session} bots={match.bots} profile={profileState} onAgain={() => again(match)} onTable={null} onLeave={leave} />;
  }
  if (room && table?.phase === 'playing' && roomState) {
    const hosting = room.isHost();
    // A match can only start with players who are here; a seat kept for someone who dropped out does not count.
    const present = table.seats.filter((seat) => seat.by !== 'away').map((seat) => seat.playerId);
    const nextUp = nextOrder(roomState.match.players.filter((id) => present.includes(id)));
    return (
      <GameScreen
        kind="room"
        session={room}
        bots={hosting ? table.bots : NO_BOTS}
        profile={profileState}
        onAgain={hosting && nextUp.length > 1 ? () => room.send({ type: 'newMatch', players: nextUp }) : null}
        onTable={hosting ? room.gather : null}
        onLeave={leave}
        offline={connection?.kind === 'joining'}
      />
    );
  }

  const sheetFor = (at: Route) => {
    if (at.at === 'play') {
      const chosen = { ...plan, kind: at.kind };
      return <MatchSetup plan={chosen} onPlan={setPlan} profile={profileState} onStart={() => start(chosen)} onBack={leave} />;
    }
    if (at.at !== 'room') return null;
    if (room && table && roomState) {
      return (
        <RoomTable code={at.code} session={room} state={roomState} table={table} profile={profileState} shape={onlineShape} onShape={(changed) => setOnlineShape((before) => ({ ...before, ...changed }))} onBack={leave} />
      );
    }
    return connection?.kind === 'lost' ? (
      <Sheet
        title="Can’t get to the room"
        onBack={leave}
        foot={
          <button type="button" className="primary" onClick={tryAgain}>
            Try again
          </button>
        }
      >
        <p>Room {at.code} did not answer: {connection.reason}.</p>
      </Sheet>
    ) : (
      <Sheet title={`Room ${at.code}`} onBack={leave}>
        <p>Knocking…</p>
      </Sheet>
    );
  };
  return <Lobby profile={profileState} sheet={sheetFor(route)} onGo={go} {...(room?.controls()[0] ? { playerId: room.controls()[0]! } : {})} />;
};
