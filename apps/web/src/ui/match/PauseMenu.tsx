import type { ComfortState } from '../../state/useComfort.js';
import { ComfortControls } from '../ComfortControls.js';
import { Sheet } from '../parts/Sheet.js';

/** The match held up: how it is played, how it feels, and the way out. In a room the others play on. */
export const PauseMenu = ({ comfort, online, onResume, onLeave }: { comfort: ComfortState; online: boolean; onResume: () => void; onLeave: () => void }) => (
  <Sheet
    title={online ? 'Menu' : 'Paused'}
    onBack={onResume}
    back="Close"
    foot={
      <>
        <button type="button" className="primary" onClick={onResume}>
          Back to the match
        </button>
        <button type="button" onClick={onLeave}>
          Leave the match
        </button>
      </>
    }
  >
    <dl className="how-to">
      <div>
        <dt>Your go</dt>
        <dd>Stand where the match has you, on your own ground or outside the circle at your own slice, and throw into someone else’s ground.</dd>
      </div>
      <div>
        <dt>The cut</dt>
        <dd>If it sticks, the blade’s line cuts their ground in two. The piece joined to yours is yours; if both are, you get the smaller.</dd>
      </div>
      <div>
        <dt>Reach</dt>
        <dd>The knife has to land inside the chalked line around your ground.</dd>
      </div>
      <div>
        <dt>Winning</dt>
        <dd>Leave somebody too little ground to stand on and they are out. Last one standing wins, or whoever holds most when the rounds run out.</dd>
      </div>
      <div>
        <dt>Controls</dt>
        <dd>
          Mouse: look to aim, hold and pull back to draw, push to throw, WASD to walk. Touch: left thumb walks, right thumb pulls down and flicks up. Gamepad: right trigger and
          stick.
        </dd>
      </div>
    </dl>
    <ComfortControls {...comfort} />
  </Sheet>
);
