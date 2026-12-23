"use client";

import { useEffect } from "react";

/*
 * The 3D key on the sign-in screens unlocks the shop over and over: it waits, goes into the
 * lock, turns, the sign says Open for a while, and it all goes back. While a form is being
 * sent the shop stays open. GATE: IDEA-WP-22-13
 */

/** Seconds the key waits outside, takes to unlock, stays open, and takes to lock up again. */
const WAIT = 1.2;
const UNLOCK = 2.8;
const STAY = 2.2;
const LOCK = 2.4;

export const ROUND = WAIT + UNLOCK + STAY + LOCK;
/** The moment of the round when the shop has just opened. */
export const OPENED = WAIT + UNLOCK;

/** Where the key is this many seconds into the loop: 0 waiting, 1 in the lock, 2 turned. */
export function keyAt(seconds: number): number {
  const t = seconds % ROUND;
  if (t < WAIT) return 0;
  if (t < OPENED) return ((t - WAIT) / UNLOCK) * 2;
  if (t < OPENED + STAY) return 2;
  return 2 - ((t - OPENED - STAY) / LOCK) * 2;
}

let sending = false;
let told: ((sending: boolean) => void) | null = null;

/** The picture calls this to hear when a form is being sent, starting with now. */
export function followForm(listen: (sending: boolean) => void): () => void {
  told = listen;
  listen(sending);
  return () => {
    if (told === listen) told = null;
  };
}

/** The form on screen says here whether it is being sent. */
export function useOpenShop(pending: boolean) {
  useEffect(() => {
    sending = pending;
    told?.(pending);
    return () => {
      sending = false;
      told?.(false);
    };
  }, [pending]);
}
