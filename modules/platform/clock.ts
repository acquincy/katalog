/**
 * Clock - KATALOG.md §13.6 rule 10, §13.7.3 (simulator time travel).
 *
 * Store timestamptz in UTC; display in Africa/Lagos (WAT, UTC+1, no DST).
 * Expiry/TTL decisions use database now() inside the transaction - this clock is for the app side
 * (scheduling delays, log stamps, window checks) and is injectable so tests and the simulator can
 * move time.
 */

export interface Clock {
  now(): Date;
}

export const systemClock: Clock = { now: () => new Date() };

/** Test/simulator clock. Starts at a fixed instant and only moves when told to. */
export class FakeClock implements Clock {
  #ms: number;
  constructor(start: Date | string | number = '2026-12-17T09:00:00.000Z') {
    this.#ms = new Date(start).getTime();
  }
  now(): Date {
    return new Date(this.#ms);
  }
  set(t: Date | string | number): void {
    this.#ms = new Date(t).getTime();
  }
  advance(ms: number): Date {
    this.#ms += ms;
    return this.now();
  }
  advanceMinutes(m: number): Date {
    return this.advance(m * 60_000);
  }
  advanceHours(h: number): Date {
    return this.advance(h * 3_600_000);
  }
}

export const DISPLAY_TIME_ZONE = 'Africa/Lagos';

const timeFmt = new Intl.DateTimeFormat('en-NG', { timeZone: DISPLAY_TIME_ZONE, hour: 'numeric', minute: '2-digit', hour12: true });
const dateTimeFmt = new Intl.DateTimeFormat('en-NG', {
  timeZone: DISPLAY_TIME_ZONE,
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

/** "2:05pm" in WAT - the style used in the §8 message catalogue ("KT-4821 expired at 2:05pm"). */
export function formatWatTime(d: Date): string {
  return timeFmt
    .format(d)
    .replace(/\s/g, '')
    .toLowerCase();
}

/** "17 Dec, 2:05pm" in WAT. */
export function formatWatDateTime(d: Date): string {
  const parts = dateTimeFmt.formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('day')} ${get('month')}, ${formatWatTime(d)}`;
}

/** ISO date (YYYY-MM-DD) of the instant in WAT - for "orders today" style buckets. */
export function watDate(d: Date): string {
  const wat = new Date(d.getTime() + 60 * 60_000); // WAT = UTC+1, no DST
  return wat.toISOString().slice(0, 10);
}
