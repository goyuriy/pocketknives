import { area } from '@pocketknives/core';
import type { GameUi } from '../../state/useGame.js';
import { colorOf } from '../theme.js';
import { throwCall } from './throwCall.js';

/** Calls the throw once its cut is drawn: what it won, or why it won nothing. */
export const ThrowCallout = ({ game }: { game: GameUi }) => {
  const { phase } = game;
  if (phase.kind !== 'resting') return null;
  const { attempt } = phase;
  const victim = attempt.outcome?.kind === 'claimed' ? attempt.outcome.victimId : null;
  const here = game.session.controls();
  const call = throwCall(attempt, {
    arenaArea: area(game.board.arena),
    nameOf: game.nameOf,
    knockedOut: victim !== null && !game.alive.includes(victim),
    you: here.length === 1 ? here[0]! : null,
  });
  return (
    <div key={attempt.record.index} className={`callout ${call.mood}`} style={{ '--seat': colorOf(attempt.playerId) } as React.CSSProperties} role="status">
      <strong>{call.headline}</strong>
      <span>{call.why}</span>
    </div>
  );
};
