/** §13.3 rule 1 is enforced: dependency-cruiser rejects a deep import into modules/x/internal/*. */
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { cruise } from 'dependency-cruiser';

const require = createRequire(import.meta.url);
const config = require('../../.dependency-cruiser.cjs') as { forbidden: unknown[]; options: Record<string, unknown> };

describe('dependency-cruiser boundary rules', () => {
  it('flags modules/beta -> modules/alpha/internal/* and allows the index import', async () => {
    const result = await cruise(['test/fixtures/depcruise'], {
      ruleSet: { forbidden: config.forbidden } as never,
      tsPreCompilationDeps: true,
      doNotFollow: { path: 'node_modules' },
      validate: true,
    } as never);
    const output = result.output as { summary: { violations: Array<{ rule: { name: string }; from: string; to: string }> } };
    const v = output.summary.violations.filter((x) => x.rule.name === 'module-only-via-index');
    expect(v).toHaveLength(1);
    expect(v[0]!.from).toMatch(/modules\/beta\/index\.ts$/);
    expect(v[0]!.to).toMatch(/modules\/alpha\/internal\/secret\.ts$/);
  }, 60_000);
});
