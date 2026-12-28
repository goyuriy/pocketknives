import { STAND_CHOICES } from '../../match/matchPlan.js';
import type { Stand } from '@pocketknives/core';
import { CAMERA_VIEWS, type ChosenView } from '../../stage/math/cameraPose.js';
import type { GameUi } from '../../state/useGame.js';
import { CircleSize } from '../parts/CircleSize.js';
import { KnifePicker } from '../KnifePicker.js';
import { TuningPanel } from '../TuningPanel.js';
import { useRememberedFlag } from '../useRememberedFlag.js';

/**
 * Gives the keyboard back to the game once a choice is made. A dropdown keeps
 * focus after it is used, and while it has it the walking keys are ignored —
 * and worse, typing a letter picks the option starting with it, so walking
 * back with S jumps the camera to "side".
 */
const handBackTheKeys = (event: React.ChangeEvent<HTMLSelectElement>) => event.currentTarget.blur();

const Pick = ({ name, value, options, onPick }: { name: string; value: string; options: readonly string[]; onPick: (value: string) => void }) => (
  <label className="toggle">
    {name}
    <select
      value={value}
      onChange={(event) => {
        onPick(event.target.value);
        handBackTheKeys(event);
      }}
    >
      {options.map((option) => (
        <option key={option}>{option}</option>
      ))}
    </select>
  </label>
);

const nameOfStand = (stand: Stand): string => STAND_CHOICES.find((choice) => choice.stand === stand)!.name;

/** The dials for working on the game rather than playing it: who throws, from where it is seen, how the throw is tuned. */
const WorkshopControls = ({ game }: { game: GameUi }) => (
  <div className="controls">
    <Pick name="players" value={String(game.playerCount)} options={['2', '3', '4']} onPick={(count) => game.reset(Number(count))} />
    <CircleSize radius={game.board.radius} onRadius={(radius) => game.reset(game.playerCount, { radius })} />
    <Pick
      name="standing"
      value={nameOfStand(game.rules.stand)}
      options={STAND_CHOICES.map(({ name }) => name)}
      onPick={(picked) => game.reset(game.playerCount, { stand: STAND_CHOICES.find(({ name }) => name === picked)!.stand })}
    />
    <Pick name="throwing" value={game.currentPlayer} options={game.players} onPick={(id) => game.selectPlayer(game.players.indexOf(id))} />
    <label className="toggle">
      <input type="checkbox" checked={!game.stayOnPlayer} onChange={(event) => game.setStayOnPlayer(!event.target.checked)} />
      take turns
    </label>
    <label className="toggle">
      <input type="checkbox" checked={game.showReach} onChange={(event) => game.setShowReach(event.target.checked)} />
      reach
    </label>
    <Pick name="long hands" value={String(game.longHands)} options={['0', '1', '2', '3', '4', '5']} onPick={(level) => game.setLongHands(Number(level))} />
    <Pick name="camera" value={game.cameraView} options={CAMERA_VIEWS} onPick={(view) => game.setCameraView(view as ChosenView)} />
    <label className="toggle">
      slow
      <input type="range" min={0.25} max={1} step={0.05} value={game.playbackScale} onChange={(event) => game.setPlaybackScale(Number(event.target.value))} />
    </label>
  </div>
);

/** What a practice table has that a match does not: any knife at any time, a clean circle, and the workshop behind a button. */
export const PracticeTools = ({ game }: { game: GameUi }) => {
  const [workshop, setWorkshop] = useRememberedFlag('pocketknives.workshop', false);
  return (
    <div className="practice">
      <div className="practice-row">
        <KnifePicker chosen={game.knifeId} level={game.characterLevel} onChoose={game.setKnifeId} />
        <button type="button" onClick={() => game.reset(game.playerCount)}>
          Clear the circle
        </button>
        <button type="button" className="quiet" aria-expanded={workshop} onClick={() => setWorkshop(!workshop)}>
          Workshop
        </button>
      </div>
      {workshop && (
        <>
          <WorkshopControls game={game} />
          <TuningPanel config={game.config} onChange={game.setTuning} />
        </>
      )}
    </div>
  );
};
