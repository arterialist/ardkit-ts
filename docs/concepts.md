# Concepts

## How ardkit maps to the ARD spec

| ARD concept                             | ardkit-ai                                                       |
| --------------------------------------- | --------------------------------------------------------------- |
| `ai-catalog.json` manifest              | `Catalog` builder, `catalog.toManifest()` / `catalog.toJSON()`  |
| Host info                               | `HostInfo`                                                      |
| Catalog entry                           | `CatalogEntry`                                                  |
| Trust manifest                          | `TrustManifest`, `Attestation`, `ProvenanceLink`, `TrustSchema` |
| URN `urn:air:<publisher>:<ns>:<name>`   | `makeUrn()` (auto in the builder)                               |
| Media types                             | `mediaTypes` (`AI_CATALOG`, `MCP_SERVER_CARD`, …)               |
| Well-known publishing                   | `createArd(...)` / `ardCatalogRoute(...)` (`ardkit-ai/next`)    |
| Discovery hints (robots / link / DNS)   | `augmentRobots`, `linkTag`, `dnsRecords`                        |
| `POST /search` `/explore` `GET /agents` | `RegistryService` + `createRegistryCatchAll` (`ardkit-ai/next`) |
| JSON Schema conformance                 | `validateManifest` / `assertValid` (vendored schema, Ajv)       |

## Value-or-reference

Every entry carries **exactly one** of `url` (a link to the artifact document) or
`data` (the inline artifact). The Zod schema enforces this, matching the spec's
`oneOf`.

## Discovery is not invocation

ARD — and ardkit — sit entirely _before_ invocation: they help a client find the
right resource. Authentication and the actual call happen over the artifact's own
protocol (MCP, A2A, …). The registry relevance `score` is **not** a trust or
safety rating.

## Web-standard, Edge-ready

The `ardkit-ai/next` handlers are built on the Web `Request`/`Response` API, so
they have no hard dependency on `next` and run on the Edge runtime. Pagination
tokens use base64url (`btoa`/`atob`), not Node's `Buffer`, so they work on
Edge/Workers too.

## Conformance

The schema under `schemas/` is vendored verbatim from
[`ards-project/ard-spec`](https://github.com/ards-project/ard-spec). The test
suite validates the builder's output — and the spec's own example catalogs —
against `ai-catalog.schema.json` with Ajv (draft 2020-12).
