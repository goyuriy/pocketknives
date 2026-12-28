import { KNIVES, type KnifeSpec, type Vec2, type Vec3 } from '@pocketknives/core';
import { facetedLoft, oblong, smoothLoft, type Section } from './loft.js';
import { merge, type MeshData } from './meshData.js';

/** What a part is made of, which decides how it takes the light. */
export type Finish = 'steel' | 'edge' | 'wood' | 'dark' | 'brass' | 'cord';

export type KnifePart = { readonly name: string; readonly finish: Finish; readonly mesh: MeshData };

/**
 * A knife as it looks, built round its balance point.
 *
 * The flight tracks the balance point and the knife visibly turns about it, so
 * that is the origin; the tip points along `+x`, the spine is up (`+z`) and
 * the edge down. Every length comes from the spec the physics uses, so the
 * knife a player picks is the knife they see, and it stands in the ground
 * exactly as deep as it went in; what differs is the pattern each is made to.
 */
export const knifeShape = (spec: KnifeSpec): readonly KnifePart[] => {
  const tip = (1 - spec.balance) * (spec.bladeLength + spec.handleLength);
  const at: Lengths = { tip, shoulder: tip - spec.bladeLength, butt: tip - spec.bladeLength - spec.handleLength };
  return patternOf(spec)(at);
};

type Lengths = { readonly tip: number; readonly shoulder: number; readonly butt: number };
type Pattern = (at: Lengths) => readonly KnifePart[];

/**
 * A cut across a blade at `u` along it: from the spine down to where the
 * grind begins, then thinning to the edge.
 */
type BladeCut = { readonly u: number; readonly spine: number; readonly edge: number; readonly grind: number; readonly thick: number };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The flat of the blade and its ground bevel, as two finishes: a bright line along the edge is what makes steel look sharp. */
const blade = (cuts: readonly BladeCut[]): KnifePart[] => {
  const flats = cuts.map(({ u, spine, grind, thick }): Section => [
    [u, thick / 2, spine],
    [u, -thick / 2, spine],
    [u, -thick / 2, grind],
    [u, thick / 2, grind],
  ]);
  const bevels = cuts.map(({ u, edge, grind, thick }): Section => [
    [u, thick / 2, grind],
    [u, -thick / 2, grind],
    [u, 0, edge],
  ]);
  return [
    { name: 'blade', finish: 'steel', mesh: facetedLoft(flats) },
    { name: 'edge', finish: 'edge', mesh: facetedLoft(bevels) },
  ];
};

/** A double-edged blade, ground both ways from a ridge down its middle. */
const spearBlade = (cuts: readonly { readonly u: number; readonly half: number; readonly thick: number }[], name = 'blade'): KnifePart => ({
  name,
  finish: 'steel',
  mesh: facetedLoft(cuts.map(({ u, half, thick }): Section => [[u, 0, half], [u, -thick / 2, 0], [u, 0, -half], [u, thick / 2, 0]])),
});

/** A cut across a handle: how far its middle sits off the line, how deep and how thick it is there. */
type Swell = { readonly t: number; readonly off?: number; readonly half: number; readonly thick: number };

const handle = (from: number, to: number, swells: readonly Swell[], finish: Finish, square = 2.6, name = 'handle'): KnifePart => ({
  name,
  finish,
  mesh: smoothLoft(swells.map(({ t, off = 0, half, thick }) => oblong(thick, half, 14, square).map(([y, z]): Vec3 => [lerp(from, to, t), y, z + off]))),
});

/** A pin through the handle, proud of it by a hair on both sides. */
const rivet = (u: number, v: number, radius: number, reach: number, finish: Finish = 'brass'): KnifePart => {
  const round = oblong(radius, radius, 10, 2);
  const face = (y: number): Section => round.map(([a, b]): Vec3 => [u + a, y, v + b]);
  return { name: 'rivet', finish, mesh: smoothLoft([face(reach), face(-reach)]) };
};

/** Parts of one finish made into one mesh each, so a knife is a handful of draws however many rivets it has. */
const assembled = (parts: readonly KnifePart[]): readonly KnifePart[] => {
  const finishes = [...new Set(parts.map((part) => part.finish))];
  return finishes.map((finish) => ({ name: finish, finish, mesh: merge(parts.filter((part) => part.finish === finish).map((part) => part.mesh)) }));
};

