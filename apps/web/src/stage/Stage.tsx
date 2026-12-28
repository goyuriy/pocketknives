import { useEffect, useRef } from 'react';
import type { ThrowIntent } from '@pocketknives/core';
import type { Stance } from '@pocketknives/core';
import type { GameUi } from '../state/useGame.js';
import { colorOf } from '../ui/theme.js';
import { createWalkDevices } from '../input/devices.js';
import { combineWalks, STANDING_STILL, type WalkInput } from '../input/walk.js';
import { combineTurns } from '../input/turn.js';
import { createImpactSound, type ImpactSound } from '../audio/impactSound.js';
import { createStage } from './engine/createStage.js';
import { createDirector } from './director.js';
import type { HandInput, StageSnapshot } from './snapshot.js';
import { useThrowControls, STICK_REACH } from './useThrowControls.js';
import type { Comfort } from '../state/useComfort.js';
import { useGamepadThrow } from './useGamepadThrow.js';
import { useCues } from './useCues.js';
import { usePublishPresence } from './usePublishPresence.js';

/** Whose go it is — or, once it is all over, whoever won. */
const shownPlayer = (game: GameUi) => (game.over ? game.winner! : game.currentPlayer);

const snapshotOf = (game: GameUi, comfort: Comfort): StageSnapshot => ({
  comfort,
  board: game.board,
  fields: game.fields,
  players: game.players,
  alive: game.alive,
  playing: game.playing,
  lastAttempt: game.lastAttempt,
  swinging: game.draw !== null,
  playerId: shownPlayer(game),
  yourTurn: game.yourTurn && !game.over,
  celebrating: game.over,
  reach: game.reach,
  showReach: game.showReach && !game.over,
  cameraView: game.cameraView,
  thrown: game.thrown,
  config: game.config,
  knife: game.config.knife,
  hands: game.knife.hands,
  playerColor: colorOf(shownPlayer(game)),
  arenaRadius: game.board.radius,
  stand: game.rules.stand,
});

/**
 * The 3D stage, and the surface the player plays on.
 *
 * The engine is created once and left alone by React: it reads the latest
 * snapshot every frame, so a re-render never rebuilds the scene. Everything the
 * player does with their hands — walking, looking, throwing — comes through
 * `useThrowControls` (mouse and touch), `useGamepadThrow` (the right stick) and
 * the walking devices, into refs the stage reads each frame.
 */
export const Stage = ({ game, comfort }: { game: GameUi; comfort: Comfort }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const snapshot = useRef(snapshotOf(game, comfort));
  const sound = useRef<ImpactSound | null>(null);
  const hand = useRef<HandInput>({ aim: 0, pitch: game.config.gesture.restingPitch, draw: null });
  // Placed by the stage on the thrower's own ground once it has a board to read.
  const stance = useRef<Stance>({ feet: [0, 0], facing: 0 });
  // Where the others are: read live, since they move far more often than React renders.
  const whereabouts = useRef(game.whereabouts);
  whereabouts.current = game.whereabouts;
  const touchWalk = useRef<WalkInput>(STANDING_STILL);
  usePublishPresence(game.session.presence, stance, hand, game.canThrow);

  useEffect(() => {
    snapshot.current = snapshotOf(game, comfort);
  });

  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    const stage = createStage(target, { gravity: snapshot.current.config.flight.gravity });
    const impacts = createImpactSound();
    const devices = createWalkDevices();
    sound.current = impacts;
    const director = createDirector(stage, {
      read: () => snapshot.current,
      hand: () => hand.current,
      walk: () => combineWalks(devices.read(), touchWalk.current),
      turn: () => combineTurns(devices.turn(), hand.current.turn ?? 0),
      stance,
      whereabouts: (playerId) => whereabouts.current(playerId),
      sound: impacts,
    });
    stage.physics.catch((error: unknown) => console.error(error));
    // A handle for poking at the live scene from the browser console.
    if (import.meta.env.DEV) (window as unknown as { __stage: unknown }).__stage = stage;
    return () => {
      director.dispose();
      devices.dispose();
      stage.dispose();
      impacts.dispose();
      sound.current = null;
    };
  }, []);

  // A handle for scripts and the console: the session, and a throw from where
  // the thrower stands through the same release the controls use. What the
  // screenshot script drives; nothing in the game reads it.
  useEffect(() => {
    (window as unknown as { pocketknives: unknown }).pocketknives = {
      session: game.session,
      throw: (intent: ThrowIntent) => game.release(intent, stance.current),
    };
  });

  const { handlers, stick, looking, lockRefused, paused } = useThrowControls({ game, canvas, stance, hand, touchWalk, sound });
  useGamepadThrow({ game, stance, hand });
  useCues(game, sound, comfort.volume);
  const desktop = typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches;

  return (
    <div className="stage" {...handlers}>
      <canvas ref={canvas} />
      {stick && (
        <div className="walk-stick" style={{ left: stick.origin[0], top: stick.origin[1], width: STICK_REACH * 2, height: STICK_REACH * 2 }}>
          <div
            className="walk-stick-knob"
            style={{ transform: `translate(${stick.knob[0] - stick.origin[0]}px, ${stick.knob[1] - stick.origin[1]}px)` }}
          />
        </div>
      )}
      {desktop && !looking && game.canThrow && (
        <div className={lockRefused ? 'look-hint aside' : 'look-hint'}>
          {lockRefused ? (
            'The mouse aims. Hold it at the edge of the screen, or Q and E, to turn. WASD to walk'
          ) : (
            <>
              <strong>{paused ? 'Click to carry on' : 'Click to look around'}</strong>
              WASD to walk, Esc to get the mouse back
            </>
          )}
        </div>
      )}
    </div>
  );
};
