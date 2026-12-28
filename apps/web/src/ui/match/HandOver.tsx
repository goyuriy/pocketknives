import type { PlayerId } from '@pocketknives/core';
import { colorOf } from '../theme.js';

/** Between goes on a shared screen: whose hands it should be in now. Nothing can be thrown until they say so. */
export const HandOver = ({ playerId, name, first, onReady }: { playerId: PlayerId; name: string; first: boolean; onReady: () => void }) => (
  <button type="button" className="hand-over" style={{ '--seat': colorOf(playerId) } as React.CSSProperties} onClick={onReady} autoFocus>
    <span>{first ? 'First up' : 'Pass it to'}</span>
    <strong>{name}</strong>
    <span className="hand-over-go">Tap when you have it</span>
  </button>
);
