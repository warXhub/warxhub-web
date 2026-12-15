/**
 * Local development preview gate for the real Fortnite island map.
 *
 * The preview exists only to verify the integration on a developer machine.
 * It is NOT a licence clearance and MUST NOT be reachable from the public app:
 *  - requires NODE_ENV=development,
 *  - requires the explicit opt-in FORTNITE_MAP_LOCAL_PREVIEW=true,
 *  - requires a loopback request (127.0.0.1 / ::1 / localhost),
 *  - is never toggled by a client parameter.
 */
export interface LocalPreviewContext {
  nodeEnv: string | undefined;
  previewFlag: string | undefined;
  isLocalRequest: boolean;
}

export function canServeLocalPreview(context: LocalPreviewContext): boolean {
  return (
    context.nodeEnv === "development" &&
    (context.previewFlag ?? "").trim().toLowerCase() === "true" &&
    context.isLocalRequest
  );
}

/** Loopback check; also honours proxies that append the peer address last. */
export function isLocalAddress(remoteAddress: string | undefined): boolean {
  if (!remoteAddress) return false;
  const normalized = remoteAddress
    .replace(/^::ffff:/i, "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  return (
    normalized === "127.0.0.1" ||
    normalized === "::1" ||
    normalized === "localhost" ||
    normalized === "0:0:0:0:0:0:0:1"
  );
}

/** Only provider-hosted map images may be proxied (no arbitrary SSRF target). */
export function isAllowedMapImageUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    if (url.username.length > 0 || url.password.length > 0) return false;
    return (
      url.hostname === "fortnite-api.com" ||
      url.hostname.endsWith(".fortnite-api.com")
    );
  } catch {
    return false;
  }
}