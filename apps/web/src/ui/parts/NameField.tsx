import { useEffect, useState } from 'react';
import { LONGEST_NAME } from '@pocketknives/core';

/** A name that can be changed in place; settles when left or entered. */
export const NameField = ({ name, onRename }: { name: string; onRename: (name: string) => void }) => {
  const [typed, setTyped] = useState(name);
  useEffect(() => setTyped(name), [name]);
  const settle = () => {
    if (typed.trim() && typed !== name) onRename(typed);
    else setTyped(name);
  };
  return (
    <input
      className="name-field"
      value={typed}
      maxLength={LONGEST_NAME}
      aria-label="Your name"
      placeholder="Your name"
      autoComplete="off"
      spellCheck={false}
      onChange={(event) => setTyped(event.target.value)}
      onFocus={(event) => event.target.select()}
      onBlur={settle}
      onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
    />
  );
};
