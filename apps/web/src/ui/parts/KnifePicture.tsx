import type { KnifeSpec } from '@pocketknives/core';
import { knifePicture, type KnifePicture as Picture } from '../../stage/math/knifePicture.js';

const drawn = new WeakMap<KnifeSpec, Picture>();
const pictureOf = (spec: KnifeSpec): Picture => {
  const known = drawn.get(spec) ?? knifePicture(spec);
  drawn.set(spec, known);
  return known;
};

/** A knife, side on. */
export const KnifePicture = ({ spec }: { spec: KnifeSpec }) => {
  const { viewBox, parts } = pictureOf(spec);
  return (
    <svg className="knife-picture" viewBox={viewBox} aria-hidden="true">
      {parts.map((part) => (
        <path key={part.name} d={part.path} fill={part.color} stroke={part.color} strokeWidth={0.8} strokeLinejoin="round" />
      ))}
    </svg>
  );
};
