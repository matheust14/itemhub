import type { User } from "firebase/auth";

import { backendRequest } from "./backend.js";
import { trackSyncOperation } from "./syncStatus.js";

export interface AccessRequestResult {
  status?: "PENDING" | "APPROVED" | "BLOCKED";
  notificationWarning?: string;
}

export async function requestAccess(user: User): Promise<AccessRequestResult> {
  void user;
  return trackSyncOperation(() =>
    backendRequest<AccessRequestResult>("/api/request-access", {
      method: "POST",
    })
  );
}
