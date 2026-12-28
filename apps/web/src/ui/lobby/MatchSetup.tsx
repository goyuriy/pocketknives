import { BOT_LEVELS, type BotLevel } from '@pocketknives/core';
import type { MatchPlan } from '../../match/matchPlan.js';
import { levelOf, withKnife } from '../../profile/profile.js';
import type { ProfileState } from '../../profile/useProfile.js';
import { Choices } from '../parts/Choices.js';
import { KnifeRack } from '../parts/KnifeRack.js';
import { Sheet } from '../parts/Sheet.js';
import { ShapeChoices } from './ShapeChoices.js';

export const BOT_LEVEL_NAMES: Readonly<Record<BotLevel, { readonly name: string; readonly about: string }>> = {
  rookie: { name: 'Rookies', about: 'Still learning' },
  regular: { name: 'Regulars', about: 'Out here most days' },
  shark: { name: 'Sharks', about: 'Rarely miss' },
};

/** Everything decided before a match on this screen: who against, on what circle, how long, and with what. */
export const MatchSetup = ({
  plan,
  onPlan,
  profile: { profile, change },
  onStart,
  onBack,
}: {
  plan: MatchPlan;
  onPlan: (plan: MatchPlan) => void;
  profile: ProfileState;
  onStart: () => void;
  onBack: () => void;
}) => {
  const alone = plan.kind === 'bots';
  return (
    <Sheet
      title={alone ? 'Against the yard' : 'Pass it round'}
      onBack={onBack}
      foot={
        <button type="button" className="primary" onClick={onStart}>
          Start the match
        </button>
      }
    >
      <Choices
        name={alone ? 'Opponents' : 'Players'}
        options={(alone ? [1, 2, 3] : [2, 3, 4]).map((count) => ({ value: alone ? count + 1 : count, label: String(count) }))}
        chosen={plan.players}
        onChoose={(players) => onPlan({ ...plan, players })}
      />
      {alone && (
        <Choices
          name="How good are they"
          options={BOT_LEVELS.map((level) => ({ value: level, label: BOT_LEVEL_NAMES[level].name, about: BOT_LEVEL_NAMES[level].about }))}
          chosen={plan.level}
          onChoose={(level) => onPlan({ ...plan, level })}
        />
      )}
      <ShapeChoices shape={plan} onShape={(changed) => onPlan({ ...plan, ...changed })} />
      <div>
        <h3>{alone ? 'Your knife' : 'Everybody’s knife'}</h3>
        <KnifeRack chosen={profile.knifeId} level={levelOf(profile).level} onChoose={(id) => change((before) => withKnife(before, id))} />
      </div>
    </Sheet>
  );
};
