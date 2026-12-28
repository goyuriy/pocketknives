import type { ImpactFeel } from '../stage/math/impactFeel.js';
import { CUES, type CueName, type Sweep, type Tone } from './cues.js';
import { impactVoice, type Noise, type Ring, type Thump } from './impactVoice.js';

export type ImpactSound = {
  /**
   * Lets sound play. Browsers keep audio silent until the player has done
   * something; call this from inside a pointer or key handler.
   */
  readonly unlock: () => void;
  /** Plays the sound of an impact, now. Silent until unlocked. */
  readonly play: (feel: ImpactFeel) => void;
  /** Plays one of the match's own sounds — see `cues.ts`. Silent until unlocked. */
  readonly cue: (name: CueName) => void;
  /** How loud everything is, 0 to 1. */
  readonly setVolume: (volume: number) => void;
  readonly dispose: () => void;
};

/**
 * The speakers, for impacts.
 *
 * Effectful: owns a Web Audio context and builds a handful of short-lived
 * oscillators and filters per impact. What to play is decided by
 * `impactVoice`; this only makes it audible. Fails quiet — a browser with no
 * audio simply gets no sound.
 */
export const createImpactSound = (): ImpactSound => {
  let context: AudioContext | null = null;
  let noise: AudioBuffer | null = null;
  let volume = 0.8;

  /** Everything about to be played goes through one gain, at the volume set. Null while there is nothing to play it. */
  const speaker = (): { audio: AudioContext; master: GainNode; buffer: AudioBuffer } | null => {
    if (!context || context.state !== 'running' || !noise || volume <= 0) return null;
    const master = context.createGain();
    master.gain.value = volume;
    master.connect(context.destination);
    return { audio: context, master, buffer: noise };
  };

  const ready = (): AudioContext | null => {
    if (context) return context;
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) return null;
    context = new Context();
    noise = whiteNoise(context);
    return context;
  };

  return {
    unlock: () => {
      const audio = ready();
      // Not only 'suspended': an iPhone 'interrupts' the sound for a call or a locked screen, and leaves it that way.
      if (audio && audio.state !== 'running') audio.resume().catch(() => {});
    },
    play: (feel) => {
      const out = speaker();
      if (!out) return;
      const { audio, master, buffer } = out;
      const voice = impactVoice(feel);
      const now = audio.currentTime;
      if (voice.thump) thump(audio, master, voice.thump, now);
      voice.noises.forEach((burst) => noiseBurst(audio, master, buffer, burst, now));
      if (voice.ring) ring(audio, master, voice.ring, now);
    },
    cue: (name) => {
      const out = speaker();
      if (!out) return;
      const { audio, master, buffer } = out;
      CUES[name].tones?.forEach((note) => tone(audio, master, note, audio.currentTime));
      CUES[name].sweeps?.forEach((air) => sweep(audio, master, buffer, air, audio.currentTime));
    },
    setVolume: (next) => {
      volume = next;
    },
    dispose: () => {
      void context?.close();
      context = null;
    },
  };
};

/** A gain that jumps in almost at once and dies away exponentially — the shape of a knock. */
const envelope = (audio: AudioContext, into: AudioNode, gain: number, start: number, seconds: number): GainNode => {
  const node = audio.createGain();
  node.gain.setValueAtTime(0.0001, start);
  node.gain.exponentialRampToValueAtTime(Math.max(gain, 0.0002), start + 0.004);
  node.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  node.connect(into);
  return node;
};

const thump = (audio: AudioContext, into: AudioNode, { from, to, gain, seconds }: Thump, now: number) => {
  const tone = audio.createOscillator();
  tone.type = 'sine';
  tone.frequency.setValueAtTime(from, now);
  tone.frequency.exponentialRampToValueAtTime(to, now + seconds);
  tone.connect(envelope(audio, into, gain, now, seconds));
  tone.start(now);
  tone.stop(now + seconds + 0.02);
};

const noiseBurst = (audio: AudioContext, into: AudioNode, buffer: AudioBuffer, burst: Noise, now: number) => {
  const start = now + burst.at;
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const band = audio.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = burst.centre;
  band.Q.value = 1 / burst.width;
  source.connect(band);
  band.connect(envelope(audio, into, burst.gain, start, burst.seconds));
  source.start(start);
  source.stop(start + burst.seconds + 0.02);
};

const ring = (audio: AudioContext, into: AudioNode, { frequency, gain, seconds }: Ring, now: number) => {
  const tone = audio.createOscillator();
  tone.type = 'triangle';
  tone.frequency.setValueAtTime(frequency, now);
  // A blade wobbling in the ground wavers slightly in pitch as it rings down.
  const wobble = audio.createOscillator();
  wobble.frequency.value = 11;
  const depth = audio.createGain();
  depth.gain.value = frequency * 0.01;
  wobble.connect(depth);
  depth.connect(tone.frequency);
  tone.connect(envelope(audio, into, gain, now + 0.01, seconds));
  tone.start(now);
  wobble.start(now);
  tone.stop(now + seconds + 0.05);
  wobble.stop(now + seconds + 0.05);
};

const tone = (audio: AudioContext, into: AudioNode, { wave, from, to, gain, at, seconds }: Tone, now: number) => {
  const start = now + at;
  const voice = audio.createOscillator();
  voice.type = wave;
  voice.frequency.setValueAtTime(from, start);
  voice.frequency.exponentialRampToValueAtTime(to, start + seconds);
  voice.connect(envelope(audio, into, gain, start, seconds));
  voice.start(start);
  voice.stop(start + seconds + 0.02);
};

/** Air rushing past: noise through a band that slides, swelling in the middle. */
const sweep = (audio: AudioContext, into: AudioNode, buffer: AudioBuffer, { from, to, gain, at, seconds }: Sweep, now: number) => {
  const start = now + at;
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const band = audio.createBiquadFilter();
  band.type = 'bandpass';
  band.Q.value = 1.4;
  band.frequency.setValueAtTime(from, start);
  band.frequency.exponentialRampToValueAtTime(to, start + seconds);
  const swell = audio.createGain();
  swell.gain.setValueAtTime(0.0001, start);
  swell.gain.exponentialRampToValueAtTime(gain, start + seconds * 0.35);
  swell.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  source.connect(band);
  band.connect(swell);
  swell.connect(into);
  source.start(start);
  source.stop(start + seconds + 0.02);
};

/** A quarter-second of white noise, reused as the raw material for every burst. */
const whiteNoise = (audio: AudioContext): AudioBuffer => {
  const buffer = audio.createBuffer(1, Math.floor(audio.sampleRate * 0.25), audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
};
