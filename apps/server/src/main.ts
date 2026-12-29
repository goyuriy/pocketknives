import { existsSync } from 'node:fs';
import { startRoomServer } from './server.js';

if (existsSync('.env')) process.loadEnvFile('.env');

/** Where the room server listens unless `PORT` says otherwise; the web app looks for it here too. */
const DEFAULT_PORT = 8787;

const server = await startRoomServer(Number(process.env.PORT) || DEFAULT_PORT);
console.log(`Pocket Knives rooms on :${server.port}`);

// A host stops a process by asking first: hang up properly, so players' screens know at once.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void server.close().then(() => process.exit(0)));
}
