/** A note, gliding from one pitch to another as it dies away. `at` is seconds from the cue. */
export type Tone = {
  readonly wave: OscillatorType;
  readonly from: number;
  readonly to: number;
  readonly gain: number;
  readonly at: number;
  readonly seconds: number;
};

/** Moving air: a band of noise sliding from one pitch to another. */
export type Sweep = Omit<Tone, 'wave'>;

export type CueName = 'whoosh' | 'claim' | 'out' | 'turn' | 'win' | 'lose';
type Cue = { readonly tones?: readonly Tone[]; readonly sweeps?: readonly Sweep[] };

/** A plucked note of the yard's own little tune: a soft wooden pitch with a click of its octave on top. */
const pluck = (pitch: number, at: number, seconds = 0.5, gain = 0.16): readonly Tone[] => [
  { wave: 'triangle', from: pitch, to: pitch * 0.997, gain, at, seconds },
  { wave: 'sine', from: pitch * 2, to: pitch * 2, gain: gain * 0.35, at, seconds: seconds * 0.4 },
];

/** One key for everything, G major, so no two cues ever clash. */
const [G4, B4, D5, E5, G5] = [392, 493.9, 587.3, 659.3, 784];

/** What the match sounds like between the knives landing. */
export const CUES: Readonly<Record<CueName, Cue>> = {
  whoosh: { sweeps: [{ from: 480, to: 1900, gain: 0.35, at: 0, seconds: 0.26 }] },
  claim: {
    tones: [{ wave: 'sine', from: 120, to: 58, gain: 0.4, at: 0.6, seconds: 0.16 }, ...pluck(D5, 0.02), ...pluck(G5, 0.12)],
    sweeps: [{ from: 260, to: 900, gain: 0.22, at: 0, seconds: 0.3 }],
  },
  out: { tones: [...pluck(G4, 0), ...pluck(G4 * 0.75, 0.16), { wave: 'triangle', from: G4 / 2, to: G4 / 4, gain: 0.22, at: 0.32, seconds: 0.7 }] },
  turn: { tones: pluck(B4, 0, 0.3, 0.1) },
  win: { tones: [...pluck(G4, 0), ...pluck(B4, 0.13), ...pluck(D5, 0.26), ...pluck(G5, 0.42, 1.1, 0.2), ...pluck(B4, 0.42, 1.1, 0.1), ...pluck(E5, 0.75, 0.3, 0.1), ...pluck(G5, 0.9, 1.3, 0.2)] },
  lose: { tones: [...pluck(D5, 0), ...pluck(B4, 0.18), ...pluck(G4, 0.36, 1)] },
};
