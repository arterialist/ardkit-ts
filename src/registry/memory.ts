/**
 * A dependency-free in-memory `SearchProvider` for tests and quickstarts.
 * Swap it for your real search engine in production.
 */
import { InvalidArgument } from "../errors.js";
import type { CatalogEntry } from "../schema.js";
import {
  asRecord,
  extractPath,
  facetEntries,
  filterEntries,
  scoreAndSort,
  type SearchProvider,
} from "./provider.js";
import type { FacetResult, ListResult, SearchPage, SearchQuery } from "./types.js";

type AnyEntry = CatalogEntry | Record<string, unknown>;
export type EntriesSource = AnyEntry[] | (() => AnyEntry[]);

const FILTER_CLAUSE = /([\w.]+)\s*=\s*'([^']*)'/g;

// Web-standard base64url (btoa/atob), so tokens work on Edge/Workers — no Node Buffer.
function encodeToken(offset: number): string {
  return btoa(String(offset)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeToken(token?: string): number {
  if (!token) return 0;
  try {
    const n = Number.parseInt(atob(token.replace(/-/g, "+").replace(/_/g, "/")), 10);
    if (Number.isNaN(n)) throw new Error("nan");
    return n;
  } catch {
    throw new InvalidArgument(`invalid pageToken: ${token}`);
  }
}

export class InMemorySearchProvider implements SearchProvider {
  constructor(private readonly entries: EntriesSource) {}

  private all(): AnyEntry[] {
    return typeof this.entries === "function" ? this.entries() : this.entries;
  }

  async search(
    query: SearchQuery,
    opts: { pageSize: number; pageToken?: string },
  ): Promise<SearchPage> {
    const matched = filterEntries(this.all(), query.filter);
    const ranked = scoreAndSort(query.text, matched);
    const offset = decodeToken(opts.pageToken);
    const page = ranked.slice(offset, offset + opts.pageSize);
    const nextPageToken =
      offset + opts.pageSize < ranked.length ? encodeToken(offset + opts.pageSize) : undefined;
    return { items: page, nextPageToken };
  }

  async explore(
    query: SearchQuery,
    fields: Array<{ field: string; limit: number; minCount: number }>,
  ): Promise<Record<string, FacetResult>> {
    let matched: AnyEntry[] = filterEntries(this.all(), query.filter);
    if (query.text) {
      matched = scoreAndSort(query.text, matched)
        .filter((s) => s.score > 0)
        .map((s) => s.entry);
    }
    const out: Record<string, FacetResult> = {};
    for (const f of fields) {
      out[f.field] = facetEntries(matched, f.field, { limit: f.limit, minCount: f.minCount });
    }
    return out;
  }

  async listAgents(opts: {
    filter?: string;
    orderBy?: string;
    pageSize: number;
    pageToken?: string;
  }): Promise<ListResult> {
    let items = this.all().map(asRecord);
    items = applyFilter(items, opts.filter);
    items = applyOrder(items, opts.orderBy);
    const total = items.length;
    const offset = decodeToken(opts.pageToken);
    const page = items.slice(offset, offset + opts.pageSize);
    const nextPageToken =
      offset + opts.pageSize < total ? encodeToken(offset + opts.pageSize) : undefined;
    return { items: page, total, nextPageToken };
  }
}

function applyFilter(
  items: Array<Record<string, unknown>>,
  expr?: string,
): Array<Record<string, unknown>> {
  if (!expr) return items;
  const clauses = [...expr.matchAll(FILTER_CLAUSE)];
  if (!clauses.length) throw new InvalidArgument(`unsupported filter expression: ${expr}`);
  let out = items;
  for (const [, field, value] of clauses) {
    out = out.filter((d) => extractPath(d, field as string).includes(value as string));
  }
  return out;
}

function applyOrder(
  items: Array<Record<string, unknown>>,
  orderBy?: string,
): Array<Record<string, unknown>> {
  if (!orderBy) return items;
  const [field, direction] = orderBy.trim().split(/\s+/, 2);
  const reverse = (direction ?? "").toUpperCase() === "DESC";
  return [...items].sort((a, b) => {
    const av = extractPath(a, field as string)[0] ?? "";
    const bv = extractPath(b, field as string)[0] ?? "";
    return reverse ? bv.localeCompare(av) : av.localeCompare(bv);
  });
}
