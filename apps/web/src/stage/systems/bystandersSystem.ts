import { footingFor, type PlayerId, type Stance, type Vec2 } from '@pocketknives/core';
import { colorOf } from '../../ui/theme.js';
import { lookOf } from '../math/looks.js';
import { behindTheWinner, roundTheCircle, sidelineFor, strollTo } from '../math/standing.js';
import { paceFor } from '../math/stride.js';
import type { Places } from '../snapshot.js';
import type { Cast } from '../views/cast.js';
import type { System } from './system.js';
import type { ThrowerOut } from './throwerSystem.js';

/**
 * Everyone whose go it is not: standing where the match has them stand, watching the
 * thrower, moving back to it when it is cut from under them, and walking
 * out past the rim when they have none left. When it is all over they gather
 * behind the winner.
 */
export const createBystandersSystem = (cast: Cast, places: Places): System<void, { readonly thrower: ThrowerOut }> => {
  const paces = new Map<PlayerId, number>();
  return {
    update: ({ state, seconds }, { thrower }) => {
      cast.keep(state.players);
      // One character at a time: the thrower's first, so the screen is playable soonest.
      if (!cast.of(state.playerId).ready()) return;
      const footing = footingFor(state);
      const others = state.players.filter((playerId) => playerId !== state.playerId);
      for (const [index, playerId] of others.entries()) {
        const alive = state.alive.includes(playerId);
        const home = footing.home(state.board, playerId);
        const before: Stance = places.get(playerId) ?? { feet: home ?? [0, 0], facing: 0 };
        const staying = footing.allows(state.board, playerId, before.feet);
        const goal: Vec2 = state.celebrating
          ? behindTheWinner({ feet: thrower.feet, facing: thrower.heading }, index)
          : !alive ? sidelineFor(before.feet, state.arenaRadius) : staying ? before.feet : (home ?? before.feet);
        const ahead: Vec2 = [thrower.feet[0] + Math.cos(thrower.heading) * 4, thrower.feet[1] + Math.sin(thrower.heading) * 4];
        const after = strollTo(before, state.celebrating ? goal : roundTheCircle(before.feet, goal, state.arenaRadius), state.celebrating ? ahead : thrower.feet, seconds);
        places.set(playerId, after);
        const pace = paceFor(paces.get(playerId) ?? 0, before.feet, after.feet, seconds);
        paces.set(playerId, pace);
        cast.of(playerId).show({
          feet: after.feet,
          heading: after.facing,
          speed: pace,
          backwards: false,
          pose: null,
          hands: 1,
          color: colorOf(playerId),
          look: lookOf(playerId),
          visible: true,
          firstPerson: false,
        });
      }
    },
    dispose: () => {},
  };
};
