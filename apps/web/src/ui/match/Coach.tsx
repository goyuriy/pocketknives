import type { GameUi } from '../../state/useGame.js';

/** Throws of a player's own that come with advice. */
const LESSONS = 3;

const touch = (): boolean => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

const advice = (thrown: number, drawing: boolean, outside: boolean): string => {
  if (drawing) return 'Now push back up through where you started, and let it go. Ease off to call it back.';
  if (thrown === 0)
    return touch()
      ? `Left thumb walks${outside ? ' round the rim' : ''}. With the right, touch low to aim at the ground ahead, drag down to draw, then flick up.`
      : outside
      ? 'Walk to the end of your slice and look just over the border. Hold the button, pull back to draw, then push forward.'
      : 'Look at the ground just over your border. Hold the button, pull back to draw, then push forward.';
  if (thrown === 1) return 'The blade cuts along the line you throw. Everything on your side of it is yours.';
  return 'Stay inside the chalked line, that is as far as you can reach. Short, steep throws stick best.';
};

/** The first few throws, talked through one thing at a time; then it keeps quiet. */
export const Coach = ({ game, experienced }: { game: GameUi; experienced: boolean }) => {
  const thrown = game.state.throws.filter((record) => record.playerId === game.currentPlayer).length;
  if (experienced || !game.canThrow || thrown >= LESSONS) return null;
  return (
    <p key={thrown} className="coach">
      {advice(thrown, game.draw !== null, game.rules.stand === 'around')}
    </p>
  );
};
