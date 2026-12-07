import { useEffect, useState } from "react";
import {
  getPendingSyncOperations,
  subscribeToPendingSyncOperations
} from "../services/syncStatus.js";

export type SyncStatus = "offline" | "syncing" | "synced";

export function useSyncStatus(): SyncStatus {
  const [online, setOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine);
  const [pendingOperations, setPendingOperations] = useState(getPendingSyncOperations);

  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    const unsubscribe = subscribeToPendingSyncOperations(setPendingOperations);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      unsubscribe();
    };
  }, []);

  if (!online) return "offline";
  return pendingOperations > 0 ? "syncing" : "synced";
}
