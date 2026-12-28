import { isUnlocked, KNIVES } from '@pocketknives/core';
import { KnifePicture } from './KnifePicture.js';
import { knifeTraits } from './knifeTraits.js';

const Trait = ({ name, value }: { name: string; value: number }) => (
  <span className="trait">
    <span>{name}</span>
    <span className="trait-track">
      <span style={{ width: `${value * 100}%` }} />
    </span>
  </span>
);

/**
 * The knives, each a way to play rather than a better one: what it looks like,
 * what it is like, and how far it reaches against how much it forgives. Those
 * held back for later are there too, with the level that opens them:
 * something to look forward to is worth seeing.
 */
export const KnifeRack = ({ chosen, level, onChoose }: { chosen: string; level: number; onChoose: (id: string) => void }) => (
  <div className="rack" role="radiogroup" aria-label="Knife">
    {KNIVES.map((knife) => {
      const open = isUnlocked(knife, level);
      const traits = knifeTraits(knife);
      return (
        <button
          key={knife.id}
          type="button"
          role="radio"
          aria-checked={knife.id === chosen}
          className={open ? 'rack-knife' : 'rack-knife locked'}
          disabled={!open}
          onClick={() => onChoose(knife.id)}
        >
          <KnifePicture spec={knife.spec} />
          <strong>{knife.name}</strong>
          {open ? <span className="rack-about">{knife.character}</span> : <span className="rack-about">Opens at level {knife.unlocksAt}</span>}
          <Trait name="Reach" value={traits.reach} />
          <Trait name="Forgives" value={traits.forgiveness} />
        </button>
      );
    })}
  </div>
);
