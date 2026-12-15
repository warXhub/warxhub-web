import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import {
  EMAIL_PATTERN,
  HANDLE_PATTERN,
  REPORT_REASONS,
  UUID_PATTERN,
  validateCommunityBuild,
  type CommunityBuildInput,
  type ModerationStatus,
  type ReportReason,
} from "./community-build.validator";
import {
  CommunityRepository,
  type CommunityBuildRow,
  type CommunityProfileRow,
} from "./community.repository";
import {
  SlidingWindowRateLimiter,
  checkPasswordPolicy,
  createSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from "./community-security";
import type { CommunityUser } from "./community-session.guard";

export interface PublicProfile {
  id: string;
  handle: string;
  displayName: string;
  bio: string;
  createdAt: string;
}

export interface PublicBuild extends CommunityBuildRow {
  slots: CommunityBuildInput["slots"];
}

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function toPublicProfile(profile: CommunityProfileRow): PublicProfile {
  return {
    id: profile.id,
    handle: profile.handle,
    displayName: profile.displayName,
    bio: profile.bio,
    createdAt: profile.createdAt,
  };
}

function clean(value: unknown, max: number): string {
  const text = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  return text.slice(0, max);
}

@Injectable()
export class CommunityService {
  private readonly limiter = new SlidingWindowRateLimiter();

  constructor(private readonly repository: CommunityRepository) {}

  private limit(key: string, max: number, windowMs: number): void {
    const result = this.limiter.consume(key, max, windowMs);
    if (!result.allowed) {
      throw new BadRequestException(
        `RATE_LIMITED:${Math.ceil(result.retryAfterMs / 1000)}`,
      );
    }
  }

  async register(input: {
    email: unknown;
    password: unknown;
    handle: unknown;
    displayName: unknown;
    ip: string;
    userAgent: string | null;
  }): Promise<{ profile: PublicProfile; token: string; expiresAt: Date }> {
    this.limit(`register:${input.ip}`, 5, 60 * 60 * 1000);

    const email = clean(input.email, 254).toLowerCase();
    const handle = clean(input.handle, 24).toLowerCase();
    const displayName = clean(input.displayName, 40) || handle;
    const password = typeof input.password === "string" ? input.password : "";

    if (!EMAIL_PATTERN.test(email)) throw new BadRequestException("EMAIL_INVALID");
    if (!HANDLE_PATTERN.test(handle)) throw new BadRequestException("HANDLE_INVALID");
    const policy = checkPasswordPolicy(password);
    if (!policy.ok) throw new BadRequestException(`PASSWORD_${policy.reason}`);

    if (await this.repository.findProfileByEmail(email)) {
      throw new ConflictException("EMAIL_TAKEN");
    }
    if (await this.repository.findProfileByHandle(handle)) {
      throw new ConflictException("HANDLE_TAKEN");
    }

    const profile = await this.repository.createProfile({
      id: randomUUID(),
      handle,
      email,
      passwordHash: await hashPassword(password),
      displayName,
    });

    const session = await this.createSession(profile, input.ip, input.userAgent);
    return { profile: toPublicProfile(profile), ...session };
  }

  async login(input: {
    email: unknown;
    password: unknown;
    ip: string;
    userAgent: string | null;
  }): Promise<{ profile: PublicProfile; token: string; expiresAt: Date }> {
    this.limit(`login:${input.ip}`, 10, 5 * 60 * 1000);
    const email = clean(input.email, 254).toLowerCase();
    const password = typeof input.password === "string" ? input.password : "";
    const profile = EMAIL_PATTERN.test(email)
      ? await this.repository.findProfileByEmail(email)
      : null;
    const valid = profile ? await verifyPassword(password, profile.passwordHash) : false;
    if (!profile || !valid) {
      throw new UnauthorizedException("INVALID_CREDENTIALS");
    }
    const session = await this.createSession(profile, input.ip, input.userAgent);
    return { profile: toPublicProfile(profile), ...session };
  }

  async createSession(
    profile: CommunityProfileRow,
    ip: string,
    userAgent: string | null,
  ): Promise<{ token: string; expiresAt: Date }> {
    const token = createSessionToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    await this.repository.createSession({
      tokenHash: hashSessionToken(token),
      profileId: profile.id,
      expiresAt,
      userAgent: userAgent ? userAgent.slice(0, 200) : null,
      ipHash: hashSessionToken(ip).slice(0, 32),
    });
    await this.repository.deleteExpiredSessions();
    return { token, expiresAt };
  }

  async logout(token: string | null): Promise<void> {
    if (token) await this.repository.deleteSession(hashSessionToken(token));
  }

  me(user: CommunityUser): { user: CommunityUser } {
    return { user };
  }

  async listBuilds(filter: {
    query?: string;
    mode?: string;
    playstyle?: string;
    sort?: string;
    limit?: number;
  }): Promise<PublicBuild[]> {
    const sort =
      filter.sort === "popular" || filter.sort === "rating" ? filter.sort : "newest";
    const limit = Math.min(Math.max(Number(filter.limit) || 20, 1), 50);
    const rows = await this.repository.listBuilds({
      query: clean(filter.query, 60) || undefined,
      mode: clean(filter.mode, 20) || undefined,
      playstyle: clean(filter.playstyle, 20) || undefined,
      sort,
      limit,
      offset: 0,
    });
    return rows as PublicBuild[];
  }

  async getBuild(id: string): Promise<{
    build: PublicBuild;
    comments: Awaited<ReturnType<CommunityRepository["listComments"]>>;
  }> {
    if (!UUID_PATTERN.test(id)) throw new NotFoundException("BUILD_NOT_FOUND");
    const build = await this.repository.findBuild(id);
    if (!build || build.moderationStatus !== "VISIBLE") {
      throw new NotFoundException("BUILD_NOT_FOUND");
    }
    return {
      build: build as PublicBuild,
      comments: await this.repository.listComments(id),
    };
  }

  async publishBuild(user: CommunityUser, raw: CommunityBuildInput): Promise<PublicBuild> {
    this.limit(`publish:${user.id}`, 10, 60 * 60 * 1000);
    const validation = validateCommunityBuild(raw);
    if (!validation.ok) throw new BadRequestException(validation.errors.join(","));
    const build = await this.repository.insertBuild(randomUUID(), user.id, validation.value);
    return build as PublicBuild;
  }

  async updateBuild(
    user: CommunityUser,
    id: string,
    raw: CommunityBuildInput,
  ): Promise<PublicBuild> {
    if (!UUID_PATTERN.test(id)) throw new NotFoundException("BUILD_NOT_FOUND");
    const validation = validateCommunityBuild(raw);
    if (!validation.ok) throw new BadRequestException(validation.errors.join(","));
    const build = await this.repository.updateBuild(id, user.id, validation.value);
    if (!build) throw new ForbiddenException("NOT_BUILD_OWNER");
    return build as PublicBuild;
  }

  async deleteBuild(user: CommunityUser, id: string): Promise<void> {
    if (!UUID_PATTERN.test(id)) throw new NotFoundException("BUILD_NOT_FOUND");
    const removed = await this.repository.deleteBuild(id, user.id);
    if (!removed) throw new ForbiddenException("NOT_BUILD_OWNER");
  }

  async rate(user: CommunityUser, id: string, stars: unknown): Promise<void> {
    this.limit(`rate:${user.id}`, 60, 60 * 60 * 1000);
    const value = Number(stars);
    if (!Number.isInteger(value) || value < 1 || value > 5) {
      throw new BadRequestException("RATING_INVALID");
    }
    await this.requireVisibleBuild(id);
    await this.repository.upsertRating(id, user.id, value);
  }

  async favorite(user: CommunityUser, id: string): Promise<{ favorited: boolean }> {
    this.limit(`favorite:${user.id}`, 120, 60 * 60 * 1000);
    await this.requireVisibleBuild(id);
    return { favorited: await this.repository.toggleFavorite(id, user.id) };
  }

  async comment(
    user: CommunityUser,
    id: string,
    body: unknown,
  ): Promise<{ comments: Awaited<ReturnType<CommunityRepository["listComments"]>> }> {
    this.limit(`comment:${user.id}`, 30, 60 * 60 * 1000);
    const text = typeof body === "string" ? body.replace(/\s+/g, " ").trim() : "";
    if (text.length < 1 || text.length > 500) {
      throw new BadRequestException("COMMENT_INVALID");
    }
    await this.requireVisibleBuild(id);
    await this.repository.addComment(randomUUID(), id, user.id, text);
    return { comments: await this.repository.listComments(id) };
  }

  async report(
    user: CommunityUser,
    input: { buildId?: unknown; commentId?: unknown; reason?: unknown; details?: unknown },
  ): Promise<{ reported: true }> {
    this.limit(`report:${user.id}`, 20, 24 * 60 * 60 * 1000);
    const reason = clean(input.reason, 20) as ReportReason;
    if (!REPORT_REASONS.includes(reason)) throw new BadRequestException("REASON_INVALID");
    const details = clean(input.details, 500);
    const buildId = typeof input.buildId === "string" ? input.buildId : null;
    const commentId = typeof input.commentId === "string" ? input.commentId : null;
    if (!buildId && !commentId) throw new BadRequestException("REPORT_TARGET_REQUIRED");
    if (buildId && !UUID_PATTERN.test(buildId)) {
      throw new BadRequestException("REPORT_TARGET_INVALID");
    }
    if ((await this.repository.countRecentReports(user.id, 24)) >= 10) {
      throw new BadRequestException("REPORT_LIMIT_REACHED");
    }
    await this.repository.addReport({
      id: randomUUID(),
      buildId,
      commentId,
      reporterId: user.id,
      reason,
      details,
    });
    return { reported: true };
  }

  async publicProfile(handle: string): Promise<{
    profile: PublicProfile;
    builds: PublicBuild[];
  }> {
    const normalized = handle.toLowerCase();
    if (!HANDLE_PATTERN.test(normalized)) throw new NotFoundException("PROFILE_NOT_FOUND");
    const profile = await this.repository.findProfileByHandle(normalized);
    if (!profile) throw new NotFoundException("PROFILE_NOT_FOUND");
    const builds = await this.repository.listBuilds({ limit: 50, offset: 0 });
    return {
      profile: toPublicProfile(profile),
      builds: (builds as PublicBuild[]).filter((build) => build.authorId === profile.id),
    };
  }

  async moderate(
    user: CommunityUser,
    id: string,
    status: unknown,
    note: unknown,
  ): Promise<{ moderated: boolean }> {
    if (user.role !== "admin") throw new ForbiddenException("ADMIN_REQUIRED");
    if (!UUID_PATTERN.test(id)) throw new NotFoundException("BUILD_NOT_FOUND");
    const normalized = status === "HIDDEN" || status === "REMOVED" ? status : "VISIBLE";
    const ok = await this.repository.setModeration(
      id,
      normalized as ModerationStatus,
      clean(note, 280) || null,
    );
    if (!ok) throw new NotFoundException("BUILD_NOT_FOUND");
    return { moderated: true };
  }

  async requestPasswordReset(email: unknown, ip: string): Promise<{ requested: true; token?: string }> {
    this.limit(`reset:${ip}`, 3, 60 * 60 * 1000);
    const normalized = clean(email, 254).toLowerCase();
    const profile = EMAIL_PATTERN.test(normalized)
      ? await this.repository.findProfileByEmail(normalized)
      : null;
    // Always answer generically: no account enumeration.
    if (!profile || profile.deletedAt) return { requested: true };

    const token = createSessionToken();
    await this.repository.createPasswordReset(
      hashSessionToken(token),
      profile.id,
      new Date(Date.now() + 30 * 60 * 1000),
    );
    return this.maybeEchoToken({ requested: true }, token);
  }

  async confirmPasswordReset(token: unknown, password: unknown): Promise<{ updated: true }> {
    this.limit("reset-confirm", 20, 60 * 60 * 1000);
    const raw = typeof token === "string" ? token.trim() : "";
    const policy = checkPasswordPolicy(typeof password === "string" ? password : "");
    if (!raw) throw new BadRequestException("RESET_TOKEN_INVALID");
    if (!policy.ok) throw new BadRequestException(`PASSWORD_${policy.reason}`);

    const profileId = await this.repository.consumePasswordReset(hashSessionToken(raw));
    if (!profileId) throw new BadRequestException("RESET_TOKEN_INVALID");

    await this.repository.updatePasswordHash(profileId, await hashPassword(password as string));
    await this.repository.revokeSessions(profileId);
    return { updated: true };
  }

  async requestEmailVerification(
    user: CommunityUser,
  ): Promise<{ requested: true; token?: string }> {
    this.limit(`verify:${user.id}`, 5, 60 * 60 * 1000);
    const token = createSessionToken();
    await this.repository.createEmailVerification(
      hashSessionToken(token),
      user.id,
      new Date(Date.now() + 24 * 60 * 60 * 1000),
    );
    return this.maybeEchoToken({ requested: true }, token);
  }

  async confirmEmailVerification(token: unknown): Promise<{ verified: true }> {
    this.limit("verify-confirm", 20, 60 * 60 * 1000);
    const raw = typeof token === "string" ? token.trim() : "";
    if (!raw) throw new BadRequestException("VERIFICATION_TOKEN_INVALID");
    const profileId = await this.repository.consumeEmailVerification(hashSessionToken(raw));
    if (!profileId) throw new BadRequestException("VERIFICATION_TOKEN_INVALID");
    await this.repository.markEmailVerified(profileId);
    return { verified: true };
  }

  async deleteAccount(user: CommunityUser, password: unknown): Promise<{ deleted: true }> {
    this.limit(`delete:${user.id}`, 5, 60 * 60 * 1000);
    const profile = await this.repository.findProfileById(user.id);
    if (!profile || profile.deletedAt) throw new NotFoundException("PROFILE_NOT_FOUND");
    const valid = await verifyPassword(
      typeof password === "string" ? password : "",
      profile.passwordHash,
    );
    if (!valid) throw new UnauthorizedException("INVALID_CREDENTIALS");

    const suffix = randomUUID().replace(/-/g, "").slice(0, 10);
    await this.repository.softDeleteProfile(user.id, {
      handle: `deleted_${suffix}`.slice(0, 24),
      email: `deleted_${suffix}@deleted.invalid`,
    });
    return { deleted: true };
  }

  /**
   * Token echo exists only for local E2E runs (no mail service is configured).
   * Disabled by default; never enable it in a public deployment.
   */
  private maybeEchoToken<T extends object>(payload: T, token: string): T & { token?: string } {
    return process.env.COMMUNITY_E2E_TOKEN_ECHO === "true"
      ? { ...payload, token }
      : payload;
  }

  private async requireVisibleBuild(id: string): Promise<void> {
    if (!UUID_PATTERN.test(id)) throw new NotFoundException("BUILD_NOT_FOUND");
    const build = await this.repository.findBuild(id);
    if (!build || build.moderationStatus !== "VISIBLE") {
      throw new NotFoundException("BUILD_NOT_FOUND");
    }
  }
}
