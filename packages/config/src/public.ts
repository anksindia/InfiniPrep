/**
 * Browser-safe configuration. Only NEXT_PUBLIC_* values may be read here,
 * because Next.js inlines them into client bundles.
 */
export interface PublicConfig {
  apiBaseUrl: string;
}

// Safe local fallback only; Task 017 validates deployment values.
const DEFAULT_API_BASE_URL = "http://localhost:3001";

export function readPublicConfig(): PublicConfig {
  return {
    apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? DEFAULT_API_BASE_URL,
  };
}
