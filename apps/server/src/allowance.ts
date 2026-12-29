/** What a connection may still send: messages left, as of a moment (milliseconds). */
export type Allowance = { readonly left: number; readonly at: number };

/** Messages a second a connection may keep up. A player walking and aiming sends ten, and as many again for a bot. */
export const STEADY = 60;
/** How many may arrive at once: what a phone saves up through some seconds of bad signal and then sends together. */
export const BURST = 600;

export const fullAllowance = (now: number): Allowance => ({ left: BURST, at: now });

/** The allowance after one more message at `now`; null when there was none left for it. Pure. */
export const spend = ({ left, at }: Allowance, now: number): Allowance | null => {
  const refilled = Math.min(BURST, left + (Math.max(0, now - at) / 1000) * STEADY);
  return refilled < 1 ? null : { left: refilled - 1, at: now };
};
