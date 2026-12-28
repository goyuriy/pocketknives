import { describe, expect, it } from 'vitest';
import type { Attempt } from '../../playback/attempts.js';
import { throwCall } from './throwCall.js';

const about = { arenaArea: 100, nameOf: (id: string) => `Mr ${id}`, knockedOut: false, you: null };
const attempt = (changes: object): Attempt => ({ verdict: { stuck: true, outcome: 'stuck' }, outcome: null, intent: { drift: 0 }, ...changes }) as unknown as Attempt;
const claimed = { kind: 'claimed', gainedArea: 12.4, victimId: 'Blue' };

describe('calling a throw', () => {
  it('says how much was won, and from whom', () => {
    expect(throwCall(attempt({ outcome: claimed }), about)).toEqual({ headline: '+12%', why: 'Taken from Mr Blue', mood: 'won' });
  });
  it('speaks to the player it happened to', () => {
    expect(throwCall(attempt({ outcome: claimed }), { ...about, you: 'Blue' }).why).toBe('Taken from you');
    expect(throwCall(attempt({ outcome: claimed }), { ...about, you: 'Blue', knockedOut: true }).headline).toBe('You are out!');
  });
  it('makes more of a knock-out', () => {
    expect(throwCall(attempt({ outcome: claimed }), { ...about, knockedOut: true })).toMatchObject({ headline: 'Mr Blue is out!', mood: 'out' });
  });
  it('tells a good stick that won nothing from a bad throw, and owns up to a crooked push', () => {
    expect(throwCall(attempt({ outcome: { kind: 'miss', reason: 'own_territory' } }), about).mood).toBe('stuck');
    const flat = throwCall(attempt({ verdict: { stuck: false, outcome: 'flat' }, intent: { drift: 0.4 } }), about);
    expect(flat.mood).toBe('missed');
    expect(flat.why).toContain('right');
  });
});
