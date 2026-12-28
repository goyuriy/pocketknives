import { area } from '@pocketknives/core';
import type { GameUi } from '../../state/useGame.js';
import { colorOf } from '../theme.js';

/** Who holds how much of the circle, in the order they throw, with whoever is up picked out. */
export const Standings = ({ game }: { game: GameUi }) => {
  const circle = area(game.board.arena);
  const held = (id: string) => game.board.territories.filter((t) => t.ownerId === id).reduce((sum, t) => sum + area(t.ring), 0) / circle;
  return (
    <ol className="standings" aria-label="Standings">
      {game.players.map((id) => {
        const share = held(id);
        const out = !game.alive.includes(id);
        return (
          <li key={id} className={`standing${id === game.currentPlayer ? ' up' : ''}${out ? ' out' : ''}`} style={{ '--seat': colorOf(id) } as React.CSSProperties}>
            <span className="standing-name">{game.nameOf(id)}</span>
            <span className="standing-share">{out ? 'out' : `${Math.round(share * 100)}%`}</span>
            <span className="standing-bar">
              <span style={{ width: `${share * 100}%` }} />
            </span>
          </li>
        );
      })}
    </ol>
  );
};
