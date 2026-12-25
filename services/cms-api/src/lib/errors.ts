import { ZodError } from "zod";

export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "AppError";
  }
}

export class ConflictError extends AppError {
  constructor(message = "The file changed in GitHub after it was loaded. Your draft is still saved; reload before publishing again.") {
    super(409, "conflict", message);
    this.name = "ConflictError";
  }
}

export class ConfigurationError extends AppError {
  constructor(message = "This Worker is missing required GitHub or storage configuration.") {
    super(503, "not_configured", message);
    this.name = "ConfigurationError";
  }
}

export class UpstreamError extends AppError {
  constructor(message = "The content store could not complete that request.") {
    super(502, "upstream_error", message);
    this.name = "UpstreamError";
  }
}

export function validationFields(error: ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.map((part) => String(part)).join(".") || "_form";
    if (!fields[key]) fields[key] = issue.message;
  }
  return fields;
}

export function errorBody(code: string, message: string, fields?: Record<string, string>) {
  return { error: { code, message, ...(fields ? { fields } : {}) } };
}
