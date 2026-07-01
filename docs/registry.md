# Registry (bring your own search)

ardkit's registry layer is a **thin protocol wrapper**: it owns the ARD wire
contract — request parsing, filter semantics (OR within a key, AND across keys),
opaque pagination tokens, federation modes, error codes and response shaping —
and delegates ranking to _your_ search backend.

## The contract

```ts
import type { SearchProvider, SearchQuery, SearchPage, FacetResult, ListResult } from "ardkit-ai";

const provider: SearchProvider = {
  async search(query: SearchQuery, { pageSize, pageToken }): Promise<SearchPage> {
    const hits = await myVectorDb.query(query.text, { filter: query.filter, k: pageSize });
    return { items: hits.map((h) => ({ entry: h.card, score: h.score })) };
  },

  // optional — omit to return HTTP 501
  async explore(query, fields): Promise<Record<string, FacetResult>> {
    /* ... */
  },
  async listAgents({ filter, orderBy, pageSize, pageToken }): Promise<ListResult> {
    /* ... */
  },
};
```

Only `search` is required — `SearchProvider` is a structural interface, so any
object with the right methods works.

## Wire it up

```ts
// app/api/ard/[...ard]/route.ts
import { createRegistryCatchAll } from "ardkit-ai/next";
import { RegistryService, InMemorySearchProvider } from "ardkit-ai";
import { catalog } from "@/lib/catalog";

const service = new RegistryService(
  new InMemorySearchProvider(catalog.entries), // swap for your engine
  { source: "https://acme.com/api/ard/" },
);

export const { GET, POST } = createRegistryCatchAll(service);
// -> POST /api/ard/search, POST /api/ard/explore, GET /api/ard/agents
```

`explore` and `listAgents` are optional — omit them and those endpoints return
HTTP 501, as the spec allows.

## Reuse the built-in semantics

Implementing `search` from scratch? The exported helpers do the spec-defined
filtering and faceting for you, so you only add ranking:

```ts
import { filterEntries, scoreAndSort, facetEntries } from "ardkit-ai";

const provider: SearchProvider = {
  async search(query, { pageSize }) {
    const matched = filterEntries(entries, query.filter);
    const ranked = scoreAndSort(query.text, matched); // or your own scorer
    return { items: ranked.slice(0, pageSize) };
  },
};
```

`InMemorySearchProvider` is a complete reference implementation built on these
helpers — good for tests and demos; swap it for a real engine in production.

## Federation & referrals

```ts
new RegistryService(provider, {
  source: "https://registry.acme.com/ard/",
  referrals: [
    {
      identifier: "urn:air:nlweb.ai:registry:public",
      displayName: "Public Finder",
      type: "application/ai-registry+json",
      url: "https://finder.nlweb.ai/search",
    },
  ],
});
```

Referrals are returned in the `referrals` (and offered in `auto`) federation
modes, and omitted in `none`.
