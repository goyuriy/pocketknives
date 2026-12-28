import { roomCodeIn } from './session/roomLink.js';

/** Where in the game the page's address says it is. */
export type Route =
  | { readonly at: 'lobby' }
  /** Setting up and playing a match on this screen. */
  | { readonly at: 'play'; readonly kind: 'bots' | 'pass' }
  | { readonly at: 'practice' }
  | { readonly at: 'room'; readonly code: string };

export const LOBBY: Route = { at: 'lobby' };

/** The route a query string names; anything unknown is the lobby. */
export const routeIn = (search: string): Route => {
  const code = roomCodeIn(search);
  if (code) return { at: 'room', code };
  const play = new URLSearchParams(search).get('play');
  if (play === 'bots' || play === 'pass') return { at: 'play', kind: play };
  return play === 'practice' ? { at: 'practice' } : LOBBY;
};

/** The query string that names a route. */
export const searchFor = (route: Route): string => {
  switch (route.at) {
    case 'lobby':
      return '';
    case 'play':
      return `?play=${route.kind}`;
    case 'practice':
      return '?play=practice';
    case 'room':
      return `?room=${route.code}`;
  }
};
