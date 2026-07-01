import { describe, expect, it } from "vitest";

import { Catalog } from "../src/catalog.js";
import {
  ardCatalogRoute,
  createArd,
  createRegistryCatchAll,
  remoteCatalog,
  robotsRoute,
} from "../src/integrations/next.js";
import { InMemorySearchProvider } from "../src/registry/memory.js";
import { RegistryService } from "../src/registry/service.js";
import { validateManifest } from "../src/validation.js";

function catalog() {
  const cat = new Catalog({
    host: "Acme AI",
    publisher: "acme.com",
    identifier: "did:web:acme.com",
  });
  cat.addMcpServer({
    name: "Weather",
    url: "https://acme.com/mcp/weather",
    capabilities: ["WeatherTool"],
    tags: ["weather"],
    representativeQueries: ["weather in Chicago", "forecast Seattle"],
  });
  return cat;
}

describe("next integration", () => {
  const wellKnownReq = (etag?: string) =>
    new Request("https://acme.com/.well-known/ai-catalog.json", {
      headers: etag ? { "if-none-match": etag } : undefined,
    });

  it("serves the well-known manifest with CORS + caching headers", async () => {
    const handler = ardCatalogRoute(catalog());
    const res = await handler(wellKnownReq());
    expect(res.headers.get("content-type")).toContain("application/json");
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect(res.headers.get("cache-control")).toContain("stale-while-revalidate");
    expect(res.headers.get("etag")).toBeTruthy();
    expect(validateManifest(await res.json())).toEqual([]);
  });

  it("returns 304 when If-None-Match matches the ETag", async () => {
    const handler = ardCatalogRoute(catalog());
    const first = await handler(wellKnownReq());
    const etag = first.headers.get("etag")!;
    const second = await handler(wellKnownReq(etag));
    expect(second.status).toBe(304);
  });

  it("remoteCatalog fetches an origin manifest and falls back on failure", async () => {
    const manifest = catalog().toManifest();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(JSON.stringify(manifest), {
        headers: { "content-type": "application/json" },
      })) as typeof fetch;
    try {
      const source = remoteCatalog("https://api.acme.com/api/ard/ai-catalog.json", {
        validate: true,
      });
      const handler = ardCatalogRoute(source);
      const res = await handler(wellKnownReq());
      expect(validateManifest(await res.json())).toEqual([]);
    } finally {
      globalThis.fetch = originalFetch;
    }

    // Backend down -> fallback keeps discovery alive.
    globalThis.fetch = (async () => {
      throw new Error("ECONNREFUSED");
    }) as typeof fetch;
    try {
      const source = remoteCatalog("https://api.acme.com/api/ard/ai-catalog.json", {
        fallback: manifest,
      });
      const res = await ardCatalogRoute(source)(wellKnownReq());
      expect(validateManifest(await res.json())).toEqual([]);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("serves robots with an Agentmap directive", () => {
    const res = robotsRoute()(new Request("https://acme.com/robots.txt"));
    expect(res.headers.get("content-type")).toContain("text/plain");
  });

  it("createArd groups handlers for one-line re-exports", async () => {
    const service = new RegistryService(new InMemorySearchProvider(catalog().entries), {
      source: "https://registry.acme.com/ard/",
    });
    const ard = createArd({ catalog: catalog(), registry: service });

    const wk = await ard.wellKnown.GET(wellKnownReq());
    expect(validateManifest(await wk.json())).toEqual([]);

    const robots = ard.robots.GET(new Request("https://acme.com/robots.txt"));
    expect(await robots.text()).toContain("Agentmap:");

    const search = await ard.registry.POST(
      new Request("https://acme.com/api/ard/search", {
        method: "POST",
        body: JSON.stringify({ query: { text: "weather" } }),
      }),
    );
    expect(search.status).toBe(200);
  });

  it("createArd without a registry returns 501 on registry routes", async () => {
    const ard = createArd({ catalog: catalog() });
    const res = await ard.registry.POST(
      new Request("https://acme.com/api/ard/search", {
        method: "POST",
        body: JSON.stringify({ query: { text: "x" } }),
      }),
    );
    expect(res.status).toBe(501);
    expect(((await res.json()) as { errorCode: string }).errorCode).toBe("NOT_IMPLEMENTED");
  });

  it("dispatches registry routes via catch-all", async () => {
    const service = new RegistryService(new InMemorySearchProvider(catalog().entries), {
      source: "https://registry.acme.com/ard/",
    });
    const { GET, POST } = createRegistryCatchAll(service);

    const search = await POST(
      new Request("https://acme.com/api/ard/search", {
        method: "POST",
        body: JSON.stringify({ query: { text: "weather" } }),
      }),
    );
    expect(search.status).toBe(200);
    const body = (await search.json()) as { results: Array<{ source: string }> };
    expect(body.results[0]!.source).toBe("https://registry.acme.com/ard/");

    const bad = await POST(
      new Request("https://acme.com/api/ard/search", {
        method: "POST",
        body: JSON.stringify({ query: {} }),
      }),
    );
    expect(bad.status).toBe(400);
    expect(((await bad.json()) as { errorCode: string }).errorCode).toBe("INVALID_ARGUMENT");

    const agents = await GET(new Request("https://acme.com/api/ard/agents"));
    expect(agents.status).toBe(200);
  });
});
