import { matchSummary, progressAt, type PlayerId } from '@pocketknives/core';
import type { GameUi } from '../../state/useGame.js';
import { LevelBar } from '../parts/LevelBar.js';
import { colorOf } from '../theme.js';

const percent = (share: number): string => `${Math.round(share * 100)}%`;

/** What this device's player got out of the match. */
export type Earned = { readonly experience: number; readonly before: number };

const Reward = ({ earned }: { earned: Earned }) => {
  const [before, after] = [progressAt(earned.before), progressAt(earned.before + earned.experience)];
  return (
    <div className="reward">
      <strong>+{earned.experience} experience</strong>
      <LevelBar {...after} />
      {after.level > before.level && <p>You are level {after.level} now. Have a look at the knives.</p>}
    </div>
  );
};

/** The end of a match: who won, how everyone did, and what next. */
export const Results = ({
  game,
  you,
  earned,
  onAgain,
  onTable,
  onLeave,
}: {
  game: GameUi;
  you: PlayerId | null;
  earned: Earned | null;
  /** Null when it is not this screen's to start: in a room, that is the host's. */
  onAgain: (() => void) | null;
  /** Back to the room's table; null anywhere else. */
  onTable: (() => void) | null;
  onLeave: () => void;
}) => {
  const { winner } = game;
  if (!winner) return null;
  return (
    <div className="results" role="dialog" aria-label="Results">
      <div className="results-board" style={{ '--seat': colorOf(winner) } as React.CSSProperties}>
        <h2>{winner === you ? 'You win' : `${game.nameOf(winner)} wins`}</h2>
        <table>
          <thead>
            <tr>
              <th scope="col">Player</th>
              <th scope="col">Ground</th>
              <th scope="col">Stuck</th>
              <th scope="col">Best cut</th>
            </tr>
          </thead>
          <tbody>
            {matchSummary(game.state).map((row) => (
              <tr key={row.playerId} className={row.alive ? '' : 'out'}>
                <th scope="row">
                  <span className="seat-swatch" style={{ '--seat': colorOf(row.playerId) } as React.CSSProperties} />
                  {game.nameOf(row.playerId)}
                </th>
                <td>{row.alive ? percent(row.share) : 'out'}</td>
                <td>
                  {row.sticks}/{row.throws}
                </td>
                <td>{row.bestCut > 0 ? percent(row.bestCut) : 'none'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {earned && <Reward earned={earned} />}
        <div className="results-next">
          {onAgain ? (
            <button type="button" className="primary" onClick={onAgain} autoFocus>
              Play again
            </button>
          ) : (
            <p className="waiting">The host decides what is next</p>
          )}
          {onTable && (
            <button type="button" onClick={onTable}>
              Back to the table
            </button>
          )}
          <button type="button" onClick={onLeave}>
            Leave
          </button>
        </div>
      </div>
    </div>
  );
};
