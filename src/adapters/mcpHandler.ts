/**
 * Adapter for Next.js MCP servers (e.g. `mcp-handler` / `@vercel/mcp-adapter`).
 *
 * Created MCP handlers don't expose a stable introspection surface, so this
 * adapter takes the tool set you already declared (names, an array, or a record)
 * and builds a single `application/mcp-server-card+json` entry.
 */
import { MCP_SERVER_CARD } from "../mediaTypes.js";
import { makeUrn } from "../catalog.js";
import { catalogEntrySchema, type CatalogEntry } from "../schema.js";

export type ToolsInput = string[] | Record<string, unknown> | Array<{ name?: string } | string>;

function toolNames(tools?: ToolsInput): string[] {
  if (!tools) return [];
  if (Array.isArray(tools)) {
    return tools
      .map((t) => (typeof t === "string" ? t : (t?.name ?? "")))
      .filter((n): n is string => Boolean(n));
  }
  return Object.keys(tools);
}

export interface McpServerOptions {
  name: string;
  url?: string;
  data?: Record<string, unknown>;
  publisher?: string;
  identifier?: string;
  namespace?: string;
  description?: string;
  /** Tool names (capabilities). Accepts `string[]`, a tool record, or tool objects. */
  tools?: ToolsInput;
  capabilities?: string[];
  tags?: string[];
  representativeQueries?: string[];
  version?: string;
  [key: string]: unknown;
}

/** Build an MCP server-card entry from a tool set. */
export function fromMcpServer(options: McpServerOptions): CatalogEntry {
  const { name, publisher, identifier, namespace = "mcp", tools, capabilities, ...rest } = options;
  const caps = capabilities ?? toolNames(tools);
  let id = identifier;
  if (!id) {
    if (!publisher) throw new Error("fromMcpServer needs publisher or identifier to mint a URN");
    id = makeUrn(publisher, namespace, name);
  }
  return catalogEntrySchema.parse({
    identifier: id,
    displayName: name,
    type: MCP_SERVER_CARD,
    ...(caps.length ? { capabilities: caps } : {}),
    ...rest,
  });
}

/** Alias for clarity when wiring `mcp-handler` based servers. */
export const fromMcpHandler = fromMcpServer;
