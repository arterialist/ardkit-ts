import { describe, expect, it } from "vitest";

import { Catalog } from "../src/catalog.js";
import { NotImplementedByServer } from "../src/errors.js";
import { InMemorySearchProvider } from "../src/registry/memory.js";
import { RegistryService } from "../src/registry/service.js";

function catalog() {
  const cat = new Catalog({ host: "Acme AI", publisher: "acme.com" });
  cat.addMcpServer({
    name: "Weather",
    url: "https://acme.com/mcp/weather",
    capabilities: ["WeatherTool", "ForecastTool"],
    tags: ["weather"],
    representativeQueries: ["current weather in Chicago", "5 day forecast Seattle"],
  });
  cat.addA2aAgent({
    name: "Billing Agent",
    url: "https://acme.com/a2a/billing",
    tags: ["finance"],
    representativeQueries: ["create an invoice", "show unpaid invoices"],
  });
  return cat;
}

function service(referrals = false) {
  return new RegistryService(new InMemorySearchProvider(catalog().entries), {
    source: "https://registry.acme.com/ard/",
    referrals: referrals
      ? [
          {
            identifier: "urn:air:nlweb.ai:registry:public",
            displayName: "Public Finder",
            type: "application/ai-registry+json",
            url: "https://finder.nlweb.ai/search",
          },
        ]
      : [],
  });
}

describe("registry service", () => {
  it("ranks results and stamps source", async () => {
    const resp = (await service().search({ query: { text: "weather forecast" } })) as {
      results: Array<{ displayName: string; source: string; score: number }>;
    };
    expect(resp.results[0]!.displayName.toLowerCase()).toContain("weather");
    expect(resp.results[0]!.source).toBe("https://registry.acme.com/ard/");
    expect(resp.results[0]!.score).toBeGreaterThanOrEqual(0);
  });

  it("filters by type and tag", async () => {
    const resp = (await service().search({
      query: {
        text: "anything",
        filter: { type: ["application/a2a-agent-card+json"], tags: ["finance"] },
      },
    })) as { results: Array<{ type: string }> };
    expect(resp.results).toHaveLength(1);
    expect(resp.results[0]!.type).toBe("application/a2a-agent-card+json");
  });

  it("paginates", async () => {
    const page1 = (await service().search({ query: { text: "a" }, pageSize: 1 })) as {
      results: unknown[];
      pageToken?: string;
    };
    expect(page1.results).toHaveLength(1);
    expect(page1.pageToken).toBeDefined();
    const page2 = (await service().search({
      query: { text: "a" },
      pageSize: 1,
      pageToken: page1.pageToken,
    })) as { results: Array<{ identifier: string }> };
    expect(page2.results).toHaveLength(1);
  });

  it("includes referrals only in referrals/auto modes", async () => {
    const withRef = (await service(true).search({
      query: { text: "weather" },
      federation: "referrals",
    })) as { referrals?: unknown[] };
    expect(withRef.referrals).toHaveLength(1);
    const none = (await service(true).search({
      query: { text: "weather" },
      federation: "none",
    })) as { referrals?: unknown[] };
    expect(none.referrals).toBeUndefined();
  });

  it("rejects search without text", async () => {
    await expect(service().search({ query: { filter: {} } })).rejects.toThrow();
  });

  it("explores facets", async () => {
    const resp = (await service().explore({ resultType: { facets: [{ field: "type" }] } })) as {
      resultType: string;
      facets: Record<string, { buckets: Array<{ value: string }> }>;
    };
    expect(resp.resultType).toBe("facets");
    const values = resp.facets.type!.buckets.map((b) => b.value);
    expect(values).toContain("application/mcp-server-card+json");
  });

  it("lists agents", async () => {
    const resp = (await service().listAgents({
      filter: "type = 'application/a2a-agent-card+json'",
    })) as { total: number; items: Array<{ type: string }> };
    expect(resp.total).toBe(1);
    expect(resp.items[0]!.type).toBe("application/a2a-agent-card+json");
  });

  it("returns 501 for unsupported optional endpoints", async () => {
    const bare = new RegistryService(
      { search: async () => ({ items: [] }) },
      { source: "https://r.acme.com/" },
    );
    await expect(
      bare.explore({ resultType: { facets: [{ field: "type" }] } }),
    ).rejects.toBeInstanceOf(NotImplementedByServer);
    await expect(bare.listAgents({})).rejects.toBeInstanceOf(NotImplementedByServer);
  });
});
