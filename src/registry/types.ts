/**
 * Request/response types for the ARD registry REST API, mirroring
 * `spec/schemas/ard.openapi.yaml`. Request shapes are validated with zod;
 * providers work with the plain `SearchQuery` / `ScoredEntry` types.
 */
import { z } from "zod";

import type { CatalogEntry } from "../schema.js";

const filterValue = z.union([z.string(), z.array(z.string())]);

export const queryModelSchema = z
  .object({
    text: z.string().optional(),
    filter: z.record(filterValue).optional(),
  })
  .strict();

export const searchRequestSchema = z
  .object({
    query: z.object({ text: z.string(), filter: z.record(filterValue).optional() }).strict(),
    federation: z.enum(["auto", "referrals", "none"]).default("auto"),
    pageSize: z.number().int().min(1).max(100).default(10),
    pageToken: z.string().optional(),
  })
  .strict();

export const exploreFacetRequestSchema = z
  .object({
    field: z.string(),
    limit: z.number().int().default(20),
    minCount: z.number().int().default(1),
  })
  .strict();

export const exploreRequestSchema = z
  .object({
    query: queryModelSchema.optional(),
    resultType: z.object({ facets: z.array(exploreFacetRequestSchema) }).strict(),
  })
  .strict();

export type SearchRequest = z.infer<typeof searchRequestSchema>;
export type ExploreRequest = z.infer<typeof exploreRequestSchema>;
export type Federation = "auto" | "referrals" | "none";

/** Normalised query handed to a `SearchProvider`. */
export interface SearchQuery {
  text: string;
  filter: Record<string, string[]>;
}

/** A catalog entry plus its 0–100 relevance score. */
export interface ScoredEntry {
  entry: CatalogEntry | Record<string, unknown>;
  score: number;
}

export interface SearchPage {
  items: ScoredEntry[];
  nextPageToken?: string;
}

export interface ListResult {
  items: Array<CatalogEntry | Record<string, unknown>>;
  total?: number;
  nextPageToken?: string;
}

export interface FacetBucket {
  value: string;
  count: number;
}

export interface FacetResult {
  buckets: FacetBucket[];
  otherCount: number;
}

export interface RegistryReferral {
  identifier: string;
  displayName: string;
  type: string;
  url: string;
}
