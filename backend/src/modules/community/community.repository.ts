import { Injectable } from "@nestjs/common";
import type { QueryResultRow } from "pg";
import { DatabaseService } from "../../common/database/database.service";
import type {
  CommunityBuildInput,
  CommunityRole,
  ModerationStatus,
} from "./community-build.validator";
export interface CommunityProfileRow {
  id: string;
  handle: string;
  email: string;
  passwordHash: string;
  role: CommunityRole;
  displayName: string;
  bio: string;
  createdAt: string;
  deletedAt: string | null;
}

export interface CommunityBuildRow {
  id: string;
  authorId: string;
  authorHandle: string;
  authorDisplayName: string;
  title: string;
  description: string;
  mode: string;
  playstyle: string;
  slots: unknown;
  shareCode: string;
  moderationStatus: ModerationStatus;
  createdAt: string;
  updatedAt: string;
  ratingCount: number;
  ratingAverage: number;
  favoriteCount: number;
  commentCount: number;
}

interface ProfileDbRow extends QueryResultRow {
  id: string;
  handle: string;
  email: string;
  password_hash: string;
  role: string;
  display_name: string;
  bio: string;
  created_at: Date;
  deleted_at: Date | null;
}

interface BuildDbRow extends QueryResultRow {
  id: string;
  author_id: string;
  handle: string;
  display_name: string;
  title: string;
  description: string;
  mode: string;
  playstyle: string;
  slots: unknown;
  share_code: string;
  moderation_status: string;
  created_at: Date;
  updated_at: Date;
  rating_count: string | number;
  rating_avg: string | number;
  favorite_count: string | number;
  comment_count: string | number;
}

function iso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function toProfile(row: ProfileDbRow): CommunityProfileRow {
  return {
    id: row.id,
    handle: row.handle,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role === "admin" ? "admin" : "user",
    displayName: row.display_name,
    bio: row.bio,
    createdAt: iso(row.created_at),
    deletedAt: row.deleted_at ? iso(row.deleted_at) : null,
  };
}

function toBuild(row: BuildDbRow): CommunityBuildRow {
  return {
    id: row.id,
    authorId: row.author_id,
    authorHandle: row.handle,
    authorDisplayName: row.display_name,
    title: row.title,
    description: row.description,
    mode: row.mode,
    playstyle: row.playstyle,
    slots: row.slots,
    shareCode: row.share_code,
    moderationStatus:
      row.moderation_status === "HIDDEN" || row.moderation_status === "REMOVED"
        ? row.moderation_status
        : "VISIBLE",
    createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at),
    ratingCount: Number(row.rating_count ?? 0),
    ratingAverage: Number(row.rating_avg ?? 0),
    favoriteCount: Number(row.favorite_count ?? 0),
    commentCount: Number(row.comment_count ?? 0),
  };
}

const BUILD_SELECT = `
  SELECT b.id, b.author_id, p.handle, p.display_name, b.title, b.description,
         b.mode, b.playstyle, b.slots, b.share_code, b.moderation_status,
         b.created_at, b.updated_at,
         COALESCE(r.rating_count, 0) AS rating_count,
         COALESCE(r.rating_avg, 0) AS rating_avg,
         COALESCE(f.favorite_count, 0) AS favorite_count,
         COALESCE(c.comment_count, 0) AS comment_count
  FROM community_builds b
  JOIN community_profiles p ON p.id = b.author_id
  LEFT JOIN (
    SELECT build_id, COUNT(*) AS rating_count, ROUND(AVG(stars)::numeric, 2) AS rating_avg
    FROM community_ratings GROUP BY build_id
  ) r ON r.build_id = b.id
  LEFT JOIN (
    SELECT build_id, COUNT(*) AS favorite_count FROM community_favorites GROUP BY build_id
  ) f ON f.build_id = b.id
  LEFT JOIN (
    SELECT build_id, COUNT(*) AS comment_count FROM community_comments
    WHERE moderation_status = 'VISIBLE' GROUP BY build_id
  ) c ON c.build_id = b.id
`;

export interface BuildListFilter {
  query?: string;
  mode?: string;
  playstyle?: string;
  sort?: "newest" | "popular" | "rating";
  limit: number;
  offset: number;
}


