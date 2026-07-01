# Quickstart

## 1. Build a catalog

```ts
// lib/catalog.ts
import { Catalog } from "ardkit-ai";

export const catalog = new Catalog({
  host: "Acme AI",
  publisher: "acme.com",
  identifier: "did:web:acme.com",
});
catalog.addMcpServer({
  name: "Billing",
  url: "https://acme.com/mcp",
  capabilities: ["create_invoice", "list_invoices"],
  representativeQueries: ["create an invoice", "show unpaid invoices"],
});
catalog.addA2aAgent({
  name: "Support Agent",
  url: "https://acme.com/a2a/support",
  representativeQueries: ["open a support ticket", "check ticket status"],
});
```

URNs are minted from `publisher` automatically (`urn:air:acme.com:mcp:billing`).
Pass `identifier` to set the host identity explicitly.

## 2. Serve it on Next.js (App Router)

Define your handlers once with `createArd`, then each route file is a one-line
re-export — App Router needs the files, but there's no CLI and no codegen:

```ts
// lib/ard.ts
import { createArd } from "ardkit-ai/next";
import { catalog } from "@/lib/catalog";

export const ard = createArd({ catalog /*, registry */ });
```

```ts
// app/.well-known/ai-catalog.json/route.ts
import { ard } from "@/lib/ard";
export const { GET } = ard.wellKnown;
```

```ts
// app/robots.txt/route.ts
import { ard } from "@/lib/ard";
export const { GET } = ard.robots; // emits an `Agentmap:` directive
```

The manifest is served with `Content-Type: application/json` and
`Access-Control-Allow-Origin: *` so crawlers can fetch it cross-origin.

> **Prefer the individual helpers?** `ardCatalogRoute`, `robotsRoute` and
> `createRegistryCatchAll` are exported from `ardkit-ai/next` too — `createArd`
> is just a thin grouping over them.

## 3. Validate

```ts
import { validateManifest } from "ardkit-ai";

validateManifest(catalog.toManifest()); // [] when it conforms to ai-catalog v1.0
```

`isValid(manifest)` returns a boolean and `assertValid(manifest)` throws a
`CatalogValidationError` — pick whichever fits your call site.

## Apex discovery for a backend on another host

When the catalog's source of truth lives on a backend (`api.example.com`) but
discovery must answer on the apex (`example.com`), serve the catalog _document_
from the backend and consume it from the apex with `remoteCatalog` — edge-cached
via Next.js `revalidate`, with a timeout and a `fallback` so apex discovery never
hard-depends on backend uptime:

```ts
// apex app: app/.well-known/ai-catalog.json/route.ts
import { ardCatalogRoute, remoteCatalog } from "ardkit-ai/next";
import { staticManifest } from "@/lib/fallback";

export const revalidate = 300; // route-level ISR
export const GET = ardCatalogRoute(
  remoteCatalog("https://api.example.com/api/ard/ai-catalog.json", {
    fallback: staticManifest,
  }),
);
```

`ardCatalogRoute` adds a weak `ETag` + `Cache-Control` and answers
`If-None-Match` with `304`. Entry `url`s still point at the backend; only the
manifest's hosting host and identity are the apex.

## Other discovery hints

```ts
import { linkTag, dnsRecords } from "ardkit-ai";

linkTag("https://acme.com/.well-known/ai-catalog.json");
// -> <link rel="ai-catalog" href="...">

dnsRecords("acme.com", {
  catalogUrl: "https://acme.com/.well-known/ai-catalog.json",
});
// -> ["_catalog._agents.acme.com. IN TXT \"url=...\""]
```
