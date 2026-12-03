import { BadRequestException, HttpStatus, type ValidationError } from "@nestjs/common";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import type { ApiErrorBody, ApiErrorCode, ApiErrorDetail } from "@infiniprep/types";

const ERROR_CODES: readonly ApiErrorCode[] = [
  "VALIDATION_FAILED",
  "BAD_REQUEST",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "PAYLOAD_TOO_LARGE",
  "UNSUPPORTED_MEDIA_TYPE",
  "RATE_LIMITED",
  "INTERNAL_ERROR",
  "SERVICE_UNAVAILABLE",
];

class ApiErrorDetailDto implements ApiErrorDetail {
  @ApiProperty({ example: "email" })
  field!: string;

  @ApiProperty({ type: [String], example: ["email must be an email"] })
  issues!: string[];
}

class ApiErrorPayloadDto {
  @ApiProperty({ enum: ERROR_CODES, example: "VALIDATION_FAILED" })
  code!: ApiErrorCode;

  @ApiProperty({ example: "The request input is invalid." })
  message!: string;

  @ApiPropertyOptional({ type: [ApiErrorDetailDto] })
  details?: ApiErrorDetailDto[];

  @ApiPropertyOptional({
    example: "3f2b8c1e-5d7a-4e2b-9c41-0a6f8e2d1b7c",
    description: "Matches the X-Request-Id header and the server logs.",
  })
  requestId?: string;
}

/** OpenAPI schema for {@link ApiErrorBody}; reference it from every documented error response. */
export class ApiErrorResponse implements ApiErrorBody {
  @ApiProperty({ type: ApiErrorPayloadDto })
  error!: ApiErrorPayloadDto;
}

const CODES_BY_STATUS: Readonly<Record<number, ApiErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: "BAD_REQUEST",
  [HttpStatus.UNAUTHORIZED]: "UNAUTHENTICATED",
  [HttpStatus.FORBIDDEN]: "FORBIDDEN",
  [HttpStatus.NOT_FOUND]: "NOT_FOUND",
  [HttpStatus.METHOD_NOT_ALLOWED]: "NOT_FOUND",
  [HttpStatus.CONFLICT]: "CONFLICT",
  [HttpStatus.PAYLOAD_TOO_LARGE]: "PAYLOAD_TOO_LARGE",
  [HttpStatus.UNSUPPORTED_MEDIA_TYPE]: "UNSUPPORTED_MEDIA_TYPE",
  [HttpStatus.TOO_MANY_REQUESTS]: "RATE_LIMITED",
  [HttpStatus.SERVICE_UNAVAILABLE]: "SERVICE_UNAVAILABLE",
};

export function codeForStatus(status: number): ApiErrorCode {
  return CODES_BY_STATUS[status] ?? (status >= 500 ? "INTERNAL_ERROR" : "BAD_REQUEST");
}

/** Raised by the global ValidationPipe; the filter turns it into VALIDATION_FAILED. */
export class InputValidationException extends BadRequestException {
  constructor(readonly details: ApiErrorDetail[]) {
    super("The request input is invalid.");
  }
}

export function toValidationDetails(errors: ValidationError[], parent = ""): ApiErrorDetail[] {
  return errors.flatMap((error) => {
    const field = parent ? `${parent}.${error.property}` : error.property;
    const own = error.constraints ? [{ field, issues: Object.values(error.constraints) }] : [];
    return [...own, ...toValidationDetails(error.children ?? [], field)];
  });
}
