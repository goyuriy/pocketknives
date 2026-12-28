import { useCallback, useState, type ReactNode } from 'react';
import { knifeById, type PlayerId } from '@pocketknives/core';
import { levelOf, withKnife, withName } from '../../profile/profile.js';
import type { ProfileState } from '../../profile/useProfile.js';
import { newRoomCode } from '../../session/roomLink.js';
import type { Route } from '../../route.js';
import { LobbyStage, type Destination } from '../../stage/LobbyStage.js';
import { KnifePicture } from '../parts/KnifePicture.js';
import { KnifeRack } from '../parts/KnifeRack.js';
import { LevelBar } from '../parts/LevelBar.js';
import { NameField } from '../parts/NameField.js';
import { Sheet } from '../parts/Sheet.js';

const DESTINATIONS: readonly Destination[] = [
  { id: 'bots', title: 'Play', line: 'You against the yard', color: '#b8463a' },
  { id: 'friends', title: 'Friends', line: 'Send a link, play online', color: '#33698f' },
  { id: 'pass', title: 'Pass it round', line: 'One screen, 2 to 4 of you', color: '#b98327' },
  { id: 'practice', title: 'Practice', line: 'Every knife, nobody watching', color: '#3f7d62' },
];

const routeTo = (id: string): Route =>
  id === 'friends'
    ? { at: 'room', code: newRoomCode(Math.random) }
    : id === 'practice'
      ? { at: 'practice' }
      : { at: 'play', kind: id === 'pass' ? 'pass' : 'bots' };

/**
 * The front of the game: the yard, with a board to throw at for each way to
 * play. `sheet` is laid over it while a match is being set up, so getting
 * ready never leaves the yard.
 */
export const Lobby = ({
  profile: { profile, change },
  playerId = 'Red',
  sheet,
  onGo,
}: {
  profile: ProfileState;
  playerId?: PlayerId;
  sheet: ReactNode | null;
  onGo: (route: Route) => void;
}) => {
  const [choosingKnife, setChoosingKnife] = useState(false);
  const arrive = useCallback((id: string) => onGo(routeTo(id)), [onGo]);
  const progress = levelOf(profile);
  const open = sheet !== null || choosingKnife;
  const knife = knifeById(profile.knifeId);

  return (
    <div className={open ? 'app lobby open' : 'app lobby'}>
      <LobbyStage destinations={DESTINATIONS} playerId={playerId} knifeId={profile.knifeId} busy={open} onArrive={arrive} />
      {!open && (
        <>
          <header className="lobby-title">
            <h1>Pocket Knives</h1>
            <p>Throw it, stick it, take their ground.</p>
          </header>
          <div className="lobby-you">
            <div className="lobby-who">
              <NameField name={profile.name} onRename={(name) => change((before) => withName(before, name))} />
              <LevelBar {...progress} />
            </div>
            <button type="button" className="lobby-knife" onClick={() => setChoosingKnife(true)}>
              <KnifePicture spec={knife.spec} />
              <span>
                {knife.name}
                <small>Change knife</small>
              </span>
            </button>
          </div>
        </>
      )}
      {choosingKnife && !sheet && (
        <Sheet
          title="Pick a knife"
          onBack={() => setChoosingKnife(false)}
          back="Done"
        >
          <KnifeRack chosen={profile.knifeId} level={progress.level} onChoose={(id) => change((before) => withKnife(before, id))} />
        </Sheet>
      )}
      {sheet}
    </div>
  );
};
