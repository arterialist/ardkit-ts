import { describe, expect, it } from "vitest";

import { Catalog } from "../src/catalog.js";
import { assertValid, isValid, SPEC_VERSION, validateManifest } from "../src/validation.js";

describe("validation", () => {
  it("targets spec 1.0", () => {
    expect(SPEC_VERSION).toBe("1.0");
  });

  it("builder output is conformant", () => {
    const cat = new Catalog({
      host: "Acme AI",
      publisher: "acme.com",
      identifier: "did:web:acme.com",
    });
    cat.addMcpServer({
      name: "Billing",
      url: "https://acme.com/mcp",
      capabilities: ["create_invoice"],
      representativeQueries: ["create an invoice", "list invoices"],
    });
    expect(validateManifest(cat.toManifest())).toEqual([]);
    expect(isValid(cat.toObject())).toBe(true);
  });

  it("reports errors and throws on invalid", () => {
    const bad = {
      specVersion: "1.0",
      entries: [
        {
          identifier: "urn:air:acme.com:mcp:x",
          displayName: "X",
          type: "application/mcp-server-card+json",
          // neither url nor data
        },
      ],
    };
    expect(validateManifest(bad).length).toBeGreaterThan(0);
    expect(() => assertValid(bad)).toThrow();
  });

  it("validates the spec basic example", () => {
    const cat = new Catalog({ host: "Acme Enterprise AI", identifier: "did:web:acme.com" });
    cat.addEntry({
      identifier: "urn:air:acme.com:agent:assistant",
      displayName: "Corporate Assistant",
      type: "application/a2a-agent-card+json",
      url: "https://api.acme.com/agents/assistant.json",
      representativeQueries: ["draft an email", "summarize messages"],
    });
    expect(validateManifest(cat.toManifest())).toEqual([]);
  });
});