@Injectable()
export class CommunityRepository {
  constructor(private readonly database: DatabaseService) {}

  private pool() {
    return this.database.getPool();
  }

  async createProfile(input: {
    id: string;
    handle: string;
    email: string;
    passwordHash: string;
    displayName: string;
  }): Promise<CommunityProfileRow> {
    const result = await this.pool().query<ProfileDbRow>(
      `INSERT INTO community_profiles (id, handle, email, password_hash, display_name)
       VALUES ($1, $2, lower($3), $4, $5) RETURNING *`,
      [input.id, input.handle, input.email, input.passwordHash, input.displayName],
    );
    return toProfile(result.rows[0]);
  }

  async findProfileByEmail(email: string): Promise<CommunityProfileRow | null> {
    const result = await this.pool().query<ProfileDbRow>(
      "SELECT * FROM community_profiles WHERE lower(email) = lower($1) AND deleted_at IS NULL LIMIT 1",
      [email],
    );
    return result.rows[0] ? toProfile(result.rows[0]) : null;
  }

  async findProfileByHandle(handle: string): Promise<CommunityProfileRow | null> {
    const result = await this.pool().query<ProfileDbRow>(
      "SELECT * FROM community_profiles WHERE handle = $1 LIMIT 1",
      [handle],
    );
    return result.rows[0] ? toProfile(result.rows[0]) : null;
  }

  async findProfileById(id: string): Promise<CommunityProfileRow | null> {
    const result = await this.pool().query<ProfileDbRow>(
      "SELECT * FROM community_profiles WHERE id = $1 LIMIT 1",
      [id],
    );
    return result.rows[0] ? toProfile(result.rows[0]) : null;
  }

  async createSession(input: {
    tokenHash: string;
    profileId: string;
    expiresAt: Date;
    userAgent: string | null;
    ipHash: string | null;
  }): Promise<void> {
    await this.pool().query(
      `INSERT INTO community_sessions (token_hash, profile_id, expires_at, user_agent, ip_hash)
       VALUES ($1, $2, $3, $4, $5)`,
      [input.tokenHash, input.profileId, input.expiresAt, input.userAgent, input.ipHash],
    );
  }

  async findSessionProfile(tokenHash: string): Promise<CommunityProfileRow | null> {
    const result = await this.pool().query<ProfileDbRow>(
      `SELECT p.* FROM community_sessions s
       JOIN community_profiles p ON p.id = s.profile_id
       WHERE s.token_hash = $1 AND s.expires_at > now() AND p.deleted_at IS NULL LIMIT 1`,
      [tokenHash],
    );
    return result.rows[0] ? toProfile(result.rows[0]) : null;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.pool().query("DELETE FROM community_sessions WHERE token_hash = $1", [
      tokenHash,
    ]);
  }

  async deleteExpiredSessions(): Promise<void> {
    await this.pool().query("DELETE FROM community_sessions WHERE expires_at <= now()");
  }

  async insertBuild(
    id: string,
    authorId: string,
    input: CommunityBuildInput,
  ): Promise<CommunityBuildRow> {
    const result = await this.pool().query<BuildDbRow>(
      `WITH inserted AS (
         INSERT INTO community_builds
           (id, author_id, title, description, mode, playstyle, slots, share_code)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)
         RETURNING *
       )
       SELECT i.*, p.handle, p.display_name,
              0 AS rating_count, 0 AS rating_avg, 0 AS favorite_count, 0 AS comment_count
       FROM inserted i JOIN community_profiles p ON p.id = i.author_id`,
      [
        id,
        authorId,
        input.title,
        input.description,
        input.mode,
        input.playstyle,
        JSON.stringify(input.slots),
        input.shareCode,
      ],
    );
    return toBuild(result.rows[0]);
  }

