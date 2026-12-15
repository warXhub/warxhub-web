import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import type { CommunityBuildInput } from "./community-build.validator";
import { CommunityService } from "./community.service";
import {
  COMMUNITY_SESSION_COOKIE,
  CommunitySessionGuard,
  requireCommunityUser,
  type CommunityRequest,
} from "./community-session.guard";
import { parseCookie } from "./community-security";

type BodyRecord = Record<string, unknown>;

@ApiTags("fortnite-community")
@Controller("community")
export class CommunityController {
  constructor(private readonly community: CommunityService) {}

  private setSessionCookie(
    response: Response,
    token: string,
    expiresAt: Date,
  ): void {
    response.cookie(COMMUNITY_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      expires: expiresAt,
    });
  }

  @Post("auth/register")
  @ApiOperation({ summary: "Register a community profile" })
  async register(
    @Body() body: BodyRecord,
    @Req() request: CommunityRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.community.register({
      email: body.email,
      password: body.password,
      handle: body.handle,
      displayName: body.displayName,
      ip: request.ip ?? "unknown",
      userAgent: request.headers["user-agent"] ?? null,
    });
    this.setSessionCookie(response, result.token, result.expiresAt);
    return { profile: result.profile };
  }

  @Post("auth/login")
  @ApiOperation({ summary: "Log in with email and password" })
  async login(
    @Body() body: BodyRecord,
    @Req() request: CommunityRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.community.login({
      email: body.email,
      password: body.password,
      ip: request.ip ?? "unknown",
      userAgent: request.headers["user-agent"] ?? null,
    });
    this.setSessionCookie(response, result.token, result.expiresAt);
    return { profile: result.profile };
  }

  @Post("auth/logout")
  @UseGuards(CommunitySessionGuard)
  @ApiOperation({ summary: "End the current session" })
  async logout(
    @Req() request: CommunityRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    const token = parseCookie(request.headers.cookie, COMMUNITY_SESSION_COOKIE);
    await this.community.logout(token);
    response.clearCookie(COMMUNITY_SESSION_COOKIE, { path: "/" });
    return { loggedOut: true };
  }

  @Get("auth/me")
  @UseGuards(CommunitySessionGuard)
  @ApiOperation({ summary: "Current community user" })
  me(@Req() request: CommunityRequest) {
    return this.community.me(requireCommunityUser(request));
  }

  @Get("builds")
  @ApiOperation({ summary: "List public community builds" })
  list(
    @Query("q") q?: string,
    @Query("mode") mode?: string,
    @Query("playstyle") playstyle?: string,
    @Query("sort") sort?: string,
    @Query("limit") limit?: string,
  ) {
    return this.community.listBuilds({
      query: q,
      mode,
      playstyle,
      sort,
      limit: Number(limit),
    });
  }

  @Get("builds/:id")
  @ApiOperation({ summary: "Community build detail with comments" })
  getBuild(@Param("id") id: string) {
    return this.community.getBuild(id);
  }

  @Get("profiles/:handle")
  @ApiOperation({ summary: "Public community profile and its builds" })
  profile(@Param("handle") handle: string) {
    return this.community.publicProfile(handle);
  }
}

@ApiTags("fortnite-community")
@Controller("community")
export class CommunityMutationsController {
  constructor(private readonly community: CommunityService) {}

  @Post("builds")
  @UseGuards(CommunitySessionGuard)
  @ApiOperation({ summary: "Publish a build from a local loadout" })
  publish(@Req() request: CommunityRequest, @Body() body: CommunityBuildInput) {
    return this.community.publishBuild(requireCommunityUser(request), body);
  }

  @Patch("builds/:id")
  @UseGuards(CommunitySessionGuard)
  @ApiOperation({ summary: "Update an own build" })
  update(
    @Req() request: CommunityRequest,
    @Param("id") id: string,
    @Body() body: CommunityBuildInput,
  ) {
    return this.community.updateBuild(requireCommunityUser(request), id, body);
  }

  @Delete("builds/:id")
  @UseGuards(CommunitySessionGuard)
  @ApiOperation({ summary: "Delete an own build" })
  async remove(@Req() request: CommunityRequest, @Param("id") id: string) {
    await this.community.deleteBuild(requireCommunityUser(request), id);
    return { deleted: true };
  }

  @Post("builds/:id/rating")
  @UseGuards(CommunitySessionGuard)
  @ApiOperation({ summary: "Rate a build (1-5 stars)" })
  async rate(
    @Req() request: CommunityRequest,
    @Param("id") id: string,
    @Body() body: BodyRecord,
  ) {
    await this.community.rate(requireCommunityUser(request), id, body.stars);
    return { rated: true };
  }

  @Post("builds/:id/favorite")
  @UseGuards(CommunitySessionGuard)
  @ApiOperation({ summary: "Toggle a favorite" })
  favorite(@Req() request: CommunityRequest, @Param("id") id: string) {
    return this.community.favorite(requireCommunityUser(request), id);
  }

  @Post("builds/:id/comments")
  @UseGuards(CommunitySessionGuard)
  @ApiOperation({ summary: "Add a comment" })
  comment(
    @Req() request: CommunityRequest,
    @Param("id") id: string,
    @Body() body: BodyRecord,
  ) {
    return this.community.comment(requireCommunityUser(request), id, body.body);
  }

  @Post("builds/:id/reports")
  @UseGuards(CommunitySessionGuard)
  @ApiOperation({ summary: "Report a build" })
  report(
    @Req() request: CommunityRequest,
    @Param("id") id: string,
    @Body() body: BodyRecord,
  ) {
    return this.community.report(requireCommunityUser(request), {
      buildId: id,
      reason: body.reason,
      details: body.details,
    });
  }

  @Post("builds/:id/moderation")
  @UseGuards(CommunitySessionGuard)
  @ApiOperation({ summary: "Moderate a build (admin role required)" })
  moderate(
    @Req() request: CommunityRequest,
    @Param("id") id: string,
    @Body() body: BodyRecord,
  ) {
    return this.community.moderate(
      requireCommunityUser(request),
      id,
      body.status,
      body.note,
    );
  }

  @Post("auth/password-reset/request")
  @ApiOperation({ summary: "Request a password reset (generic response)" })
  requestPasswordReset(@Req() request: CommunityRequest, @Body() body: BodyRecord) {
    return this.community.requestPasswordReset(body.email, request.ip ?? "unknown");
  }

  @Post("auth/password-reset/confirm")
  @ApiOperation({ summary: "Consume a reset token and set a new password" })
  confirmPasswordReset(@Body() body: BodyRecord) {
    return this.community.confirmPasswordReset(body.token, body.password);
  }

  @Post("auth/verify-email/request")
  @UseGuards(CommunitySessionGuard)
  @ApiOperation({ summary: "Create an email verification token for the session" })
  requestEmailVerification(@Req() request: CommunityRequest) {
    return this.community.requestEmailVerification(requireCommunityUser(request));
  }

  @Post("auth/verify-email/confirm")
  @ApiOperation({ summary: "Confirm an email verification token" })
  confirmEmailVerification(@Body() body: BodyRecord) {
    return this.community.confirmEmailVerification(body.token);
  }

  @Delete("auth/account")
  @UseGuards(CommunitySessionGuard)
  @ApiOperation({ summary: "Soft-delete the own account and revoke all sessions" })
  async deleteAccount(
    @Req() request: CommunityRequest,
    @Body() body: BodyRecord,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.community.deleteAccount(requireCommunityUser(request), body.password);
    response.clearCookie(COMMUNITY_SESSION_COOKIE, { path: "/" });
    return { deleted: true };
  }
}


