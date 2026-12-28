import { describe, expect, it } from 'vitest';
import { LOBBY, routeIn, searchFor, type Route } from './route.js';

describe('routes', () => {
  const routes: readonly Route[] = [LOBBY, { at: 'play', kind: 'bots' }, { at: 'play', kind: 'pass' }, { at: 'practice' }, { at: 'room', code: 'yard42' }];
  it('come back from the address they were written to', () => {
    for (const route of routes) expect(routeIn(searchFor(route))).toEqual(route);
  });
  it('fall back to the lobby', () => {
    expect(routeIn('?play=chess&room=!!')).toEqual(LOBBY);
  });
});
