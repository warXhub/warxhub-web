import { createHash, timingSafeEqual } from "node:crypto";
import {
  CanActivate,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
  type ExecutionContext,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request } from "express";

@Injectable()
export class AdminTokenGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expectedToken = this.configService
      .get<string>("ADMIN_API_TOKEN")
      ?.trim();

    if (!expectedToken) {
      throw new ServiceUnavailableException(
        "Admin authentication is not configured.",
      );
    }

    const request = context.switchToHttp().getRequest<Request>();
    const providedToken = this.getProvidedToken(request);

    if (!providedToken || !this.tokensMatch(providedToken, expectedToken)) {
      throw new UnauthorizedException("A valid admin token is required.");
    }

    return true;
  }

  private getProvidedToken(request: Request): string | null {
    const adminToken = request.headers["x-admin-token"];
    if (typeof adminToken === "string" && adminToken.trim().length > 0) {
      return adminToken.trim();
    }

    const authorization = request.headers.authorization;
    if (typeof authorization !== "string") {
      return null;
    }

    const bearerMatch = /^Bearer\s+(.+)$/i.exec(authorization);
    return bearerMatch?.[1]?.trim() || null;
  }

  private tokensMatch(providedToken: string, expectedToken: string): boolean {
    const providedHash = createHash("sha256").update(providedToken).digest();
    const expectedHash = createHash("sha256").update(expectedToken).digest();
    return timingSafeEqual(providedHash, expectedHash);
  }
}
