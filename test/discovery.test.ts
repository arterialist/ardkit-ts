import { describe, expect, it } from "vitest";

import {
  agentmapLine,
  augmentRobots,
  dnsRecords,
  linkTag,
  wellKnownUrl,
} from "../src/discovery.js";

describe("discovery", () => {
  const url = "https://acme.com/.well-known/ai-catalog.json";

  it("builds the well-known url", () => {
    expect(wellKnownUrl("https://acme.com/")).toBe(url);
  });

  it("renders agentmap and link tags", () => {
    expect(agentmapLine(url)).toBe(`Agentmap: ${url}`);
    expect(linkTag(url)).toBe(`<link rel="ai-catalog" href="${url}">`);
  });

  it("augments robots idempotently", () => {
    const once = augmentRobots("User-agent: *\nAllow: /", url);
    expect(once).toContain(`Agentmap: ${url}`);
    const twice = augmentRobots(once, url);
    expect((twice.match(/Agentmap:/g) ?? []).length).toBe(1);
  });

  it("renders dns records", () => {
    const recs = dnsRecords("acme.com", {
      catalogUrl: "https://acme.com/c.json",
      searchUrl: "https://r.acme.com/search",
    });
    expect(recs.some((r) => r.includes("_catalog._agents.acme.com"))).toBe(true);
    expect(recs.some((r) => r.includes("_search._agents.acme.com"))).toBe(true);
  });
});
