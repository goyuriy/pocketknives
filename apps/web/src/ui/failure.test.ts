import { describe, expect, it } from 'vitest';
import { failureFor } from './failure.js';

describe('failureFor', () => {
  it('says when it is the browser that has no 3D', () => {
    expect(failureFor(new Error('WebGL not supported')).title).toBe('No 3D graphics here');
  });

  it('has something to say about anything else that can be thrown', () => {
    for (const thrown of [new Error('x is not a function'), 'text', null, undefined]) expect(failureFor(thrown).title).toBe('Something broke');
  });
});
