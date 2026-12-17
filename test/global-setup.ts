/** Vitest global setup: build the PGlite snapshots once (see test/helpers/pglite-template.ts). */
import { buildPgliteTemplates } from './helpers/pglite-template.js';

export default async function setup(): Promise<void> {
  await buildPgliteTemplates();
}
