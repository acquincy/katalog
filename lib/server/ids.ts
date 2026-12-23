import { randomBytes } from "node:crypto";

/** UUIDv7: time-ordered ids, as the naming contract asks for internally. */
export function uuidv7(): string {
  const bytes = randomBytes(16);
  // 48-bit millisecond timestamp, big-endian (division, since >> is 32-bit in JS).
  let ts = Date.now();
  for (let i = 5; i >= 0; i--) {
    bytes[i] = ts % 256;
    ts = Math.floor(ts / 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
