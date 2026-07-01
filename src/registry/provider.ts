/**
 * The `SearchProvider` contract and reusable matching/faceting helpers.
 *
 * A host implements `SearchProvider` (only `search` is mandatory). The helpers
 * (`filterEntries`, `scoreEntry`, `facetEntries`) implement the ARD filter/facet
 * semantics so a provider can delegate the boilerplate and focus on ranking.
 */
import type { CatalogEntry } from "../schema.js";
import type { FacetResult, ListResult, ScoredEntry, SearchPage, SearchQuery } from "./types.js";

export interface SearchProvider {
  search(query: SearchQuery, opts: { pageSize: number; pageToken?: string }): Promise<SearchPage>;
  /** Optional. Omit to return HTTP 501. */
  explore?(
    query: SearchQuery,
    fields: Array<{ field: string; limit: number; minCount: number }>,
  ): Promise<Record<string, FacetResult>>;
  /** Optional. Omit to return HTTP 501. */
  listAgents?(opts: {
    filter?: string;
    orderBy?: string;
    pageSize: number;
    pageToken?: string;
  }): Promise<ListResult>;
}

type AnyEntry = CatalogEntry | Record<string, unknown>;

export function asRecord(entry: AnyEntry): Record<string, unknown> {
  return entry as Record<string, unknown>;
}

/** Collect scalar leaves at a dot-separated `path`, descending into arrays. */
export function extractPath(obj: unknown, path: string): string[] {
  let current: unknown[] = [obj];
  for (const segment of path.split(".")) {
    const next: unknown[] = [];
    for (const item of current) {
      if (item && typeof item === "object" && !Array.isArray(item)) {
        const value = (item as Record<string, unknown>)[segment];
        if (value !== undefined) next.push(...(Array.isArray(value) ? value : [value]));
      } else if (Array.isArray(item)) {
        for (const sub of item) {
          if (sub && typeof sub === "object" && !Array.isArray(sub)) {
            const value = (sub as Record<string, unknown>)[segment];
            if (value !== undefined) next.push(...(Array.isArray(value) ? value : [value]));
          }
        }
      }
    }
    current = next;
  }
  return current
    .filter((v) => v !== null && v !== undefined && typeof v !== "object")
    .map((v) => String(v));
}

export function entryMatches(
  entry: Record<string, unknown>,
  filters: Record<string, string[]>,
): boolean {
  for (const [key, wanted] of Object.entries(filters)) {
    if (!wanted.length) continue;
    const found = new Set(extractPath(entry, key));
    if (!wanted.some((w) => found.has(w))) return false;
  }
  return true;
}

export function filterEntries(
  entries: AnyEntry[],
  filters: Record<string, string[]>,
): Array<Record<string, unknown>> {
  const records = entries.map(asRecord);
  if (!Object.keys(filters).length) return records;
  return records.filter((d) => entryMatches(d, filters));
}

function tokens(text: string): Set<string> {
  return new Set(text.toLowerCase().match(/[a-z0-9]+/g) ?? []);
}

/** A naive 0–100 lexical relevance score (token overlap, field-weighted). */
export function scoreEntry(text: string, entry: AnyEntry): number {
  const d = asRecord(entry);
  const queryTokens = tokens(text);
  if (!queryTokens.size) return 0;
  const arr = (v: unknown): string[] => (Array.isArray(v) ? (v as string[]) : []);
  const str = (v: unknown): string => (typeof v === "string" ? v : "");
  const weighted: Array<[number, string]> = [
    [3.0, str(d.displayName)],
    [2.0, arr(d.representativeQueries).join(" ")],
    [2.0, arr(d.capabilities).join(" ")],
    [1.5, arr(d.tags).join(" ")],
    [1.0, str(d.description)],
  ];
  let score = 0;
  let max = 0;
  for (const [weight, value] of weighted) {
    max += weight;
    const fieldTokens = tokens(value);
    if (fieldTokens.size) {
      let overlap = 0;
      for (const t of queryTokens) if (fieldTokens.has(t)) overlap += 1;
      score += weight * (overlap / queryTokens.size);
    }
  }
  if (max === 0) return 0;
  return Math.max(0, Math.min(100, Math.round((100 * score) / max)));
}

export function scoreAndSort(text: string, entries: AnyEntry[]): ScoredEntry[] {
  return entries
    .map((e) => ({ entry: asRecord(e), score: scoreEntry(text, e) }))
    .sort((a, b) => b.score - a.score);
}

export function facetEntries(
  entries: AnyEntry[],
  field: string,
  opts: { limit?: number; minCount?: number } = {},
): FacetResult {
  const limit = opts.limit ?? 20;
  const minCount = opts.minCount ?? 1;
  const counter = new Map<string, number>();
  for (const e of entries) {
    for (const value of extractPath(asRecord(e), field)) {
      counter.set(value, (counter.get(value) ?? 0) + 1);
    }
  }
  const ranked = [...counter.entries()].sort((a, b) => b[1] - a[1]);
  const eligible = ranked.filter(([, c]) => c >= minCount);
  const kept = eligible.slice(0, limit);
  const otherCount =
    eligible.slice(limit).reduce((sum, [, c]) => sum + c, 0) +
    ranked.filter(([, c]) => c < minCount).reduce((sum, [, c]) => sum + c, 0);
  return { buckets: kept.map(([value, count]) => ({ value, count })), otherCount };
}
