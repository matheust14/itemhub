type SyncListener = (pendingOperations: number) => void;

let pendingOperations = 0;
const listeners = new Set<SyncListener>();

function notifyListeners() {
  listeners.forEach((listener) => listener(pendingOperations));
}

export function getPendingSyncOperations(): number {
  return pendingOperations;
}

export function subscribeToPendingSyncOperations(listener: SyncListener): () => void {
  listeners.add(listener);
  listener(pendingOperations);
  return () => listeners.delete(listener);
}

export async function trackSyncOperation<T>(operation: () => Promise<T>): Promise<T> {
  pendingOperations += 1;
  notifyListeners();
  try {
    return await operation();
  } finally {
    pendingOperations = Math.max(0, pendingOperations - 1);
    notifyListeners();
  }
}
