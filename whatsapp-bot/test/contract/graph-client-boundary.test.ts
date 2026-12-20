/**
 * §13.3 rule 3 / §13.6 rule 5: only modules/notify may use the Graph messages client (CloudApiTransport).
 * WP-03 acceptance: "Lint fails if the Graph messages client is imported outside modules/notify".
 */
import { describe, expect, it } from 'vitest';
import { ESLint } from 'eslint';

const eslint = new ESLint({ cwd: process.cwd() });
const lint = async (filePath: string, code: string) => {
  const [r] = await eslint.lintText(code, { filePath });
  return (r?.messages ?? []).filter((m) => m.ruleId === 'no-restricted-imports').map((m) => m.message);
};

describe('Graph messages client boundary (ESLint no-restricted-imports)', () => {
  it('rejects CloudApiTransport from @katalog/wa or @katalog/notify outside notify', async () => {
    expect(await lint('modules/orders/x.ts', "import { CloudApiTransport } from '@katalog/wa';\nexport const x = CloudApiTransport;\n")).toHaveLength(1);
    expect(await lint('apps/worker/x.ts', "import { createCloudApiTransport } from '@katalog/notify';\nexport const x = createCloudApiTransport;\n")).toHaveLength(1);
  }, 60_000);

  it('rejects a deep import of notify/transports from another module or app', async () => {
    expect(await lint('modules/orders/x.ts', "import { CloudApiTransport } from '../notify/transports/cloud.js';\nexport const x = CloudApiTransport;\n")).toHaveLength(1);
    expect(await lint('apps/sim/x.ts', "import * as c from '../../modules/notify/transports/cloud.js';\nexport const x = c;\n")).toHaveLength(1);
  }, 60_000);

  it('allows it inside modules/notify, and allows notify.send() everywhere', async () => {
    expect(await lint('modules/notify/x.ts', "import { CloudApiTransport } from './transports/cloud.js';\nexport const x = CloudApiTransport;\n")).toEqual([]);
    expect(await lint('modules/orders/x.ts', "import { send } from '@katalog/notify';\nexport const x = send;\n")).toEqual([]);
  }, 60_000);
});
