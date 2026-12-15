import {
  CanActivate,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  type ExecutionContext,
} from "@nestjs/common";
import type { Request } from "express";
import { CommunityRepository } from "./community.repository";
import {
  hashSessionToken,
  parseCookie,
  resolveRole,
} from "./community-security";

export const COMMUNITY_SESSION_COOKIE = "warxhub_session";

export interface CommunityUser {
  id: string;
  handle: string;
  displayName: string;
  role: "user" | "admin";
}

export type CommunityRequest = Request & { communityUser?: CommunityUser };

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Session auth. The role is always read from the persisted profile row.
 * Mutations additionally require the CSRF header (defence in depth on top of
 * SameSite=Strict cookies).
 */
@Injectable()
export class CommunitySessionGuard implements CanActivate {
  constructor(private readonly repository: CommunityRepository) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<CommunityRequest>();
    const token = parseCookie(request.headers.cookie, COMMUNITY_SESSION_COOKIE);
    if (!token) {
      throw new UnauthorizedException("AUTH_REQUIRED");
    }

    const profile = await this.repository.findSessionProfile(hashSessionToken(token));
    if (!profile) {
      throw new UnauthorizedException("SESSION_INVALID");
    }

    if (MUTATING_METHODS.has(request.method.toUpperCase())) {
      const csrf = request.headers["x-warxhub-csrf"];
      if (csrf !== "1") {
        throw new ForbiddenException("CSRF_HEADER_MISSING");
      }
    }

    request.communityUser = {
      id: profile.id,
      handle: profile.handle,
      displayName: profile.displayName,
      role: resolveRole(profile.role),
    };
    return true;
  }
}

export function requireCommunityUser(request: CommunityRequest): CommunityUser {
  if (!request.communityUser) {
    throw new UnauthorizedException("AUTH_REQUIRED");
  }
  return request.communityUser;
}
