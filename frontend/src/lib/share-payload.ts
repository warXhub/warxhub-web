import type { ShareBuildPayload } from "@/lib/api";

export function encodeSharePayload(payload: ShareBuildPayload): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}
