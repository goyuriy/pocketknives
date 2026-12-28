import { useEffect, useRef, useState } from 'react';
import { DEFAULT_CONFIG, knifeById, type PlayerId } from '@pocketknives/core';
import { createImpactSound, type ImpactSound } from '../audio/impactSound.js';
import { useComfort } from '../state/useComfort.js';
import { createStage } from './engine/createStage.js';
import { createLobbyDirector, type LobbySnapshot } from './lobbyDirector.js';
import { LOBBY_THROW, lobbyCamera, SIGN, SIGN_SPOTS } from './math/lobbyScene.js';
import { boxOnScreen, type ScreenBox } from './math/screenBox.js';

export type Destination = { readonly id: string; readonly title: string; readonly line: string; readonly color: string };

/** Where the boards are on a screen of this size, for the buttons laid over them. */
const boxesFor = (width: number, height: number): readonly ScreenBox[] => {
  const camera = lobbyCamera(width / Math.max(1, height), 0);
  return SIGN_SPOTS.map(([x, y, z]) => boxOnScreen(camera, [x - SIGN.width / 2, y, z - SIGN.height / 2], [x + SIGN.width / 2, y, z + SIGN.height / 2], width, height));
};

/**
 * The lobby's yard, with a board to throw at for everywhere there is to go.
 *
 * Each board has a real button laid over it, so choosing one works by mouse,
 * finger, keyboard and screen reader alike; the knife is what it looks like.
 * `onArrive` is called once the knife has hit.
 */
export const LobbyStage = ({
  destinations,
  playerId,
  knifeId,
  busy,
  onArrive,
}: {
  destinations: readonly Destination[];
  playerId: PlayerId;
  knifeId: string;
  /** Something is laid over the yard: the boards are not to be thrown at. */
  busy: boolean;
  onArrive: (id: string) => void;
}) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const sound = useRef<ImpactSound | null>(null);
  const [pointedAt, setPointedAt] = useState<number | null>(null);
  const [thrown, setThrown] = useState<LobbySnapshot['thrown']>(null);
  const [boxes, setBoxes] = useState<readonly ScreenBox[]>([]);
  const { comfort } = useComfort();
  const volume = useRef(comfort.volume);
  const knife = knifeById(knifeId);
  const snapshot = useRef<LobbySnapshot>(null!);
  snapshot.current = { playerId, knife: knife.spec, hands: knife.hands, pointedAt, thrown };

  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    const stage = createStage(target, { gravity: DEFAULT_CONFIG.flight.gravity });
    const impacts = createImpactSound();
    impacts.setVolume(volume.current);
    sound.current = impacts;
    const director = createLobbyDirector(stage, { read: () => snapshot.current, signs: destinations, sound: impacts });
    stage.physics.catch((error: unknown) => console.error(error));
    const place = () => setBoxes(boxesFor(target.clientWidth, target.clientHeight));
    const observer = new ResizeObserver(place);
    observer.observe(target);
    return () => {
      observer.disconnect();
      director.dispose();
      stage.dispose();
      impacts.dispose();
    };
  }, [destinations]);

  useEffect(() => {
    if (!thrown) return;
    const arriving = window.setTimeout(() => onArrive(destinations[thrown.sign]!.id), LOBBY_THROW * 1000);
    return () => window.clearTimeout(arriving);
  }, [thrown, destinations, onArrive]);

  // Back at the boards: the knife is back in the hand.
  useEffect(() => {
    if (!busy) setThrown(null);
  }, [busy]);

  const choose = (sign: number) => {
    if (thrown) return;
    sound.current?.unlock();
    setThrown({ at: performance.now(), sign });
  };

  return (
    <div className="stage">
      <canvas ref={canvas} />
      {!busy && boxes.map((box, i) => (
        <button
          key={destinations[i]!.id}
          type="button"
          className="sign-button"
          style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
          onPointerEnter={() => setPointedAt(i)}
          onPointerLeave={() => setPointedAt(null)}
          onFocus={() => setPointedAt(i)}
          onBlur={() => setPointedAt(null)}
          onClick={() => choose(i)}
        >
          <span className="sr-only">{`${destinations[i]!.title}: ${destinations[i]!.line}`}</span>
        </button>
      ))}
    </div>
  );
};
