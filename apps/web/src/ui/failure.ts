/** What to tell a player when the game cannot go on: what happened, and what they can do about it. */
export type Failure = { readonly title: string; readonly advice: string };

/** Puts whatever was thrown into words. Babylon says "WebGL not supported" when there is no 3D to draw with. */
export const failureFor = (error: unknown): Failure =>
  /webgl/i.test(error instanceof Error ? error.message : String(error))
    ? { title: 'No 3D graphics here', advice: 'The game needs WebGL, and this browser did not give it any. Close other tabs and reload, or try another browser.' }
    : { title: 'Something broke', advice: 'The game tripped over itself. Your level and knives are safe.' };
