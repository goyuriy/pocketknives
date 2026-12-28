import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  currentPlayer,
  DEFAULT_CONFIG,
  fieldOutlines,
  knifeById,
  matchWinner,
  rulesFor,
  skillLevel,
  survivors,
  throwConfigFor,
  type BotLevel,
  type PlayerId,
  type RoomRejection,
  type Stance,
  type Stand,
  type ThrowConfig,
  type ThrowIntent,
} from '@pocketknives/core';
import { PLAYER_NAMES } from '../ui/theme.js';
import type { Session } from '../session/session.js';
import { shownBoard, shownThrow } from '../playback/throwPlayback.js';
import { attemptOf, knivesOut } from '../playback/attempts.js';
import { usePlayback } from './usePlayback.js';
import { useBots } from './useBots.js';
import { usePreferences } from './usePreferences.js';
import { useWhereabouts } from './useWhereabouts.js';

const NO_BOTS: Readonly<Record<PlayerId, BotLevel>> = {};

export type GameOptions = {
  /** The bots this screen plays, and how well. */
  readonly bots?: Readonly<Record<PlayerId, BotLevel>>;
  /** Nobody may play just now: a menu is up, or the screen is changing hands. */
  readonly held?: boolean;
  /** On a screen that is handed round, who has it; null when nobody has said yet. Left out, everybody here can play at any time. */
  readonly holder?: PlayerId | null;
};

/**
 * The game as this screen sees it — the glue between the session and React.
 *
 * It decides nothing. The game lives behind the session; this reads it, sends
 * the player's commands to it, and turns what comes back into what to show:
 * a thrown knife starts a playback (`usePlayback`), the playback decides which
 * throw, which board and whose turn are on screen, and the rest is this
 * device's own choices (`usePreferences`).
 */
