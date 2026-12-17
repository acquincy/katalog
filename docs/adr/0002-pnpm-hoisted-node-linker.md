# ADR 0002 - pnpm `node-linker=hoisted`

- Status: proposed (awaiting lead engineer)
- Date: 2026-12-17
- Gate: IDEA-WP-01-8 (verdict ALIGNED)
- Spec: §13.4 l.5191 (30-minute setup target)

## Context

On Windows, pnpm's isolated layout puts `esbuild.exe` beyond MAX_PATH (260 chars) in deep workspace paths, so `tsx` and esbuild fail with ENOENT.

## Decision

`.npmrc` sets `node-linker=hoisted` and `engine-strict=true`.

## Consequences

Phantom dependencies become possible; `pnpm depcheck` and dependency-cruiser's `not-to-unresolvable` rule must stay in CI. The lockfile deny-list (§13.6 rule 15) is unaffected. Revisit if the repo moves to a short path or Windows long-path support is guaranteed on all developer machines.
