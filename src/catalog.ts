/**
 * Fluent builder for an ARD `ai-catalog.json` manifest.
 *
 * `Catalog` accumulates entries and renders a spec-shaped manifest object.
 * The typed helpers (`addMcpServer`, `addA2aAgent`, `addSkill`, `addRegistry`)
 * set the right media `type` and mint URN identifiers from the publisher domain.
 */
import { AI_REGISTRY, AI_SKILL, A2A_AGENT_CARD, MCP_SERVER_CARD } from "./mediaTypes.js";
import {
  catalogEntrySchema,
  type CatalogEntry,
  type CatalogManifest,
  type HostInfo,
  SPEC_VERSION,
} from "./schema.js";

export function slugify(value: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "resource";
}

/** Build an ARD URN `urn:air:<publisher>:<segment>...`. */
export function makeUrn(publisher: string, ...segments: string[]): string {
  if (!publisher) throw new Error("publisher (e.g. a domain) is required to build a URN");
  const parts = segments.filter(Boolean).map(slugify);
  if (parts.length === 0) throw new Error("at least one namespace/name segment is required");
  return ["urn:air", publisher, ...parts].join(":");
}

export interface CatalogInit {
  host?: HostInfo | string;
  publisher?: string;
  identifier?: string;
  documentationUrl?: string;
  logoUrl?: string;
}

export interface EntryOptions {
  name?: string;
  displayName?: string;
  identifier?: string;
  publisher?: string;
  namespace?: string;
  type?: string;
  url?: string;
  data?: Record<string, unknown>;
  description?: string;
  tags?: string[];
  capabilities?: string[];
  representativeQueries?: string[];
  version?: string;
  updatedAt?: string;
  metadata?: Record<string, string | number | boolean | null>;
  trustManifest?: CatalogEntry["trustManifest"];
  [key: string]: unknown;
}

function publisherFromIdentifier(identifier?: string): string | undefined {
  if (!identifier) return undefined;
  if (identifier.startsWith("did:web:")) {
    return identifier.slice("did:web:".length).split(":")[0]?.replace("%3A", ":");
  }
  if (identifier.includes("://")) return identifier.split("://")[1]?.split("/")[0];
  return identifier;
}

export class Catalog {
  host?: HostInfo;
  publisher?: string;
  private readonly _entries: CatalogEntry[] = [];

  constructor(init: CatalogInit = {}) {
    if (typeof init.host === "string") {
      this.host = {
        displayName: init.host,
        ...(init.identifier ? { identifier: init.identifier } : {}),
        ...(init.documentationUrl ? { documentationUrl: init.documentationUrl } : {}),
        ...(init.logoUrl ? { logoUrl: init.logoUrl } : {}),
      };
    } else if (init.host) {
      this.host = init.host;
    }
    this.publisher = init.publisher ?? publisherFromIdentifier(init.identifier);
  }

  /** Append an already-validated entry. */
  add(entry: CatalogEntry): CatalogEntry {
    this._entries.push(entry);
    return entry;
  }

  addEntry(options: EntryOptions): CatalogEntry {
    const entry = this.buildEntry(options);
    return this.add(entry);
  }

  addMcpServer(options: EntryOptions): CatalogEntry {
    return this.addEntry({ type: MCP_SERVER_CARD, namespace: "mcp", ...options });
  }

  addA2aAgent(options: EntryOptions): CatalogEntry {
    return this.addEntry({ type: A2A_AGENT_CARD, namespace: "agent", ...options });
  }

  addSkill(options: EntryOptions): CatalogEntry {
    return this.addEntry({ type: AI_SKILL, namespace: "skill", ...options });
  }

  addRegistry(options: EntryOptions): CatalogEntry {
    return this.addEntry({ type: AI_REGISTRY, namespace: "registry", ...options });
  }

  get entries(): CatalogEntry[] {
    return [...this._entries];
  }

  toManifest(opts: { touch?: boolean } = {}): CatalogManifest {
    const now = new Date().toISOString();
    const entries = opts.touch
      ? this._entries.map((e) => ({ ...e, updatedAt: e.updatedAt ?? now }))
      : this._entries;
    const manifest: CatalogManifest = { specVersion: SPEC_VERSION, entries };
    if (this.host) manifest.host = this.host;
    return manifest;
  }

  toObject(opts: { touch?: boolean } = {}): CatalogManifest {
    return this.toManifest(opts);
  }

  toJSON(opts: { touch?: boolean; indent?: number } = {}): string {
    return JSON.stringify(this.toManifest(opts), null, opts.indent ?? 2);
  }

  private buildEntry(options: EntryOptions): CatalogEntry {
    const { name, namespace, publisher, ...rest } = options;
    const displayName = rest.displayName ?? name;
    let identifier = rest.identifier;
    if (!identifier) {
      const pub = publisher ?? this.publisher;
      if (!pub) {
        throw new Error(
          "cannot mint a URN: pass identifier, or set a publisher on the Catalog/entry",
        );
      }
      if (!displayName) throw new Error("entry needs a name/displayName to mint an identifier");
      const segments = [namespace, displayName].filter((s): s is string => Boolean(s));
      identifier = makeUrn(pub, ...segments);
    }
    const candidate = { ...rest, displayName, identifier };
    return catalogEntrySchema.parse(candidate);
  }
}