  async listBuilds(filter: BuildListFilter): Promise<CommunityBuildRow[]> {
    const values: unknown[] = [];
    const where: string[] = ["b.moderation_status = 'VISIBLE'"];
    if (filter.query) {
      values.push(`%${filter.query}%`);
      where.push(`(b.title ILIKE $${values.length} OR b.description ILIKE $${values.length})`);
    }
    if (filter.mode) {
      values.push(filter.mode);
      where.push(`b.mode = $${values.length}`);
    }
    if (filter.playstyle) {
      values.push(filter.playstyle);
      where.push(`b.playstyle = $${values.length}`);
    }
    const order =
      filter.sort === "popular"
        ? "favorite_count DESC, rating_count DESC, b.created_at DESC"
        : filter.sort === "rating"
          ? "rating_avg DESC NULLS LAST, rating_count DESC, b.created_at DESC"
          : "b.created_at DESC";
    values.push(filter.limit, filter.offset);
    const result = await this.pool().query<BuildDbRow>(
      `${BUILD_SELECT} WHERE ${where.join(" AND ")}
       ORDER BY ${order} LIMIT $${values.length - 1} OFFSET $${values.length}`,
      values,
    );
    return result.rows.map(toBuild);
  }

  async findBuild(id: string): Promise<CommunityBuildRow | null> {
    const result = await this.pool().query<BuildDbRow>(
      `${BUILD_SELECT} WHERE b.id = $1 LIMIT 1`,
      [id],
    );
    return result.rows[0] ? toBuild(result.rows[0]) : null;
  }

  async updateBuild(
    id: string,
    authorId: string,
    input: CommunityBuildInput,
  ): Promise<CommunityBuildRow | null> {
    const updated = await this.pool().query(
      `UPDATE community_builds
       SET title = $3, description = $4, mode = $5, playstyle = $6,
           slots = $7::jsonb, share_code = $8, updated_at = now()
       WHERE id = $1 AND author_id = $2 AND moderation_status <> 'REMOVED'`,
      [
        id,
        authorId,
        input.title,
        input.description,
        input.mode,
        input.playstyle,
        JSON.stringify(input.slots),
        input.shareCode,
      ],
    );
    if ((updated.rowCount ?? 0) === 0) return null;
    return this.findBuild(id);
  }

  async deleteBuild(id: string, authorId: string): Promise<boolean> {
    const result = await this.pool().query(
      "DELETE FROM community_builds WHERE id = $1 AND author_id = $2",
      [id, authorId],
    );
    return (result.rowCount ?? 0) > 0;
  }

  async upsertRating(buildId: string, profileId: string, stars: number): Promise<void> {
    await this.pool().query(
      `INSERT INTO community_ratings (build_id, profile_id, stars)
       VALUES ($1, $2, $3)
       ON CONFLICT (build_id, profile_id)
       DO UPDATE SET stars = EXCLUDED.stars, updated_at = now()`,
      [buildId, profileId, stars],
    );
  }

  async toggleFavorite(buildId: string, profileId: string): Promise<boolean> {
    const removed = await this.pool().query(
      "DELETE FROM community_favorites WHERE build_id = $1 AND profile_id = $2",
      [buildId, profileId],
    );
    if ((removed.rowCount ?? 0) > 0) return false;
    await this.pool().query(
      `INSERT INTO community_favorites (build_id, profile_id) VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [buildId, profileId],
    );
    return true;
  }

  async addComment(
    id: string,
    buildId: string,
    authorId: string,
    body: string,
  ): Promise<void> {
    await this.pool().query(
      `INSERT INTO community_comments (id, build_id, author_id, body)
       VALUES ($1, $2, $3, $4)`,
      [id, buildId, authorId, body],
    );
  }

  async listComments(buildId: string): Promise<CommunityCommentRow[]> {
    const result = await this.pool().query<CommentDbRow>(
      `SELECT c.id, c.body, p.handle, p.display_name, c.created_at
       FROM community_comments c JOIN community_profiles p ON p.id = c.author_id
       WHERE c.build_id = $1 AND c.moderation_status = 'VISIBLE'
       ORDER BY c.created_at ASC LIMIT 100`,
      [buildId],
    );
    return result.rows.map((row) => ({
      id: row.id,
      body: row.body,
      authorHandle: row.handle,
      authorDisplayName: row.display_name,
      createdAt: iso(row.created_at),
    }));
  }

  async addReport(input: {
    id: string;
    buildId: string | null;
    commentId: string | null;
    reporterId: string;
    reason: string;
    details: string;
  }): Promise<void> {
    await this.pool().query(
      `INSERT INTO community_reports (id, build_id, comment_id, reporter_id, reason, details)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [input.id, input.buildId, input.commentId, input.reporterId, input.reason, input.details],
    );
  }

