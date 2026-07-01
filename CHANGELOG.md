# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project adheres
to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- `createArd({ catalog, registry })` — returns grouped Next.js handlers
  (`wellKnown`, `robots`, `registry`) so each App-Router route file is a single
  re-export. Registry routes return `501` when no registry is supplied.
- `remoteCatalog(url, opts)` — a `CatalogSource` that fetches the manifest from a
  backend origin with Next.js `revalidate` (stale-while-revalidate), a timeout and
  an optional `fallback`, for the content-origin / edge-publisher split.
- `ardCatalogRoute` now emits a weak `ETag` + `Cache-Control`
  (`DEFAULT_CATALOG_CACHE`) and answers conditional `If-None-Match` with `304`.

### Fixed

- `InMemorySearchProvider` pagination tokens use Web-standard `btoa`/`atob`
  (base64url) instead of Node's `Buffer`, so they work on Edge/Workers runtimes.

### Removed

- The `ardkit` CLI. Validation is available as a library call (`validateManifest`).

### Initial

- Initial release of `ardkit` for TypeScript/Node.
- Zod schemas + inferred types for `ai-catalog.json` (`specVersion 1.0`).
- `Catalog` builder with URN minting and `addMcpServer` / `addA2aAgent` /
  `addSkill` / `addRegistry` helpers.
- Adapters: `fromMcpServer` / `fromMcpHandler`, `fromA2aAgent` / `fromA2aCard`.
- Next.js (App Router) integration: `createArd`, `ardCatalogRoute`, `robotsRoute`,
  `withAgentmap`, `createRegistryRoutes`, `createRegistryCatchAll` (Web
  `Request`/`Response`, Edge-compatible).
- Registry layer: `SearchProvider`, `RegistryService`, `InMemorySearchProvider`,
  filter/facet/score helpers.
- Discovery helpers (robots `Agentmap`, `<link>`, DNS records).
- Ajv (draft 2020-12) conformance validation against the vendored ARD schema.
- ESM + CJS + type declarations via tsup.
