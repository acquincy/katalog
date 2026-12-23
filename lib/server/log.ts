/**
 * Logs an error without what it carries: Postgres puts the whole row it refused in `detail`,
 * phone number and all (CLAUDE.md rule 13). GATE: IDEA-WP-22-19
 */
export function logError(what: string, err: unknown): void {
  console.error(what, err instanceof Error ? (err.stack ?? err.message) : typeof err);
}