/** A one-piece throwing knife: a spear point, waisted steel all the way back, cord round the grip and three holes for balance. */
const thrower: Pattern = ({ tip, shoulder, butt }) =>
  assembled([
    spearBlade([
      { u: shoulder - 0.012, half: 0.0125, thick: 0.0052 },
      { u: shoulder + 0.012, half: 0.0165, thick: 0.0056 },
      { u: lerp(shoulder, tip, 0.5), half: 0.0205, thick: 0.0056 },
      { u: lerp(shoulder, tip, 0.74), half: 0.0165, thick: 0.005 },
      { u: lerp(shoulder, tip, 0.91), half: 0.0075, thick: 0.0036 },
      { u: tip, half: 0.0004, thick: 0.0006 },
    ]),
    handle(butt, shoulder - 0.01, [
      { t: 0, half: 0.0085, thick: 0.003 },
      { t: 0.03, half: 0.0148, thick: 0.0036 },
      { t: 0.2, half: 0.0158, thick: 0.0036 },
      { t: 1, half: 0.0122, thick: 0.0034 },
    ], 'steel', 5),
    ...wrapped(lerp(butt, shoulder, 0.24), lerp(butt, shoulder, 0.86), 0.0148, 0.0086, 15),
    rivet(lerp(butt, shoulder, 0.115), 0, 0.0058, 0.0041, 'dark'),
    rivet(lerp(shoulder, tip, 0.16), 0, 0.0036, 0.0034, 'dark'),
    rivet(lerp(shoulder, tip, 0.29), 0, 0.0042, 0.0034, 'dark'),
  ]);

/** Cord wound round a grip: a run of soft ridges. */
const wrapped = (from: number, to: number, half: number, thick: number, turns: number): KnifePart[] => {
  const steps = turns * 4;
  const swells = Array.from({ length: steps + 1 }, (_, i): Swell => {
    const ridge = 0.86 + 0.14 * Math.abs(Math.sin((Math.PI * i) / 4));
    return { t: i / steps, half: half * ridge, thick: thick * ridge };
  });
  return [handle(from, to, swells, 'cord', 2.3, 'cord')];
};

/** Out of someone's kitchen: a long belly rising to the point, a bolster, and a wooden handle with three brass pins. */
const kitchen: Pattern = ({ tip, shoulder, butt }) =>
  assembled([
    ...blade([
      { u: shoulder, spine: 0.0135, grind: -0.004, edge: -0.0235, thick: 0.0034 },
      { u: lerp(shoulder, tip, 0.35), spine: 0.0135, grind: -0.005, edge: -0.0235, thick: 0.0032 },
      { u: lerp(shoulder, tip, 0.62), spine: 0.0125, grind: -0.004, edge: -0.0195, thick: 0.0028 },
      { u: lerp(shoulder, tip, 0.84), spine: 0.0085, grind: -0.001, edge: -0.011, thick: 0.0022 },
      { u: lerp(shoulder, tip, 0.95), spine: 0.0045, grind: 0.0005, edge: -0.0035, thick: 0.0014 },
      { u: tip, spine: 0.0008, grind: 0.0004, edge: 0, thick: 0.0004 },
    ]),
    handle(shoulder - 0.013, shoulder + 0.003, [{ t: 0, half: 0.0145, thick: 0.0092 }, { t: 0.5, half: 0.0148, thick: 0.0088 }, { t: 1, half: 0.0138, thick: 0.0045 }], 'steel', 3.4, 'bolster'),
    handle(butt, shoulder - 0.012, [
      { t: 0, off: -0.004, half: 0.0135, thick: 0.007 },
      { t: 0.04, off: -0.004, half: 0.0165, thick: 0.0095 },
      { t: 0.18, off: -0.002, half: 0.0165, thick: 0.0102 },
      { t: 0.5, half: 0.0138, thick: 0.0104 },
      { t: 0.8, half: 0.0145, thick: 0.0102 },
      { t: 1, half: 0.0145, thick: 0.0092 },
    ], 'wood'),
    ...[0.2, 0.5, 0.8].map((t) => rivet(lerp(butt, shoulder, t * 0.9), 0, 0.0033, 0.0109)),
  ]);

/** A slab of a thing: a square blade as deep as a hand, a hole to hang it by, a stout handle. */
const cleaver: Pattern = ({ tip, shoulder, butt }) =>
  assembled([
    ...blade([
      { u: shoulder, spine: 0.0165, grind: -0.024, edge: -0.034, thick: 0.0062 },
      { u: shoulder + 0.016, spine: 0.0185, grind: -0.033, edge: -0.0465, thick: 0.0062 },
      { u: lerp(shoulder, tip, 0.76), spine: 0.0225, grind: -0.031, edge: -0.0445, thick: 0.0058 },
      // The front corner is clipped to a point, or it could never stand in the ground.
      { u: lerp(shoulder, tip, 0.9), spine: 0.0145, grind: -0.012, edge: -0.021, thick: 0.0046 },
      { u: tip, spine: 0.0012, grind: 0.0002, edge: -0.0012, thick: 0.0008 },
    ]),
    rivet(lerp(shoulder, tip, 0.74), 0.0085, 0.0062, 0.0033, 'dark'),
    handle(shoulder - 0.012, shoulder + 0.002, [{ t: 0, half: 0.0172, thick: 0.0112 }, { t: 1, half: 0.0168, thick: 0.0095 }], 'brass', 3.4, 'collar'),
    handle(butt, shoulder - 0.011, [
      { t: 0, half: 0.0135, thick: 0.0092 },
      { t: 0.05, half: 0.0178, thick: 0.0122 },
      { t: 0.25, half: 0.0168, thick: 0.0122 },
      { t: 0.55, half: 0.0152, thick: 0.0114 },
      { t: 1, half: 0.0168, thick: 0.0112 },
    ], 'dark'),
    ...[0.25, 0.68].map((t) => rivet(lerp(butt, shoulder, t), 0, 0.0038, 0.0126)),
  ]);

