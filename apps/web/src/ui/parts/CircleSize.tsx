import { RADII } from '../../match/matchPlan.js';

/** How big the circle is: a slider, and the size it says. */
export const CircleSize = ({ radius, onRadius }: { radius: number; onRadius: (radius: number) => void }) => (
  <label className="circle-size">
    <span>
      Circle radius <output>{radius} m</output>
    </span>
    <input
      type="range"
      min={RADII.least}
      max={RADII.most}
      step={RADII.step}
      value={radius}
      aria-valuetext={`${radius} metres`}
      onChange={(event) => onRadius(Number(event.target.value))}
    />
  </label>
);
