import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";

interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details: unknown;
    requestId: string;
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function errorCodeForStatus(status: number): string {
  const knownCodes: Record<number, string> = {
    [HttpStatus.BAD_REQUEST]: "BAD_REQUEST",
    [HttpStatus.UNAUTHORIZED]: "UNAUTHORIZED",
    [HttpStatus.FORBIDDEN]: "FORBIDDEN",
    [HttpStatus.NOT_FOUND]: "NOT_FOUND",
    [HttpStatus.CONFLICT]: "CONFLICT",
    [HttpStatus.UNPROCESSABLE_ENTITY]: "UNPROCESSABLE_ENTITY",
    [HttpStatus.TOO_MANY_REQUESTS]: "TOO_MANY_REQUESTS",
    [HttpStatus.INTERNAL_SERVER_ERROR]: "INTERNAL_SERVER_ERROR",
    [HttpStatus.SERVICE_UNAVAILABLE]: "SERVICE_UNAVAILABLE",
  };

  return knownCodes[status] ?? `HTTP_${status}`;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const httpContext = host.switchToHttp();
    const request = httpContext.getRequest<Request>();
    const response = httpContext.getResponse<Response>();
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : null;

    let message = status >= HttpStatus.INTERNAL_SERVER_ERROR
      ? "Internal server error"
      : "Request failed";
    let details: unknown = null;

    if (typeof exceptionResponse === "string") {
      message = exceptionResponse;
    } else if (isRecord(exceptionResponse)) {
      const responseMessage = exceptionResponse.message;

      if (typeof responseMessage === "string") {
        message = responseMessage;
      } else if (Array.isArray(responseMessage)) {
        message = "Validation failed";
        details = responseMessage;
      }

      if (exceptionResponse.details !== undefined) {
        details = exceptionResponse.details;
      }
    }

    const body: ApiErrorResponse = {
      error: {
        code: errorCodeForStatus(status),
        message,
        details,
        requestId: request.requestId ?? randomUUID(),
      },
    };

    response.status(status).json(body);
  }
}