/** A spike: a square needle of steel, a small disc of a guard, and a grip wound tight in cord. */
const needle: Pattern = ({ tip, shoulder, butt }) =>
  assembled([
    spearBlade([
      { u: shoulder, half: 0.0068, thick: 0.0122 },
      { u: lerp(shoulder, tip, 0.12), half: 0.0074, thick: 0.013 },
      { u: lerp(shoulder, tip, 0.6), half: 0.0052, thick: 0.0092 },
      { u: tip, half: 0.0003, thick: 0.0006 },
    ]),
    handle(shoulder - 0.006, shoulder + 0.002, [{ t: 0, half: 0.0152, thick: 0.0152 }, { t: 0.5, half: 0.0168, thick: 0.0168 }, { t: 1, half: 0.0135, thick: 0.0135 }], 'brass', 2, 'guard'),
    ...wrapped(butt + 0.013, shoulder - 0.006, 0.0118, 0.0106, 19),
    handle(butt, butt + 0.016, [{ t: 0, half: 0.0055, thick: 0.0055 }, { t: 0.3, half: 0.0118, thick: 0.0118 }, { t: 0.7, half: 0.0126, thick: 0.0126 }, { t: 1, half: 0.0095, thick: 0.0095 }], 'brass', 2, 'pommel'),
  ]);

/** A toy of a two-hander: a fullered blade, a long crossguard with flared ends, a leather grip and a round pommel. */
const greatsword: Pattern = ({ tip, shoulder, butt }) => {
  const arm = (side: 1 | -1): KnifePart => ({
    name: 'guard',
    finish: 'brass',
    // Built outwards from the blade; one arm is the other's mirror image, so its sections run the other way.
    mesh: facetedLoft(
      sided<readonly [number, number, number]>(side, [[0, 0.0088, 0.0105], [0.052, 0.0072, 0.0082], [0.07, 0.0115, 0.0095], [0.078, 0.0085, 0.007]]).map(([v, along, thick]): Section =>
        [[along, thick], [-along, thick], [-along, -thick], [along, -thick]].map(([u, y]): Vec3 => [shoulder + u! + v * 0.1, y!, side * v]),
      ),
    ),
  });
  return assembled([
    spearBlade([
      { u: shoulder, half: 0.0275, thick: 0.0092 },
      { u: lerp(shoulder, tip, 0.8), half: 0.0225, thick: 0.0078 },
      { u: lerp(shoulder, tip, 0.93), half: 0.013, thick: 0.0056 },
      { u: tip, half: 0.0005, thick: 0.0008 },
    ]),
    handle(shoulder, lerp(shoulder, tip, 0.56), [{ t: 0, half: 0.0052, thick: 0.0049 }, { t: 0.9, half: 0.0046, thick: 0.0044 }, { t: 1, half: 0.0015, thick: 0.0032 }], 'dark', 4, 'fuller'),
    arm(1),
    arm(-1),
    ...wrapped(butt + 0.026, shoulder - 0.007, 0.0138, 0.0122, 17),
    handle(butt, butt + 0.03, [{ t: 0, half: 0.009, thick: 0.007 }, { t: 0.25, half: 0.0195, thick: 0.0145 }, { t: 0.65, half: 0.0195, thick: 0.0145 }, { t: 1, half: 0.011, thick: 0.0095 }], 'brass', 2, 'pommel'),
  ]);
};

const sided = <T>(side: 1 | -1, sections: readonly T[]): readonly T[] => (side === 1 ? sections : [...sections].reverse());

const PATTERNS: Readonly<Record<string, Pattern>> = { thrower, kitchen, cleaver, needle, greatsword };

/** The pattern a spec is made to: its own knife's, or — for a tuned one — the nearest in length and weight. */
const patternOf = (spec: KnifeSpec): Pattern => {
  const differs = (other: KnifeSpec) => Math.abs(Math.log(other.bladeLength / spec.bladeLength)) + Math.abs(Math.log(other.mass / spec.mass));
  const nearest = KNIVES.reduce((best, knife) => (differs(knife.spec) < differs(best.spec) ? knife : best));
  return PATTERNS[nearest.id] ?? thrower;
};

/** How far a knife's outline reaches along and across it, for framing it on screen. */
export const knifeReach = (parts: readonly KnifePart[]): { readonly along: Vec2; readonly across: Vec2 } => {
  const every = parts.flatMap(({ mesh }) => mesh.positions);
  const range = (axis: number): Vec2 => {
    const values = every.filter((_, i) => i % 3 === axis);
    return [values.reduce((a, b) => Math.min(a, b), Infinity), values.reduce((a, b) => Math.max(a, b), -Infinity)];
  };
  return { along: range(0), across: range(2) };
};
