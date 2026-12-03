/**
 * Browser-safe configuration. Only NEXT_PUBLIC_* values may be read here,
 * because Next.js inlines them into client bundles.
 */
export interface PublicConfig {
  apiBaseUrl: string;
}

// Local fallback; deployments set NEXT_PUBLIC_API_BASE_URL explicitly.
const DEFAULT_API_BASE_URL = "http://localhost:3001";

export function readPublicConfig(): PublicConfig {
  // Next.js only inlines NEXT_PUBLIC_* values written as literal property reads.
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.trim() || DEFAULT_API_BASE_URL;
  let protocol: string | undefined;
  try {
    protocol = new URL(apiBaseUrl).protocol;
  } catch {
    // Reported below.
  }
  if (protocol !== "http:" && protocol !== "https:") {
    throw new Error("NEXT_PUBLIC_API_BASE_URL must be an http:// or https:// URL");
  }
  return { apiBaseUrl };
}
