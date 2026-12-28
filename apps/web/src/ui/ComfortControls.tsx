import { VIEW_RANGE, type ComfortState } from '../state/useComfort.js';

const Dial = ({ name, value, min, max, onChange }: { name: string; value: number; min: number; max: number; onChange: (value: number) => void }) => (
  <label className="comfort-dial">
    <span>{name}</span>
    <input type="range" min={min} max={max} step={0.05} value={value} onChange={(event) => onChange(Number(event.target.value))} />
  </label>
);

/** How the game feels on this device: how loud, how much impacts shake the view, and how wide the view is. */
export const ComfortControls = ({ comfort, setShake, setView, setVolume }: ComfortState) => (
  <div className="comfort">
    <Dial name="Sound" value={comfort.volume} min={0} max={1} onChange={setVolume} />
    <Dial name="Shake" value={comfort.shake} min={0} max={1} onChange={setShake} />
    <Dial name="Field of view" value={comfort.view} min={VIEW_RANGE.min} max={VIEW_RANGE.max} onChange={setView} />
  </div>
);
