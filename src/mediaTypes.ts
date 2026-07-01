/**
 * IANA media-type constants used to type ARD catalog entries.
 *
 * ARD identifies every artifact by its media `type` rather than constraining the
 * inner schema. These are the de-facto community types referenced by the spec;
 * `type` is a free string, so custom `application/<vendor>+json` types are valid.
 */

/** An A2A (Agent-to-Agent) Agent Card. */
export const A2A_AGENT_CARD = "application/a2a-agent-card+json";
/** An MCP (Model Context Protocol) server card. */
export const MCP_SERVER_CARD = "application/mcp-server-card+json";
/** A nested ai-catalog (a bundle of further entries). */
export const AI_CATALOG = "application/ai-catalog+json";
/** An ARD search registry endpoint. */
export const AI_REGISTRY = "application/ai-registry+json";
/** A reusable skill / plugin. */
export const AI_SKILL = "application/ai-skill";

/** Registry referral `type` values accepted by the spec. */
export const REGISTRY_TYPES = ["application/ai-registry", "application/ai-registry+json"] as const;

export const mediaTypes = {
  A2A_AGENT_CARD,
  MCP_SERVER_CARD,
  AI_CATALOG,
  AI_REGISTRY,
  AI_SKILL,
} as const;
