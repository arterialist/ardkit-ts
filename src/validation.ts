/**
 * Conformance validation against the vendored ARD JSON Schema.
 *
 * `validateManifest` checks a manifest against `schemas/ai-catalog.schema.json`
 * (the authoritative runtime contract) using Ajv (draft 2020-12) and returns a
 * list of human-readable errors (empty == valid).
 */
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

import schema from "../schemas/ai-catalog.schema.json";
import { CatalogValidationError } from "./errors.js";
import { SPEC_VERSION as SCHEMA_SPEC_VERSION, type CatalogManifest } from "./schema.js";

let _validate: ((data: unknown) => boolean) & { errors?: unknown[] | null };

function getValidator() {
  if (!_validate) {
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    addFormats(ajv);
    _validate = ajv.compile(schema as object);
  }
  return _validate;
}

export const SPEC_VERSION = SCHEMA_SPEC_VERSION;

export function validateManifest(manifest: CatalogManifest | Record<string, unknown>): string[] {
  const validate = getValidator();
  const ok = validate(manifest);
  if (ok) return [];
  const errors = validate.errors ?? [];
  return errors.map((e) => {
    const err = e as { instancePath?: string; message?: string };
    const where = err.instancePath && err.instancePath.length ? err.instancePath : "<root>";
    return `${where}: ${err.message ?? "invalid"}`;
  });
}

export function isValid(manifest: CatalogManifest | Record<string, unknown>): boolean {
  return validateManifest(manifest).length === 0;
}

export function assertValid(manifest: CatalogManifest | Record<string, unknown>): void {
  const errors = validateManifest(manifest);
  if (errors.length) {
    throw new CatalogValidationError(
      `manifest failed ARD schema validation (${errors.length} error(s))`,
      errors,
    );
  }
}