  async countRecentReports(reporterId: string, windowHours: number): Promise<number> {
    const result = await this.pool().query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM community_reports
       WHERE reporter_id = $1 AND created_at > now() - ($2 || ' hours')::interval`,
      [reporterId, String(windowHours)],
    );
    return Number(result.rows[0]?.count ?? 0);
  }

  async setModeration(
    buildId: string,
    status: ModerationStatus,
    note: string | null,
  ): Promise<boolean> {
    const result = await this.pool().query(
      `UPDATE community_builds SET moderation_status = $2, moderation_note = $3,
              updated_at = now() WHERE id = $1`,
      [buildId, status, note],
    );
    return (result.rowCount ?? 0) > 0;
  }

  async createPasswordReset(
    tokenHash: string,
    profileId: string,
    expiresAt: Date,
  ): Promise<void> {
    await this.pool().query(
      `INSERT INTO community_password_resets (token_hash, profile_id, expires_at)
       VALUES ($1, $2, $3)`,
      [tokenHash, profileId, expiresAt],
    );
  }

  /** Atomic single-use consumption; returns the profile id or null. */
  async consumePasswordReset(tokenHash: string): Promise<string | null> {
    const result = await this.pool().query<{ profile_id: string }>(
      `UPDATE community_password_resets SET used_at = now()
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()
       RETURNING profile_id`,
      [tokenHash],
    );
    return result.rows[0]?.profile_id ?? null;
  }

  async createEmailVerification(
    tokenHash: string,
    profileId: string,
    expiresAt: Date,
  ): Promise<void> {
    await this.pool().query(
      `INSERT INTO community_email_verifications (token_hash, profile_id, expires_at)
       VALUES ($1, $2, $3)`,
      [tokenHash, profileId, expiresAt],
    );
  }

  async consumeEmailVerification(tokenHash: string): Promise<string | null> {
    const result = await this.pool().query<{ profile_id: string }>(
      `UPDATE community_email_verifications SET used_at = now()
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()
       RETURNING profile_id`,
      [tokenHash],
    );
    return result.rows[0]?.profile_id ?? null;
  }

  async updatePasswordHash(profileId: string, passwordHash: string): Promise<void> {
    await this.pool().query(
      `UPDATE community_profiles SET password_hash = $2, updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL`,
      [profileId, passwordHash],
    );
  }

  async markEmailVerified(profileId: string): Promise<void> {
    await this.pool().query(
      `UPDATE community_profiles SET email_verified_at = now(), updated_at = now()
       WHERE id = $1 AND email_verified_at IS NULL`,
      [profileId],
    );
  }

  async revokeSessions(profileId: string): Promise<void> {
    await this.pool().query("DELETE FROM community_sessions WHERE profile_id = $1", [
      profileId,
    ]);
  }

  /**
   * Soft-deletes an account: revokes sessions, anonymizes the profile, hides
   * builds and comments. No hard delete, so moderation/audit data survives.
   */
  async softDeleteProfile(
    profileId: string,
    anonymized: { handle: string; email: string },
  ): Promise<boolean> {
    const result = await this.pool().query(
      `UPDATE community_profiles
       SET handle = $2, email = $3, password_hash = '!',
           display_name = 'Gelöschtes Konto', bio = '',
           role = 'user', deleted_at = now(), updated_at = now()
       WHERE id = $1 AND deleted_at IS NULL
       RETURNING id`,
      [profileId, anonymized.handle, anonymized.email],
    );
    if ((result.rowCount ?? 0) === 0) return false;

    await this.pool().query("DELETE FROM community_sessions WHERE profile_id = $1", [
      profileId,
    ]);
    await this.pool().query(
      `UPDATE community_builds SET moderation_status = 'REMOVED', updated_at = now()
       WHERE author_id = $1`,
      [profileId],
    );
    await this.pool().query(
      `UPDATE community_comments SET moderation_status = 'REMOVED'
       WHERE author_id = $1`,
      [profileId],
    );
    return true;
  }
}


export interface CommunityCommentRow {
  id: string;
  body: string;
  authorHandle: string;
  authorDisplayName: string;
  createdAt: string;
}

interface CommentDbRow extends QueryResultRow {
  id: string;
  body: string;
  handle: string;
  display_name: string;
  created_at: Date;
}
