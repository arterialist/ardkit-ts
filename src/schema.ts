/**
 * Zod schemas mirroring the ARD `ai-catalog.json` manifest schema
 * (`spec/schemas/ai-catalog.schema.json`). Types are inferred from the schemas,
 * so the runtime contract and the TypeScript types stay in lockstep.
 */
import { z } from "zod";

export const SPEC_VERSION = "1.0" as const;

/** `urn:air:<publisher>(:<segment>)+` — matches the schema's `identifier` pattern. */
export const URN_PATTERN = /^urn:air:[a-zA-Z0-9.-]+(:[a-zA-Z0-9._-]+)+$/;

export const trustSchemaSchema = z
  .object({
    identifier: z.string(),
    version: z.string(),
    governanceUri: z.string().url().optional(),
    verificationMethods: z.array(z.string()).optional(),
  })
  .strict();

export const attestationSchema = z
  .object({
    type: z.string(),
    uri: z.string().url(),
    mediaType: z.string(),
    digest: z.string().optional(),
  })
  .strict();

export const provenanceLinkSchema = z
  .object({
    relation: z.enum(["derivedFrom", "publishedFrom", "copiedFrom"]),
    sourceId: z.string(),
    sourceDigest: z.string().optional(),
  })
  .strict();

export const trustManifestSchema = z
  .object({
    identity: z.string(),
    identityType: z.enum(["spiffe", "did", "https", "other"]).optional(),
    trustSchema: trustSchemaSchema.optional(),
    attestations: z.array(attestationSchema).optional(),
    provenance: z.array(provenanceLinkSchema).optional(),
    signature: z.string().optional(),
  })
  .strict();

export const hostInfoSchema = z
  .object({
    displayName: z.string(),
    identifier: z.string().optional(),
    documentationUrl: z.string().url().optional(),
    logoUrl: z.string().url().optional(),
    trustManifest: trustManifestSchema.optional(),
  })
  .strict();

const metadataValue = z.union([z.string(), z.number(), z.boolean(), z.null()]);

export const catalogEntrySchema = z
  .object({
    identifier: z.string().regex(URN_PATTERN, {
      message: "identifier must be a valid ARD URN (urn:air:<publisher>:<namespace>:<name>)",
    }),
    displayName: z.string(),
    type: z.string(),
    url: z.string().url().optional(),
    data: z.record(z.unknown()).optional(),
    description: z.string().optional(),
    tags: z.array(z.string()).optional(),
    capabilities: z.array(z.string()).optional(),
    representativeQueries: z.array(z.string()).min(2).max(5).optional(),
    version: z.string().optional(),
    updatedAt: z.string().datetime({ offset: true }).optional(),
    metadata: z.record(metadataValue).optional(),
    trustManifest: trustManifestSchema.optional(),
  })
  // Entries may carry response-only fields (score/source) and custom keys.
  .passthrough()
  .refine((e) => (e.url != null) !== (e.data != null), {
    message: "catalog entry must set exactly one of 'url' or 'data'",
    path: ["url"],
  });

export const catalogManifestSchema = z
  .object({
    specVersion: z.literal(SPEC_VERSION).default(SPEC_VERSION),
    host: hostInfoSchema.optional(),
    entries: z.array(catalogEntrySchema).default([]),
  })
  .strict();

export type TrustSchema = z.infer<typeof trustSchemaSchema>;
export type Attestation = z.infer<typeof attestationSchema>;
export type ProvenanceLink = z.infer<typeof provenanceLinkSchema>;
export type TrustManifest = z.infer<typeof trustManifestSchema>;
export type HostInfo = z.infer<typeof hostInfoSchema>;
export type CatalogEntry = z.infer<typeof catalogEntrySchema>;
export type CatalogEntryInput = z.input<typeof catalogEntrySchema>;
export type CatalogManifest = z.infer<typeof catalogManifestSchema>;
