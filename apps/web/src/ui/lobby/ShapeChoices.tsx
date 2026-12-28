import { LENGTHS, STAND_CHOICES, type MatchShape } from '../../match/matchPlan.js';
import { Choices } from '../parts/Choices.js';
import { CircleSize } from '../parts/CircleSize.js';

const STAND_OPTIONS = STAND_CHOICES.map(({ stand, name, about }) => ({ value: stand, label: name, about }));
const LENGTH_OPTIONS = LENGTHS.map(({ rounds, name, about }) => ({ value: rounds, label: name, about }));

/** What is played: where people stand, how big the circle is, and how long it goes on. The same for a match here and in a room. */
export const ShapeChoices = ({ shape, onShape }: { shape: MatchShape; onShape: (changed: Partial<MatchShape>) => void }) => (
  <>
    <Choices name="Where you stand" options={STAND_OPTIONS} chosen={shape.stand} onChoose={(stand) => onShape({ stand })} />
    <CircleSize radius={shape.radius} onRadius={(radius) => onShape({ radius })} />
    <Choices name="Length" options={LENGTH_OPTIONS} chosen={shape.rounds} onChoose={(rounds) => onShape({ rounds })} />
  </>
);
