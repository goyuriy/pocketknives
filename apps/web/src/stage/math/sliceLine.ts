import { STRIP, type Arc, type Vec2 } from '@pocketknives/core';
import type { LinePiece } from './reachLine.js';

/** How finely the back of the strip is drawn, radians. */
const STEP = 0.05;

/**
 * The strip a player may stand in outside the circle, as a line: out from the
 * rim at one end of their slice, round behind it, and back in at the other.
 *
 * Pure. No arcs — a player cut off from the rim — is the whole way round.
 */
export const sliceOutline = (arcs: readonly Arc[], arenaRadius: number): LinePiece[] => {
  const at = (bearing: number, distance: number): Vec2 => [Math.cos(bearing) * distance, Math.sin(bearing) * distance];
  const back = arenaRadius + STRIP.far;
  const round = ({ from, span }: Arc): LinePiece[] => {
    const steps = Math.max(1, Math.ceil(span / STEP));
    return Array.from({ length: steps }, (_, i): LinePiece => [at(from + (span * i) / steps, back), at(from + (span * (i + 1)) / steps, back)]);
  };
  if (arcs.length === 0) return round({ from: 0, span: Math.PI * 2 });
  return arcs.flatMap((arc): LinePiece[] => {
    const ends = [arc.from, arc.from + arc.span].map((bearing): LinePiece => [at(bearing, arenaRadius), at(bearing, back)]);
    return arc.span > Math.PI * 2 - STEP ? round(arc) : [...ends, ...round(arc)];
  });
};
