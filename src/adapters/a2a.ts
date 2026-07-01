/**
 * Adapter for A2A (Agent-to-Agent) agents → `application/a2a-agent-card+json`.
 *
 * Accepts either explicit options or an existing A2A AgentCard object (duck-typed
 * on `name`/`description`/`skills`) to inline as `data`.
 */
import { A2A_AGENT_CARD } from "../mediaTypes.js";
import { makeUrn } from "../catalog.js";
import { catalogEntrySchema, type CatalogEntry } from "../schema.js";

export interface A2aAgentOptions {
  name?: string;
  url?: string;
  data?: Record<string, unknown>;
  publisher?: string;
  identifier?: string;
  namespace?: string;
  description?: string;
  capabilities?: string[];
  tags?: string[];
  representativeQueries?: string[];
  version?: string;
  [key: string]: unknown;
}

interface AgentCardLike {
  name?: string;
  description?: string;
  skills?: Array<{ name?: string; id?: string }>;
}

/** Build an A2A agent-card entry from options. */
export function fromA2aAgent(options: A2aAgentOptions): CatalogEntry {
  const { name, publisher, identifier, namespace = "agent", ...rest } = options;
  const displayName = name ?? (rest.displayName as string | undefined);
  if (!displayName) throw new Error("fromA2aAgent needs a name/displayName");
  let id = identifier;
  if (!id) {
    if (!publisher) throw new Error("fromA2aAgent needs publisher or identifier to mint a URN");
    id = makeUrn(publisher, namespace, displayName);
  }
  return catalogEntrySchema.parse({
    identifier: id,
    displayName,
    type: A2A_AGENT_CARD,
    ...rest,
  });
}

/** Build an entry from an existing A2A AgentCard, inlining it as `data`. */
export function fromA2aCard(
  card: AgentCardLike,
  options: { url?: string; publisher?: string; identifier?: string; inline?: boolean } = {},
): CatalogEntry {
  const name = card.name ?? "Agent";
  const capabilities = (card.skills ?? []).map((s) => s.name ?? s.id ?? "").filter(Boolean);
  return fromA2aAgent({
    name,
    publisher: options.publisher,
    identifier: options.identifier,
    description: card.description,
    ...(capabilities.length ? { capabilities } : {}),
    ...(options.url ? { url: options.url } : { data: card as Record<string, unknown> }),
  });
}
