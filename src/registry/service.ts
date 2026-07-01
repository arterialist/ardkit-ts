/**
 * Framework-agnostic ARD registry service.
 *
 * `RegistryService` turns raw request payloads into spec-compliant response
 * objects by delegating ranking to a `SearchProvider`. It owns request
 * validation, `source` stamping, federation/referral behaviour, and the optional
 * endpoints' 501 handling.
 */
import type { z } from "zod";

import { InvalidArgument, NotImplementedByServer } from "../errors.js";
import { asRecord, type SearchProvider } from "./provider.js";
import {
  exploreRequestSchema,
  searchRequestSchema,
  type RegistryReferral,
  type SearchQuery,
} from "./types.js";

export interface RegistryServiceOptions {
  /** Endpoint URL stamped onto every result's `source` field. */
  source: string;
  referrals?: RegistryReferral[];
  maxPageSize?: number;
}

function normaliseFilter(raw?: Record<string, string | string[]>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(raw ?? {})) {
    out[key] = Array.isArray(value) ? value.map(String) : [String(value)];
  }
  return out;
}

function summarise(err: z.ZodError): string {
  return err.issues.map((i) => `${i.path.join(".") || "<body>"}: ${i.message}`).join("; ");
}

export class RegistryService {
  readonly source: string;
  private readonly referrals: RegistryReferral[];
  private readonly maxPageSize: number;

  constructor(
    private readonly provider: SearchProvider,
    options: RegistryServiceOptions,
  ) {
    this.source = options.source;
    this.referrals = options.referrals ?? [];
    this.maxPageSize = options.maxPageSize ?? 100;
  }

  async search(payload: unknown): Promise<Record<string, unknown>> {
    const parsed = searchRequestSchema.safeParse(payload);
    if (!parsed.success) throw new InvalidArgument(summarise(parsed.error));
    const req = parsed.data;
    const pageSize = Math.min(req.pageSize, this.maxPageSize);
    const query: SearchQuery = { text: req.query.text, filter: normaliseFilter(req.query.filter) };

    const page = await this.provider.search(query, { pageSize, pageToken: req.pageToken });

    const results = page.items.map((scored) => ({
      ...asRecord(scored.entry),
      score: Math.trunc(scored.score),
      source: this.source,
    }));

    const response: Record<string, unknown> = { results };
    if ((req.federation === "referrals" || req.federation === "auto") && this.referrals.length) {
      response.referrals = this.referrals;
    }
    if (page.nextPageToken) response.pageToken = page.nextPageToken;
    return response;
  }

  async explore(payload: unknown): Promise<Record<string, unknown>> {
    const parsed = exploreRequestSchema.safeParse(payload);
    if (!parsed.success) throw new InvalidArgument(summarise(parsed.error));
    const req = parsed.data;
    if (!this.provider.explore) {
      throw new NotImplementedByServer("explore is not implemented by this registry");
    }
    const query: SearchQuery = {
      text: req.query?.text ?? "",
      filter: normaliseFilter(req.query?.filter),
    };
    const fields = req.resultType.facets.map((f) => ({
      field: f.field,
      limit: f.limit,
      minCount: f.minCount,
    }));
    const facets = await this.provider.explore(query, fields);
    return {
      resultType: "facets",
      facets: Object.fromEntries(
        Object.entries(facets).map(([name, result]) => [
          name,
          {
            buckets: result.buckets.map((b) => ({ value: b.value, count: b.count })),
            otherCount: result.otherCount,
          },
        ]),
      ),
    };
  }

  async listAgents(opts: {
    filter?: string;
    orderBy?: string;
    pageSize?: number;
    pageToken?: string;
  }): Promise<Record<string, unknown>> {
    if (!this.provider.listAgents) {
      throw new NotImplementedByServer("listing is not implemented by this registry");
    }
    const pageSize = Math.min(Math.max(opts.pageSize ?? 20, 1), this.maxPageSize);
    const result = await this.provider.listAgents({
      filter: opts.filter,
      orderBy: opts.orderBy,
      pageSize,
      pageToken: opts.pageToken,
    });
    const response: Record<string, unknown> = { items: result.items.map(asRecord) };
    if (result.total !== undefined) response.total = result.total;
    if (result.nextPageToken) response.pageToken = result.nextPageToken;
    return response;
  }
}
