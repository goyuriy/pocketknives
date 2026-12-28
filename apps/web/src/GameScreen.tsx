import { useState } from 'react';
import type { BotLevel, PlayerId } from '@pocketknives/core';
import type { ProfileState } from './profile/useProfile.js';
import type { Session } from './session/session.js';
import { Stage } from './stage/Stage.js';
import { useComfort } from './state/useComfort.js';
import { useGame } from './state/useGame.js';
import { useMatchReward } from './state/useMatchReward.js';
import { DrawMeter } from './ui/DrawMeter.js';
import { Coach } from './ui/match/Coach.js';
import { HandOver } from './ui/match/HandOver.js';
import { PauseMenu } from './ui/match/PauseMenu.js';
import { Results } from './ui/match/Results.js';
import { Standings } from './ui/match/Standings.js';
import { ThrowCallout } from './ui/match/ThrowCallout.js';
import { TurnBanner } from './ui/match/TurnBanner.js';
import { PracticeTools } from './ui/practice/PracticeTools.js';
import { colorOf } from './ui/theme.js';

export type GameScreenProps = {
  readonly kind: 'bots' | 'pass' | 'practice' | 'room';
  readonly session: Session;
  /** The bots this screen plays. */
  readonly bots: Readonly<Record<PlayerId, BotLevel>>;
  readonly profile: ProfileState;
  /** Starts another match; null when that is somebody else's to do. */
  readonly onAgain: (() => void) | null;
  /** Back to a room's table; null when there is none, or it is somebody else's to do. */
  readonly onTable: (() => void) | null;
  readonly onLeave: () => void;
  /** The line to the room is down, and being opened again. */
  readonly offline?: boolean;
};

/**
 * A match on screen: the stage, and over it who holds what, whose go it is,
 * what the last throw did, and — when it is over — who won. The same screen
 * whoever is playing and wherever the game is kept.
 */
export const GameScreen = ({ kind, session, bots, profile, onAgain, onTable, onLeave, offline = false }: GameScreenProps) => {
  const comfort = useComfort();
  const [menu, setMenu] = useState(false);
  // On a shared screen, who has said they have it. Held between goes until the next one does.
  const [holder, setHolder] = useState<PlayerId | null>(null);
  const passing = kind === 'pass';
  // In a room the others play on whatever is open here; on this screen alone, a menu stops the match.
  // With the line to the room down nothing sent would arrive, so nobody throws until it is back.
  const game = useGame(session, { bots, held: kind === 'room' ? offline : menu, holder: passing ? holder : undefined });
  const you = kind === 'bots' || kind === 'room' ? (session.controls()[0] ?? null) : null;
  const earned = useMatchReward(session, you, profile);
  const handingOver = passing && game.waitingFor !== null && !menu;
  const experienced = profile.profile.played > 0 && kind !== 'practice';

  return (
    <div className="app match">
      <Stage game={game} comfort={comfort.comfort} />
      <div className="hud">
        <div className="hud-top">
          <Standings game={game} />
          {game.over ? <span /> : <TurnBanner game={game} />}
          <button type="button" className="menu-button" onClick={() => setMenu(true)} aria-label="Menu">
            <span />
            <span />
            <span />
          </button>
        </div>
        <ThrowCallout game={game} />
        {offline && <p className="notice">Lost the room. Getting back in…</p>}
        {kind === 'practice' && <PracticeTools game={game} />}
        <div className="hud-bottom">
          <Coach game={game} experienced={experienced} />
          {game.canThrow && <DrawMeter draw={game.draw} pitch={game.pitch} config={game.config} color={colorOf(game.currentPlayer)} />}
        </div>
      </div>
      {handingOver && (
        <HandOver
          playerId={game.waitingFor!}
          name={game.nameOf(game.waitingFor!)}
          first={game.state.throws.length === 0}
          onReady={() => setHolder(game.waitingFor)}
        />
      )}
      {game.over && kind !== 'practice' && !menu && (
        <Results game={game} you={you} earned={earned} onAgain={onAgain} onTable={onTable} onLeave={onLeave} />
      )}
      {menu && <PauseMenu comfort={comfort} online={kind === 'room'} onResume={() => setMenu(false)} onLeave={onLeave} />}
    </div>
  );
};
