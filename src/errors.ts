/**
 * ARD wire errors. `ArdError` carries the uppercase `errorCode` classification
 * from the registry OpenAPI and the HTTP status the registry layer maps it to.
 */

export type ArdErrorCode =
  | "INVALID_ARGUMENT"
  | "UNAUTHENTICATED"
  | "NOT_FOUND"
  | "RATE_LIMIT_EXCEEDED"
  | "INTERNAL_ERROR"
  | "NOT_IMPLEMENTED";

export class ArdError extends Error {
  readonly errorCode: ArdErrorCode;
  readonly httpStatus: number;

  constructor(message: string, errorCode: ArdErrorCode = "INTERNAL_ERROR", httpStatus = 500) {
    super(message);
    this.name = "ArdError";
    this.errorCode = errorCode;
    this.httpStatus = httpStatus;
  }

  /** Render the spec `Error` object: `{ errorCode, message }`. */
  toWire(): { errorCode: string; message: string } {
    return { errorCode: this.errorCode, message: this.message };
  }
}

export class InvalidArgument extends ArdError {
  constructor(message: string) {
    super(message, "INVALID_ARGUMENT", 400);
    this.name = "InvalidArgument";
  }
}

export class Unauthenticated extends ArdError {
  constructor(message: string) {
    super(message, "UNAUTHENTICATED", 401);
    this.name = "Unauthenticated";
  }
}

export class NotFound extends ArdError {
  constructor(message: string) {
    super(message, "NOT_FOUND", 404);
    this.name = "NotFound";
  }
}

export class RateLimitExceeded extends ArdError {
  constructor(message: string) {
    super(message, "RATE_LIMIT_EXCEEDED", 429);
    this.name = "RateLimitExceeded";
  }
}

export class NotImplementedByServer extends ArdError {
  constructor(message: string) {
    super(message, "NOT_IMPLEMENTED", 501);
    this.name = "NotImplementedByServer";
  }
}

export class CatalogValidationError extends ArdError {
  readonly errors: string[];
  constructor(message: string, errors: string[] = []) {
    super(message, "INVALID_ARGUMENT", 400);
    this.name = "CatalogValidationError";
    this.errors = errors;
  }
}
