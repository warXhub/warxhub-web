const COMMUNITY_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
  "http://localhost:4000/api/v1";

export interface CommunityUser {
  id: string;
  handle: string;
  displayName: string;
  role: "user" | "admin";
}

export interface CommunityBuild {
  id: string;
  authorId: string;
  authorHandle: string;
  authorDisplayName: string;
  title: string;
  description: string;
  mode: string;
  playstyle: string;
  slots: Array<{ slot: number; weaponId: string | null; label: string }>;
  shareCode: string;
  moderationStatus: "VISIBLE" | "HIDDEN" | "REMOVED";
  createdAt: string;
  updatedAt: string;
  ratingCount: number;
  ratingAverage: number;
  favoriteCount: number;
  commentCount: number;
}

export interface CommunityComment {
  id: string;
  body: string;
  authorHandle: string;
  authorDisplayName: string;
  createdAt: string;
}

export class CommunityApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(code);
    this.name = "CommunityApiError";
  }
}

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = { accept: "application/json" };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (method !== "GET") headers["x-warxhub-csrf"] = "1";

  const response = await fetch(`${COMMUNITY_BASE}${path}`, {
    method,
    credentials: "include",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  const text = await response.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const message =
      typeof parsed === "object" && parsed !== null
        ? ((parsed as { message?: unknown; code?: unknown }).message ??
          (parsed as { code?: unknown }).code)
        : null;
    throw new CommunityApiError(
      typeof message === "string" ? message : `HTTP_${response.status}`,
      response.status,
    );
  }

  if (typeof parsed === "object" && parsed !== null && "data" in parsed) {
    return (parsed as { data: T }).data;
  }
  return parsed as T;
}

export const communityApi = {
  register: (input: {
    email: string;
    password: string;
    handle: string;
    displayName: string;
  }) => request<{ profile: CommunityUser }>("/community/auth/register", { method: "POST", body: input }),

  login: (input: { email: string; password: string }) =>
    request<{ profile: CommunityUser }>("/community/auth/login", { method: "POST", body: input }),

  logout: () => request<{ loggedOut: true }>("/community/auth/logout", { method: "POST" }),

  me: () => request<{ user: CommunityUser }>("/community/auth/me"),

  listBuilds: (filter: { q?: string; mode?: string; playstyle?: string; sort?: string } = {}) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(filter)) {
      if (typeof value === "string" && value.trim()) query.set(key, value.trim());
    }
    const suffix = query.toString() ? `?${query.toString()}` : "";
    return request<CommunityBuild[]>(`/community/builds${suffix}`);
  },

  getBuild: (id: string) =>
    request<{ build: CommunityBuild; comments: CommunityComment[] }>(
      `/community/builds/${encodeURIComponent(id)}`,
    ),

  publish: (input: {
    title: string;
    description: string;
    mode: string;
    playstyle: string;
    slots: Array<{ slot: number; weaponId: string | null; label: string }>;
    shareCode: string;
  }) => request<CommunityBuild>("/community/builds", { method: "POST", body: input }),

  remove: (id: string) =>
    request<{ deleted: true }>(`/community/builds/${encodeURIComponent(id)}`, { method: "DELETE" }),

  rate: (id: string, stars: number) =>
    request<{ rated: true }>(`/community/builds/${encodeURIComponent(id)}/rating`, {
      method: "POST",
      body: { stars },
    }),

  favorite: (id: string) =>
    request<{ favorited: boolean }>(`/community/builds/${encodeURIComponent(id)}/favorite`, {
      method: "POST",
    }),

  comment: (id: string, body: string) =>
    request<{ comments: CommunityComment[] }>(
      `/community/builds/${encodeURIComponent(id)}/comments`,
      { method: "POST", body: { body } },
    ),

  report: (id: string, reason: string, details: string) =>
    request<{ reported: true }>(`/community/builds/${encodeURIComponent(id)}/reports`, {
      method: "POST",
      body: { reason, details },
    }),
};

export interface CommunityProfileResponse {
  profile: {
    id: string;
    handle: string;
    displayName: string;
    bio: string;
    createdAt: string;
  };
  builds: CommunityBuild[];
}

export const communityApiExtra = {
  profile: (handle: string) =>
    request<CommunityProfileResponse>(`/community/profiles/${encodeURIComponent(handle)}`),

  update: (
    id: string,
    input: {
      title: string;
      description: string;
      mode: string;
      playstyle: string;
      slots: Array<{ slot: number; weaponId: string | null; label: string }>;
      shareCode: string;
    },
  ) =>
    request<CommunityBuild>(`/community/builds/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: input,
    }),

  moderate: (id: string, status: string, note: string) =>
    request<{ moderated: boolean }>(`/community/builds/${encodeURIComponent(id)}/moderation`, {
      method: "POST",
      body: { status, note },
    }),
};

/** True when the backend/database is not usable (migration 008 missing etc.). */
export function isCommunityUnavailable(error: unknown): boolean {
  if (error instanceof CommunityApiError) {
    return error.status >= 500 || error.status === 0;
  }
  return error instanceof TypeError;
}

export function communityErrorCode(error: unknown): string {
  if (error instanceof CommunityApiError) {
    return error.code.split(":")[0] || `HTTP_${error.status}`;
  }
  if (error instanceof TypeError) return "NETWORK_ERROR";
  return "REQUEST_FAILED";
}

