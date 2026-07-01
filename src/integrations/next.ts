/**
 * Next.js (App Router) integration. These return standard Web `Request`/`Response`
 * handlers, so they work in any App-Router route file (and the Edge runtime)
 * without a hard dependency on `next`.
 *
 * @example app/.well-known/ai-catalog.json/route.ts
 *   export const GET = ardCatalogRoute(catalog);
 * @example app/api/ard/[...ard]/route.ts
 *   export const { GET, POST } = createRegistryCatchAll(service);
 */
import { Catalog } from "../catalog.js";
import { augmentRobots, wellKnownUrl } from "../discovery.js";
import { ArdError, InvalidArgument, NotImplementedByServer } from "../errors.js";
import type { CatalogManifest } from "../schema.js";
import type { RegistryService } from "../registry/service.js";
import { validateManifest } from "../validation.js";

/** Default catalog `Cache-Control`: short fresh window + long stale-while-revalidate. */
export const DEFAULT_CATALOG_CACHE = "public, max-age=300, stale-while-revalidate=86400";

export type CatalogSource =
  | Catalog
  | CatalogManifest
  | Record<string, unknown>
  | (() =>
      | Catalog
      | CatalogManifest
      | Record<string, unknown>
      | Promise<Catalog | CatalogManifest | Record<string, unknown>>);

async function resolveManifest(source: CatalogSource): Promise<Record<string, unknown>> {
  const value = typeof source === "function" ? await source() : source;
  if (value instanceof Catalog) return value.toManifest() as Record<string, unknown>;
  return value as Record<string, unknown>;
}

/** Edge-safe, non-cryptographic FNV-1a hash → weak ETag (ETags need not be crypto). */
function weakEtag(body: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < body.length; i++) {
    hash ^= body.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `W/"${(hash >>> 0).toString(16)}-${body.length.toString(16)}"`;
}

function jsonResponse(body: unknown, init?: ResponseInit): Response {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
}

function errorResponse(err: ArdError): Response {
  return jsonResponse(err.toWire(), { status: err.httpStatus });
}

export interface CatalogRouteOptions {
  corsOrigin?: string;
  /** `Cache-Control` header for the manifest. Defaults to {@link DEFAULT_CATALOG_CACHE}. */
  cacheControl?: string;
}

/**
 * GET handler that serves the manifest with crawler-friendly CORS, a stable weak
 * `ETag`, `Cache-Control`, and conditional-request (`If-None-Match` → 304) support.
 */
export function ardCatalogRoute(
  source: CatalogSource,
  opts: CatalogRouteOptions = {},
): (req: Request) => Promise<Response> {
  const cacheControl = opts.cacheControl ?? DEFAULT_CATALOG_CACHE;
  const corsOrigin = opts.corsOrigin ?? "*";
  return async (req: Request) => {
    const manifest = await resolveManifest(source);
    const body = JSON.stringify(manifest);
    const etag = weakEtag(body);
    const headers: Record<string, string> = {
      "content-type": "application/json",
      "access-control-allow-origin": corsOrigin,
      "cache-control": cacheControl,
      etag,
    };
    if (req.headers.get("if-none-match") === etag) {
      return new Response(null, { status: 304, headers });
    }
    return new Response(body, { headers });
  };
}

/**
 * GET handler for `app/robots.txt/route.ts` emitting an `Agentmap:` directive.
 * Pass `catalogUrl`, or `origin` to derive the well-known URL, or rely on the
 * request URL's origin.
 */
export function robotsRoute(
  opts: { catalogUrl?: string; origin?: string; base?: string } = {},
): (req: Request) => Response {
  return (req: Request) => {
    const origin = opts.origin ?? new URL(req.url).origin;
    const catalogUrl = opts.catalogUrl ?? wellKnownUrl(origin);
    return new Response(augmentRobots(opts.base, catalogUrl), {
      headers: { "content-type": "text/plain" },
    });
  };
}

/** A Next.js `robots.ts` metadata object carrying the `Agentmap` host directive. */
export function withAgentmap(
  catalogUrl: string,
  base: { rules?: unknown; sitemap?: string | string[] } = {},
): Record<string, unknown> {
  return { ...base, host: catalogUrl };
}

export interface RemoteCatalogOptions {
  /** Next.js ISR/data-cache revalidate window in seconds (default 300). */
  revalidate?: number;
  /** Upstream fetch timeout in ms (default 3000). */
  timeoutMs?: number;
  /** Validate the fetched manifest against the ARD schema (default false). */
  validate?: boolean;
  /** Served if the upstream fetch (or validation) fails — keeps discovery up. */
  fallback?: CatalogManifest | Record<string, unknown>;
  /** Extra request headers (e.g. an internal auth token for the origin). */
  headers?: Record<string, string>;
}

/**
 * A {@link CatalogSource} that fetches the manifest from a backend *origin*
 * (the source of truth) and re-serves it at the apex.
 *
 * Designed for the content-origin / edge-publisher split: the backend
 * (`api.example.com`) owns the catalog document; the apex app (`example.com`)
 * publishes `/.well-known/ai-catalog.json` by consuming it. Uses Next.js
 * `revalidate` (stale-while-revalidate data caching) plus a timeout and an
 * optional `fallback`, so the apex never hard-depends on backend uptime.
 *
 * @example
 *   export const revalidate = 300; // route-level ISR
 *   export const GET = ardCatalogRoute(
 *     remoteCatalog("https://api.example.com/api/ard/ai-catalog.json", {
 *       fallback: staticManifest,
 *     }),
 *   );
 */
