import { useCallback, useEffect, useState } from 'react';
import { routeIn, searchFor, type Route } from '../route.js';

/**
 * Where the page is, kept in its address: a reload stays put, a link goes
 * straight there, and the browser's back button works.
 *
 * Effectful: reads the address and pushes to the browser's history.
 */
export const useRoute = (): [Route, (route: Route) => void] => {
  const [route, setRoute] = useState(() => routeIn(window.location.search));
  useEffect(() => {
    const moved = () => setRoute(routeIn(window.location.search));
    window.addEventListener('popstate', moved);
    return () => window.removeEventListener('popstate', moved);
  }, []);
  const go = useCallback((next: Route) => {
    window.history.pushState(null, '', `${window.location.pathname}${searchFor(next)}`);
    setRoute(next);
  }, []);
  return [route, go];
};
