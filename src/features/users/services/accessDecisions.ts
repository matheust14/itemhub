import { backendRequest, jsonBody } from "@/services/backend.js";

export async function callAccessDecision(
  path: string,
  body: Record<string, unknown>
): Promise<{ alreadyDecided?: boolean; decidedByName?: string }> {
  return backendRequest<{ alreadyDecided?: boolean; decidedByName?: string }>(path, {
    method: "POST",
    body: jsonBody(body),
  });
}
