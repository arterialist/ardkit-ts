# Contributing to ardkit

Thanks for helping make agentic resources discoverable!

## Dev setup

```bash
pnpm install
```

## Before you push

```bash
pnpm lint
pnpm format:check
pnpm typecheck
pnpm test
pnpm build
```

## Guidelines

- The zod schemas in `src/schema.ts` are the single source of truth — TypeScript
  types are inferred from them. New entry fields must round-trip through
  `validateManifest` against the vendored JSON Schema; add a conformance test.
- The `ardkit/next` handlers must stay on the Web `Request`/`Response` API (no
  hard `next` import) so they keep working on the Edge runtime.
- Don't hand-edit `schemas/*` — they're vendored from
  [`ards-project/ard-spec`](https://github.com/ards-project/ard-spec).
- Update `CHANGELOG.md` under `[Unreleased]`.

## Releasing

1. Bump the version in `package.json` and `src/cli.ts`, move the changelog section.
2. Tag and create a GitHub Release — `release-npm.yml` publishes to npm with
   provenance (set the `NPM_TOKEN` secret, or switch to OIDC trusted publishing).
