import type { GameUi } from '../../state/useGame.js';
import { colorOf } from '../theme.js';

/** Whose go it is, and how far through the match. */
export const TurnBanner = ({ game }: { game: GameUi }) => {
  const { rounds } = game.state.settings;
  const round = rounds === null ? null : Math.min(game.state.round, rounds);
  return (
    <div className="turn-banner" style={{ '--seat': colorOf(game.currentPlayer) } as React.CSSProperties} aria-live="polite">
      <strong>{game.here && game.session.controls().length === 1 ? 'Your throw' : `${game.nameOf(game.currentPlayer)} to throw`}</strong>
      {round !== null && <span>{round === rounds ? 'Last round' : `Round ${round} of ${rounds}`}</span>}
    </div>
  );
};
