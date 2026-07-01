# Adapters

Adapters take a plain options object (or a framework object you already have) and
return a ready-to-add `CatalogEntry`. Import them from `ardkit-ai/adapters`.

## MCP servers

```ts
import { fromMcpServer } from "ardkit-ai/adapters";

catalog.add(
  fromMcpServer({
    name: "Billing",
    url: "https://acme.com/mcp",
    publisher: "acme.com",
    tools: ["create_invoice", "list_invoices"], // -> capabilities
    representativeQueries: ["create an invoice", "list invoices"],
  }),
);
```

`tools` accepts a `string[]`, a tool record (`{ create_invoice: { ... } }`), or an
array of tool objects (`{ name }`) — whatever your MCP layer hands you — and is
normalised into `capabilities`. Pass `capabilities` directly to override. The
result is an `application/mcp-server-card+json` entry. `fromMcpHandler` is an
explicit alias for the same function.

## A2A agents

Already have an A2A **agent card**? `fromA2aCard` maps its `skills` onto
`capabilities`:

```ts
import { fromA2aCard } from "ardkit-ai/adapters";

catalog.add(
  fromA2aCard(myAgentCard, {
    url: "https://acme.com/a2a/agent",
    publisher: "acme.com",
  }),
);
```

Or build one from options with `fromA2aAgent`:

```ts
import { fromA2aAgent } from "ardkit-ai/adapters";

catalog.add(
  fromA2aAgent({
    name: "Support Agent",
    url: "https://acme.com/a2a/support",
    publisher: "acme.com",
    representativeQueries: ["open a support ticket", "check ticket status"],
  }),
);
```

Both produce `application/a2a-agent-card+json` entries. Pass `inline: true` to
`fromA2aCard` to embed the card as inline `data` instead of a `url` reference.
