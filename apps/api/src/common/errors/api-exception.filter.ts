import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import type { ApiErrorBody } from "@infiniprep/types";
import { codeForStatus, InputValidationException } from "./api-error.js";

const GENERIC_MESSAGES: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: "The request could not be processed.",
  [HttpStatus.NOT_FOUND]: "The requested resource was not found.",
  [HttpStatus.METHOD_NOT_ALLOWED]: "The requested resource was not found.",
  [HttpStatus.PAYLOAD_TOO_LARGE]: "The request body is too large.",
  [HttpStatus.UNSUPPORTED_MEDIA_TYPE]: "The request content type is not supported.",
};
const INTERNAL_MESSAGE = "An unexpected error occurred.";

/** The slice of the Express response this filter uses. */
interface JsonResponse {
  headersSent: boolean;
  status(code: number): { json(body: unknown): void };
}

function genericMessage(status: number): string {
  return GENERIC_MESSAGES[status] ?? "The request could not be processed.";
}

/** Errors thrown outside Nest's HttpException, e.g. by body-parser, carry an HTTP status. */
function statusOf(exception: unknown): number | undefined {
  if (typeof exception !== "object" || exception === null) return undefined;
  const { status, statusCode } = exception as { status?: unknown; statusCode?: unknown };
  const value = typeof status === "number" ? status : statusCode;
  return typeof value === "number" && value >= 400 && value < 600 ? value : undefined;
}

/**
 * Turns every exception into an {@link ApiErrorBody}. Client errors keep a safe
 * message; server errors are logged with their stack and answered generically.
 */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger("ApiExceptionFilter");

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<JsonResponse>();
    const { status, body } = this.toBody(exception);
    // Set by request logging; lets a client quote the ID that finds the server logs.
    const requestId = http.getRequest<{ id?: unknown }>().id;
    if (typeof requestId === "string") body.error.requestId = requestId;

    if (status >= 500) {
      // The logger's error serializer scrubs credentials from the message and stack.
      this.logger.error(exception instanceof Error ? exception : "Non-error thrown");
    }
    if (!response.headersSent) response.status(status).json(body);
  }

  private toBody(exception: unknown): { status: number; body: ApiErrorBody } {
    if (exception instanceof InputValidationException) {
      return {
        status: HttpStatus.BAD_REQUEST,
        body: {
          error: {
            code: "VALIDATION_FAILED",
            message: exception.message,
            details: exception.details,
          },
        },
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      // Nest wraps library errors (malformed JSON, oversized bodies) as HttpExceptions
      // with a `cause`; their text can echo input, so only cause-free 4xx messages,
      // which our own code writes, reach the client.
      const message =
        status >= 500
          ? INTERNAL_MESSAGE
          : exception.cause === undefined
            ? exception.message
            : genericMessage(status);
      return { status, body: { error: { code: codeForStatus(status), message } } };
    }

    const status = statusOf(exception);
    if (status !== undefined && status < 500) {
      // Raw library errors may echo input; never forward their text.
      return {
        status,
        body: { error: { code: codeForStatus(status), message: genericMessage(status) } },
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: { error: { code: "INTERNAL_ERROR", message: INTERNAL_MESSAGE } },
    };
  }
}
