/** Contracts shared by the web app and the API. */
export interface ServiceStatus {
  service: string;
  status: "ok";
}

/** Stable, machine-readable error codes. Clients branch on these, never on messages. */
export type ApiErrorCode =
  | "VALIDATION_FAILED"
  | "BAD_REQUEST"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR"
  | "SERVICE_UNAVAILABLE";

export interface ApiErrorDetail {
  /** Dotted path of the offending input field, e.g. `address.pincode`. */
  field: string;
  issues: string[];
}

/** Every non-2xx API response has this body. It never carries stack traces or internals. */
export interface ApiErrorBody {
  error: {
    code: ApiErrorCode;
    message: string;
    details?: ApiErrorDetail[];
    /** Matches the X-Request-Id header and the server logs; quote it when asking for help. */
    requestId?: string;
  };
}
