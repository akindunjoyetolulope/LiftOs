import { ApiError } from "@/lib/api";

export function isPremiumRequiredError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.statusCode === 403 &&
    /premium entitlement required/i.test(error.message)
  );
}
