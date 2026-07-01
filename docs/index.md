# ardkit (TypeScript)

Plug-and-play **ARD (Agentic Resource Discovery)** publisher & registry
middleware for Next.js App-Router and MCP / A2A backends.

[ARD](https://agenticresourcediscovery.org/spec/) lets AI clients _discover_ your
agents, MCP servers and skills before invoking them — instead of stuffing every
tool description into the model's context window. `ardkit-ai` turns your backend
into an ARD **publisher** (and optionally a search **registry**) in a few lines.

```bash
npm install ardkit-ai
```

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
  capabilities: ["create_invoice"],
  representativeQueries: ["create an invoice", "show unpaid invoices"],
});
```

- **[Quickstart](quickstart.md)** — publish a catalog on Next.js and add discovery hints.
- **[Adapters](adapters.md)** — auto-derive entries from MCP servers / handlers and A2A cards.
- **[Registry](registry.md)** — expose ARD search over your own engine.
- **[Concepts](concepts.md)** — how ardkit maps onto the ARD spec.

The npm package is **`ardkit-ai`**; it ships ESM + CJS + type declarations, and
the `ardkit-ai/next` handlers use the Web `Request`/`Response` API, so they have
no hard dependency on `next` and run on the Edge runtime.