export function remoteCatalog(
  url: string,
  opts: RemoteCatalogOptions = {},
): () => Promise<Record<string, unknown>> {
  return async () => {
    try {
      const init = {
        signal: AbortSignal.timeout(opts.timeoutMs ?? 3000),
        headers: opts.headers,
        next: { revalidate: opts.revalidate ?? 300 },
      } as RequestInit & { next?: { revalidate?: number } };
      const res = await fetch(url, init);
      if (!res.ok) throw new Error(`upstream responded ${res.status}`);
      const manifest = (await res.json()) as Record<string, unknown>;
      if (opts.validate) {
        const errors = validateManifest(manifest);
        if (errors.length) throw new Error(`invalid upstream manifest: ${errors[0]}`);
      }
      return manifest;
    } catch (err) {
      if (opts.fallback) return opts.fallback as Record<string, unknown>;
      throw err;
    }
  };
}

async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    if (body && typeof body === "object" && !Array.isArray(body)) {
      return body as Record<string, unknown>;
    }
    throw new InvalidArgument("request body must be a JSON object");
  } catch (err) {
    if (err instanceof ArdError) throw err;
    throw new InvalidArgument("request body must be valid JSON");
  }
}

/** Individual registry route handlers (`/search`, `/explore`, `/agents`). */
export function createRegistryRoutes(service: RegistryService): {
  search: (req: Request) => Promise<Response>;
  explore: (req: Request) => Promise<Response>;
  agents: (req: Request) => Promise<Response>;
} {
  return {
    search: async (req) => {
      try {
        return jsonResponse(await service.search(await readJson(req)));
      } catch (err) {
        if (err instanceof ArdError) return errorResponse(err);
        throw err;
      }
    },
    explore: async (req) => {
      try {
        return jsonResponse(await service.explore(await readJson(req)));
      } catch (err) {
        if (err instanceof ArdError) return errorResponse(err);
        throw err;
      }
    },
    agents: async (req) => {
      try {
        const url = new URL(req.url);
        const pageSizeRaw = url.searchParams.get("pageSize");
        return jsonResponse(
          await service.listAgents({
            filter: url.searchParams.get("filter") ?? undefined,
            orderBy: url.searchParams.get("orderBy") ?? undefined,
            pageSize: pageSizeRaw ? Number.parseInt(pageSizeRaw, 10) : undefined,
            pageToken: url.searchParams.get("pageToken") ?? undefined,
          }),
        );
      } catch (err) {
        if (err instanceof ArdError) return errorResponse(err);
        throw err;
      }
    },
  };
}

export interface ArdRouteGroup {
  GET: (req: Request) => Promise<Response>;
  POST: (req: Request) => Promise<Response>;
}

export interface ArdHandlers {
  /** Re-export in `app/.well-known/ai-catalog.json/route.ts`. */
  wellKnown: { GET: (req: Request) => Promise<Response> };
  /** Re-export in `app/robots.txt/route.ts`. */
  robots: { GET: (req: Request) => Response };
  /** Re-export in `app/api/ard/[...ard]/route.ts` (501 if no registry given). */
  registry: ArdRouteGroup;
}

export interface CreateArdOptions {
  catalog: CatalogSource;
  registry?: RegistryService;
  catalogOptions?: CatalogRouteOptions;
  robots?: { catalogUrl?: string; origin?: string; base?: string };
}

/**
 * One configuration object → all ARD route handlers, grouped so each App-Router
 * route file is a single re-export. No CLI, no codegen: define once in e.g.
 * `lib/ard.ts`, then re-export per route.
 *
 * @example lib/ard.ts
 *   export const ard = createArd({ catalog, registry });
 * @example app/.well-known/ai-catalog.json/route.ts
 *   export const { GET } = ard.wellKnown;
 * @example app/robots.txt/route.ts
 *   export const { GET } = ard.robots;
 * @example app/api/ard/[...ard]/route.ts
 *   export const { GET, POST } = ard.registry;
 */
export function createArd(opts: CreateArdOptions): ArdHandlers {
  const registry: ArdRouteGroup = opts.registry
    ? createRegistryCatchAll(opts.registry)
    : {
        GET: async () => errorResponse(new NotImplementedByServer("registry not enabled")),
        POST: async () => errorResponse(new NotImplementedByServer("registry not enabled")),
      };
  return {
    wellKnown: { GET: ardCatalogRoute(opts.catalog, opts.catalogOptions) },
    robots: { GET: robotsRoute(opts.robots) },
    registry,
  };
}

/**
 * Catch-all handler for `app/api/ard/[...ard]/route.ts`. Dispatches on the final
 * path segment: `search` (POST), `explore` (POST), `agents` (GET).
 */
export function createRegistryCatchAll(service: RegistryService): {
  GET: (req: Request) => Promise<Response>;
  POST: (req: Request) => Promise<Response>;
} {
  const routes = createRegistryRoutes(service);
  const lastSegment = (req: Request) =>
    new URL(req.url).pathname.replace(/\/+$/, "").split("/").pop();
  return {
    GET: async (req) => {
      if (lastSegment(req) === "agents") return routes.agents(req);
      return errorResponse(new InvalidArgument("unknown registry route"));
    },
    POST: async (req) => {
      const seg = lastSegment(req);
      if (seg === "search") return routes.search(req);
      if (seg === "explore") return routes.explore(req);
      return errorResponse(new InvalidArgument("unknown registry route"));
    },
  };
}
