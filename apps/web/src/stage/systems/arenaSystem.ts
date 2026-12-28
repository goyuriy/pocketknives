import type { Scene } from '@babylonjs/core/scene';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CUT_DURATION, IMPACT_BEAT } from '../../playback/throwPlayback.js';
import { claimLift, type Claim } from '../math/claimLift.js';
import { reachOutline, type LinePiece } from '../math/reachLine.js';
import { createArenaView } from '../views/arenaView.js';
import type { Attempt } from '../../playback/attempts.js';
import type { Frame } from '../frame.js';
import type { System } from './system.js';

/**
 * The ground: who holds what, the chalked edge of the thrower's reach, the cut
 * the last knife made, drawn out from where it landed, and the piece it won
 * jumping out of the ground and dropping back in its new owner's colours.
 */
export const createArenaSystem = (scene: Scene, playfield: TransformNode, radius: number): System<void> => {
  const arena = createArenaView(scene, playfield, radius);
  // The chalked reach, kept until the thrower's ground or reach changes.
  let reach: { fields: unknown; playerId: string; reach: number; line: readonly LinePiece[] } | null = null;
  const reachOf = ({ state }: Frame): readonly LinePiece[] => {
    if (reach?.fields !== state.fields || reach.playerId !== state.playerId || reach.reach !== state.reach) {
      const own = state.fields.filter((field) => field.ownerId === state.playerId);
      reach = { fields: state.fields, playerId: state.playerId, reach: state.reach, line: reachOutline(own, state.reach, state.arenaRadius) };
    }
    return reach.line;
  };

  // The same value for the same throw, so the view knows it is still the same piece.
  let claim: { readonly attempt: Attempt; readonly claim: Claim | null } | null = null;
  const claimOf = (attempt: Attempt): Claim | null => {
    if (claim?.attempt !== attempt) {
      const { outcome, playerId } = attempt;
      const won = outcome?.kind === 'claimed' ? { rings: [...outcome.claimedRings, ...outcome.absorbedRings], from: outcome.victimId, to: playerId } : null;
      claim = { attempt, claim: won };
    }
    return claim.claim;
  };

  return {
    update: (frame) => {
      const { state, phase, settled } = frame;
      arena.showFields(state.fields, state.alive);
      arena.showReach(state.showReach ? reachOf(frame) : null, state.playerColor);
      arena.showCut(
        settled?.outcome?.kind === 'claimed' ? settled.outcome.cut : null,
        phase.kind === 'cutting' ? Math.min(1, Math.max(0, (frame.into - IMPACT_BEAT) / CUT_DURATION)) : 1,
      );
      const resting = phase.kind === 'resting';
      arena.showClaim(resting ? claimOf(phase.attempt) : null, resting ? claimLift(phase.into) : null);
    },
    dispose: () => arena.dispose(),
  };
};
