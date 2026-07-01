import { describe, expect, it } from "vitest";

import { fromA2aAgent, fromA2aCard, fromMcpServer } from "../src/adapters/index.js";
import { A2A_AGENT_CARD, MCP_SERVER_CARD } from "../src/mediaTypes.js";

describe("adapters", () => {
  it("builds an mcp server card from tool names", () => {
    const entry = fromMcpServer({
      name: "Acme MCP",
      url: "https://acme.com/api/mcp",
      publisher: "acme.com",
      tools: ["agents.list", "campaigns.create"],
      representativeQueries: ["list my agents", "create a campaign"],
    });
    expect(entry.type).toBe(MCP_SERVER_CARD);
    expect(entry.identifier).toBe("urn:air:acme.com:mcp:acme-mcp");
    expect(entry.capabilities).toEqual(["agents.list", "campaigns.create"]);
  });

  it("accepts a tool record", () => {
    const entry = fromMcpServer({
      name: "Tools",
      url: "https://x.com/mcp",
      publisher: "x.com",
      tools: { t1: {}, t2: {} },
    });
    expect(entry.capabilities).toEqual(["t1", "t2"]);
  });

  it("builds an a2a agent card", () => {
    const entry = fromA2aAgent({
      name: "Voice Campaigner",
      url: "https://acme.com/a2a/voice",
      publisher: "acme.com",
      description: "Runs AI voice call campaigns.",
      representativeQueries: ["call my leads", "run a voice campaign"],
    });
    expect(entry.type).toBe(A2A_AGENT_CARD);
    expect(entry.identifier).toBe("urn:air:acme.com:agent:voice-campaigner");
  });

  it("inlines an a2a AgentCard as data", () => {
    const entry = fromA2aCard(
      { name: "Helper", description: "helps", skills: [{ name: "draft" }] },
      { publisher: "x.com" },
    );
    expect(entry.type).toBe(A2A_AGENT_CARD);
    expect(entry.capabilities).toEqual(["draft"]);
    expect(entry.data).toBeDefined();
    expect(entry.url).toBeUndefined();
  });
});
