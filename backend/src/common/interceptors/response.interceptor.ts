import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { Request } from "express";
import { map, Observable } from "rxjs";

interface ApiResponse<T> {
  data: T;
  meta: {
    requestId: string;
    version: "1";
  };
}

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<ApiResponse<unknown>> {
    const request = context.switchToHttp().getRequest<Request>();
    const requestId = request.requestId ?? randomUUID();

    return next.handle().pipe(
      map(
        (data: unknown): ApiResponse<unknown> => ({
          data: data ?? null,
          meta: {
            requestId,
            version: "1",
          },
        }),
      ),
    );
  }
}