export const useGame = (session: Session, { bots = NO_BOTS, held = false, holder }: GameOptions = {}) => {
  const subscribe = useCallback((onChange: () => void) => session.subscribe(() => onChange()), [session]);
  const state = useSyncExternalStore(subscribe, session.state);
  const table = useSyncExternalStore(subscribe, session.table);

  const preferences = usePreferences();
  const { playing, stopPlaying } = usePlayback(session, preferences.playbackScale);

  const now = performance.now();
  const phase = shownThrow(playing, now);
  // While a throw is shown it is still the thrower's go on screen, whatever
  // the game has moved on to.
  const thrower: PlayerId = phase.kind === 'ready' ? currentPlayer(state) : phase.attempt.playerId;
  // Whether this screen may start a throw now: nothing is being shown, and the
  // player whose go it is plays here. Every control asks this one question.
  const here = session.controls().includes(thrower);
  const winner = useMemo(() => matchWinner(state), [state]);
  const over = winner !== null && phase.kind === 'ready';
  // Somebody else's go to pick the screen up — once the throw before has been seen.
  const waitingFor = holder !== undefined && phase.kind === 'ready' && winner === null && holder !== thrower ? thrower : null;
  const yourTurn = here && !held && waitingFor === null;
  const canThrow = phase.kind === 'ready' && yourTurn && winner === null;
  const { whereabouts, hear } = useWhereabouts(session);
  useBots(session, bots, phase.kind === 'ready' && !held, hear);
  const board = shownBoard(playing, now, state.match.board);

  // How far the arm is drawn while the button is down; null when it is not.
  // Only for the HUD — the stage reads the hand directly, far more often.
  const [draw, setDraw] = useState<number | null>(null);
  // The angle the hand is set to throw at, for the HUD. Rounded to a whole
  // degree on the way in, so sweeping the pointer re-renders only when the
  // number shown would actually change.
  const [pitch, setPitchExactly] = useState(DEFAULT_CONFIG.gesture.restingPitch);
  const setPitch = useCallback(
    (radians: number) => setPitchExactly(Math.round((radians * 180) / Math.PI) * (Math.PI / 180)),
    [],
  );

  const config = useMemo<ThrowConfig>(() => throwConfigFor(state, thrower), [state, thrower]);
  const knifeId = state.players[thrower]?.knifeId ?? 'thrower';
  const alive = useMemo(
    () => survivors(board, state.match.rules, state.match.players),
    [board, state.match.rules, state.match.players],
  );
  const fields = useMemo(
    () => fieldOutlines(board, state.match.rules.minSharedBorder, board.radius * 1e-6),
    [board, state.match.rules.minSharedBorder],
  );
  const thrown = useMemo(() => knivesOut(state.throws), [state.throws]);
  const last = state.throws.at(-1);

  /**
   * Lets go: sends the throw to the game. Takes the intent and the stance as
   * arguments rather than from state — a whole push can land inside one frame,
   * and the player walks every frame, so React's copy would be where they were.
   */
  const release = useCallback(
    (intent: ThrowIntent, stance: Stance) => {
      setDraw(null);
      if (!canThrow) return;
      session.send({ type: 'throw', playerId: thrower, stance, intent });
    },
    [session, canThrow, thrower],
  );

  // The last command of this screen's that the game turned down, and why —
  // from a room this can arrive a moment after the command went.
  const [refusal, setRefusal] = useState<RoomRejection | null>(null);
  useEffect(() => session.onRejected(setRefusal), [session]);
  useEffect(() => setRefusal(null), [state]);

  return {
    session,
    state,
    /** The room's table; null when the game is this browser's own. */
    table,
    /** Whether the player whose go it is plays at this screen, whether or not they may throw this instant. */
    here,
    /** Who has won, the moment it is decided — which is before the last throw has been shown. */
    winner,
    /** The match is won and the winning throw has been seen: time for the results. */
    over,
    /** Who the screen has to be handed to before the match goes on; null when it is in the right hands. */
    waitingFor,
    whereabouts,
    nameOf: (playerId: PlayerId) => state.players[playerId]?.name ?? playerId,
    /** Whether the player on show is this screen's to walk and turn: their go, played here, with nothing held up. */
    yourTurn,
    /** Whether a throw may start from this screen now: nothing is being shown, and it is the go of a player here. */
    canThrow,
    /** Whether this screen runs the table: a new match, the sandbox's settings, handing the turn. */
    isHost: session.isHost(),
    refusal,
    /** The board on screen, which lags the game's by the playback. */
    board,
    players: state.match.players,
    rules: state.match.rules,
    /** How far from their ground the thrower can reach to draw the line: the rules' reach, lengthened by their Long hands. */
    reach: rulesFor(state, thrower).reach,
    /** The thrower's level of Long hands, 0 to 5. */
    longHands: skillLevel(state, thrower, 'longHands'),
    setLongHands: (level: number) => session.send({ type: 'setSkill', playerId: thrower, skill: 'longHands', level }),
    phase,
    playing,
    currentPlayer: thrower,
    lastAttempt: last ? attemptOf(last) : null,
    thrown,
    alive,
    fields,
    config,
    knife: knifeById(knifeId),
    knifeId,
    characterLevel: state.players[thrower]?.level ?? 1,
    draw,
    setDraw,
    pitch,
    setPitch,
    release,
    playerCount: state.match.players.length,
    /** A clean circle for `count` players, laid out anew where `shape` says so. */
    reset: (count: number, shape: { readonly radius?: number; readonly stand?: Stand } = {}) => {
      stopPlaying();
      session.send({ type: 'newMatch', players: PLAYER_NAMES.slice(0, count), ...shape });
    },
    selectPlayer: (index: number) => {
      stopPlaying();
      session.send({ type: 'giveTurn', playerId: state.match.players[index % state.match.players.length]! });
    },
    setKnifeId: (id: string) => session.send({ type: 'chooseKnife', playerId: thrower, knifeId: id }),
    setTuning: (tuned: ThrowConfig) => session.send({ type: 'configure', settings: { throw: tuned } }),
    stayOnPlayer: !state.settings.passTurns,
    setStayOnPlayer: (stay: boolean) => session.send({ type: 'configure', settings: { passTurns: !stay } }),
    ...preferences,
  };
};

export type GameUi = ReturnType<typeof useGame>;
