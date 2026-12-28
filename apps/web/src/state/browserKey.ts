const KEY = 'pocketknives.key';

/**
 * This tab's own key to its seat in a room: what the room knows it by after a
 * reload or a lost signal. Kept for the tab, not the browser, so two tabs are
 * two players.
 *
 * Effectful: reads and writes `sessionStorage`, and draws randomness. Without
 * storage the key lasts as long as the page.
 */
export const browserKey = (): string => {
  const fresh = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
  try {
    const kept = window.sessionStorage.getItem(KEY);
    if (kept) return kept;
    window.sessionStorage.setItem(KEY, fresh);
  } catch {
    // Not kept: a reload will be a new player.
  }
  return fresh;
};
