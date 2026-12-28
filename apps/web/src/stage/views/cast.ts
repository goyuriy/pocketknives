import type { Scene } from '@babylonjs/core/scene';
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import type { PlayerId } from '@pocketknives/core';
import { createCharacterView, type CharacterView } from './characterView.js';

/** Everyone in the match, a character each, kept by who they are so nobody is redressed or reloaded when the turn passes. */
export type Cast = {
  /** This player's character, sent for the first time they are asked for. */
  readonly of: (playerId: PlayerId) => CharacterView;
  /** Takes everyone not in `players` off the stage. */
  readonly keep: (players: readonly PlayerId[]) => void;
  readonly dispose: () => void;
};

/** Effectful: each character is fetched and added to the scene when first asked for. */
export const createCast = (scene: Scene, shadows: ShadowGenerator): Cast => {
  const views = new Map<PlayerId, CharacterView>();
  return {
    of: (playerId) => {
      const known = views.get(playerId);
      if (known) return known;
      const view = createCharacterView(scene, shadows);
      views.set(playerId, view);
      return view;
    },
    keep: (players) => {
      for (const [playerId, view] of views)
        if (!players.includes(playerId)) {
          view.dispose();
          views.delete(playerId);
        }
    },
    dispose: () => views.forEach((view) => view.dispose()),
  };
};
