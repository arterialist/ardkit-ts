/**
 * Helpers for ARD discovery hints that point crawlers at a catalog:
 * robots.txt `Agentmap:`, the HTML `<link rel="ai-catalog">` tag, and DNS records.
 */

export const WELL_KNOWN_PATH = "/.well-known/ai-catalog.json";

export function wellKnownUrl(origin: string): string {
  return origin.replace(/\/+$/, "") + WELL_KNOWN_PATH;
}

export function agentmapLine(catalogUrl: string): string {
  return `Agentmap: ${catalogUrl}`;
}

/** Add an `Agentmap:` directive to robots.txt content (idempotent). */
export function augmentRobots(existing: string | null | undefined, catalogUrl: string): string {
  const line = agentmapLine(catalogUrl);
  const body = (existing ?? "").replace(/\s+$/, "");
  for (const existingLine of body.split("\n")) {
    if (existingLine.trim().toLowerCase() === line.toLowerCase()) return body + "\n";
  }
  return (body ? body + "\n" + line : line) + "\n";
}

export function linkTag(catalogUrl: string): string {
  return `<link rel="ai-catalog" href="${catalogUrl}">`;
}

export function dnsRecords(
  domain: string,
  opts: { catalogUrl?: string; searchUrl?: string } = {},
): string[] {
  const records: string[] = [];
  if (opts.catalogUrl) {
    records.push(`_catalog._agents.${domain}. IN TXT "url=${opts.catalogUrl}"`);
  }
  if (opts.searchUrl) {
    records.push(`_search._agents.${domain}. IN TXT "url=${opts.searchUrl}"`);
  }
  return records;
}
