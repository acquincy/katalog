/**
 * Transport factory (KATALOG.md §13.7.3): WA_TRANSPORT=cloud -> CloudApiTransport, sim -> SimTransport.
 * `APP_ENV=prod` refuses the simulator (config.ts rejects it at boot; SimTransport also refuses).
 */
import type { Config } from '@katalog/platform';
import type { Transport } from '../contract.js';
import { CloudApiTransport } from './cloud.js';
import { FileSimStore, SimTransport, type SimStore } from './sim.js';

export interface CreateTransportOptions {
  /** Store for the simulator transport (default: FileSimStore at `.data/sim/outbound.jsonl`). */
  simStore?: SimStore;
}

export function createTransport(
  config: Pick<Config, 'APP_ENV' | 'WA_TRANSPORT' | 'WA_GRAPH_VERSION' | 'WA_ACCESS_TOKEN'>,
  opts: CreateTransportOptions = {},
): Transport {
  if (config.WA_TRANSPORT === 'sim') {
    return new SimTransport({ appEnv: config.APP_ENV, store: opts.simStore ?? new FileSimStore() });
  }
  return new CloudApiTransport({ graphVersion: config.WA_GRAPH_VERSION, accessToken: config.WA_ACCESS_TOKEN });
}
