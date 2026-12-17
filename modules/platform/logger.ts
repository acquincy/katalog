/**
 * Logger - KATALOG.md §13.5 (secret handling), §13.6 rule 13.
 *
 * Structured JSON logs (pino), correlated by trace_id, redacted:
 *  - by key name: *token*, *secret*, pin*, account_number, authorization, password -> "[REDACTED]"
 *  - phones are masked to 234803****567 anywhere they appear (values and message strings).
 * Log events are named (wa.inbound.received, order.transition, notify.sent, payment.verified) and
 * passed as the `evt` field.
 */
import { pino, type DestinationStream, type Logger as PinoLogger, type LoggerOptions } from 'pino';

export type Logger = PinoLogger;

const SECRET_KEY_RE = /token|secret|^pin|_pin$|pin_hash|account_number|accountnumber|authorization|password|private_key|pem$|cookie/i;
/** Nigerian (and other) E.164-without-plus phone numbers: 13 digits starting 234, or 11-digit local 0XXXXXXXXXX. */
const PHONE_RE = /(?<![0-9])(234[0-9]{3})([0-9]{4})([0-9]{3})(?![0-9])/g;
const LOCAL_PHONE_RE = /(?<![0-9])(0[789][01][0-9])([0-9]{4})([0-9]{3})(?![0-9])/g;

/** 2348031234567 -> 234803****567 (§13.5). Also masks local 08031234567 -> 0803****567. */
export function maskPhones(s: string): string {
  return s.replace(PHONE_RE, '$1****$3').replace(LOCAL_PHONE_RE, '$1****$3');
}

/** Deep-copy `value` with secrets redacted and phones masked. Handles cycles and Buffers. */
export function redactDeep(value: unknown, seen: WeakSet<object> = new WeakSet()): unknown {
  if (typeof value === 'string') return maskPhones(value);
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Date) return value;
  if (Buffer.isBuffer(value)) return `[Buffer ${value.length} bytes]`;
  if (value instanceof Error) {
    return { type: value.name, message: maskPhones(value.message), stack: value.stack ? maskPhones(value.stack) : undefined };
  }
  if (seen.has(value)) return '[Circular]';
  seen.add(value);
  if (Array.isArray(value)) return value.map((v) => redactDeep(v, seen));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = SECRET_KEY_RE.test(k) && v !== null && v !== undefined ? '[REDACTED]' : redactDeep(v, seen);
  }
  return out;
}

export interface LoggerConfig {
  level?: LoggerOptions['level'];
  service?: string;
  pretty?: boolean;
}

/** `destination` is for tests; by default logs go to stdout as JSON. */
export function createLogger(cfg: LoggerConfig = {}, destination?: DestinationStream): Logger {
  const opts: LoggerOptions = {
    level: cfg.level ?? 'info',
    base: { service: cfg.service ?? 'katalog' },
    timestamp: pino.stdTimeFunctions.isoTime,
    messageKey: 'msg',
    formatters: {
      level: (label) => ({ level: label }),
      log: (obj) => redactDeep(obj) as Record<string, unknown>,
    },
    hooks: {
      logMethod(args, method) {
        const masked = args.map((a) => (typeof a === 'string' ? maskPhones(a) : a)) as Parameters<typeof method>;
        method.apply(this, masked);
      },
    },
  };
  if (cfg.pretty) {
    return pino({ ...opts, transport: { target: 'pino-pretty', options: { colorize: true } } });
  }
  return destination ? pino(opts, destination) : pino(opts);
}

/** A logger that discards everything - default for tests. */
export const silentLogger: Logger = pino({ level: 'silent' });
