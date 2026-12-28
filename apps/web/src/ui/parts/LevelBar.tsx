import type { Progress } from '@pocketknives/core';

/** A character's level, and how far it is to the next. */
export const LevelBar = ({ level, toNext }: Progress) => (
  <span className="level" title={`${Math.round(toNext * 100)}% of the way to level ${level + 1}`}>
    <span className="level-number">Level {level}</span>
    <span className="level-track">
      <span style={{ width: `${toNext * 100}%` }} />
    </span>
  </span>
);
