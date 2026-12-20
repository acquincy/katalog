/**
 * Reachability probes so integration tests that need REAL Postgres/Redis skip cleanly (reported as
 * skipped, not failed) when Docker is not running (§13.7 integration layer; WP-01 acceptance).
 */
import { connect } from 'node:net';

export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgres://katalog:katalog@localhost:5432/katalog';
export const TEST_REDIS_URL = process.env.TEST_REDIS_URL ?? 'redis://localhost:6379';

export function tcpReachable(url: string, timeoutMs = 400): Promise<boolean> {
  const u = new URL(url);
  const port = Number(u.port || (u.protocol.startsWith('redis') ? 6379 : 5432));
  return new Promise((resolve) => {
    const socket = connect({ host: u.hostname, port });
    const done = (ok: boolean) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
  });
}
