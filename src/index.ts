/**
 * ardkit — ARD (Agentic Resource Discovery) publisher & registry toolkit.
 *
 * Make any Next.js / MCP / A2A backend an ARD publisher in a few lines.
 * See https://agenticresourcediscovery.org/spec/ for the protocol.
 */
export * as mediaTypes from "./mediaTypes.js";
export {
  A2A_AGENT_CARD,
  MCP_SERVER_CARD,
  AI_CATALOG,
  AI_REGISTRY,
  AI_SKILL,
} from "./mediaTypes.js";

export { Catalog, makeUrn, slugify } from "./catalog.js";
export type { CatalogInit, EntryOptions } from "./catalog.js";

export {
  SPEC_VERSION,
  URN_PATTERN,
  catalogManifestSchema,
  catalogEntrySchema,
  hostInfoSchema,
  trustManifestSchema,
} from "./schema.js";
export type {
  CatalogManifest,
  CatalogEntry,
  CatalogEntryInput,
  HostInfo,
  TrustManifest,
  TrustSchema,
  Attestation,
  ProvenanceLink,
} from "./schema.js";

export {
  WELL_KNOWN_PATH,
  wellKnownUrl,
  agentmapLine,
  augmentRobots,
  linkTag,
  dnsRecords,
} from "./discovery.js";

export { validateManifest, isValid, assertValid } from "./validation.js";

export {
  ArdError,
  InvalidArgument,
  Unauthenticated,
  NotFound,
  RateLimitExceeded,
  NotImplementedByServer,
  CatalogValidationError,
  type ArdErrorCode,
} from "./errors.js";

export * from "./registry/index.js";
