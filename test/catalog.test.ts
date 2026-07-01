import { describe, expect, it } from "vitest";

import { Catalog, makeUrn, slugify } from "../src/catalog.js";
import { A2A_AGENT_CARD, MCP_SERVER_CARD } from "../src/mediaTypes.js";

describe("catalog builder", () => {
  it("slugifies and builds URNs", () => {
    expect(slugify("Voice Campaigns!")).toBe("voice-campaigns");
    expect(makeUrn("acme.com", "agent", "Voice Campaigns")).toBe(
      "urn:air:acme.com:agent:voice-campaigns",
    );
  });

  it("requires a segment for URNs", () => {
    expect(() => makeUrn("acme.com")).toThrow();
  });

  it("mints URNs from publisher and sets media types", () => {
    const cat = new Catalog({ host: "Acme AI", publisher: "acme.com" });
    const mcp = cat.addMcpServer({
      name: "Billing",
      url: "https://acme.com/mcp",
      capabilities: ["create_invoice"],
      representativeQueries: ["create an invoice", "list invoices"],
    });
    const agent = cat.addA2aAgent({
      name: "WhatsApp Campaigns",
      url: "https://acme.com/a2a/whatsapp",
      representativeQueries: ["run a whatsapp campaign", "message my leads"],
    });
    expect(mcp.identifier).toBe("urn:air:acme.com:mcp:billing");
    expect(mcp.type).toBe(MCP_SERVER_CARD);
    expect(agent.identifier).toBe("urn:air:acme.com:agent:whatsapp-campaigns");
    expect(agent.type).toBe(A2A_AGENT_CARD);
    expect(cat.toManifest().entries).toHaveLength(2);
  });

  it("infers publisher from did:web identifier", () => {
    const cat = new Catalog({ host: "Acme", identifier: "did:web:acme.com" });
    const entry = cat.addSkill({ name: "Translate", url: "https://acme.com/skill" });
    expect(entry.identifier).toBe("urn:air:acme.com:skill:translate");
  });

  it("rejects entries with both url and data", () => {
    const cat = new Catalog({ publisher: "acme.com" });
    expect(() =>
      cat.addEntry({
        name: "X",
        type: "t",
        url: "https://acme.com",
        data: { k: "v" },
      }),
    ).toThrow();
  });
});
