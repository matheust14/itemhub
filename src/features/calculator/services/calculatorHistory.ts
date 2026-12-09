import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  type Unsubscribe,
  writeBatch,
} from "firebase/firestore";

import { auth, db } from "@/core/firebase";
import { trackSyncOperation } from "@/services/syncStatus.js";

export interface CalcHistory {
  id: string;
  operation: string;
  inputs: string;
  result: string;
  createdAt: string;
}

const BATCH_LIMIT = 400;

function requireUser() {
  const user = auth.currentUser;
  if (!user) throw new Error("Sua sessão expirou. Entre novamente para continuar.");
  return user;
}

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string" || typeof value === "number") return new Date(value).toISOString();
  return new Date().toISOString();
}

export function subscribeCalcHistory(
  onChange: (rows: CalcHistory[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const user = auth.currentUser;
  if (!user) {
    onChange([]);
    return () => {};
  }
  return onSnapshot(
    query(collection(db, "users", user.uid, "calculatorHistory"), orderBy("criadoEm", "desc"), limit(50)),
    (snapshot) => {
      const history = snapshot.docs.map((entry) => {
        const data = entry.data();
        return {
          id: entry.id,
          operation: String(data.operation ?? ""),
          inputs: String(data.inputs ?? ""),
          result: String(data.result ?? ""),
          createdAt: toIso(data.criadoEm),
        };
      });
      onChange(history);
    },
    onError
  );
}

export async function addCalcRow(operation: string, inputs: string, result: string): Promise<CalcHistory> {
  const user = requireUser();
  const row = {
    operation: operation.slice(0, 80),
    inputs: inputs.slice(0, 300),
    result: result.slice(0, 120),
  };
  const ref = await trackSyncOperation(() =>
    addDoc(collection(db, "users", user.uid, "calculatorHistory"), {
      ...row,
      criadoEm: serverTimestamp(),
    })
  );
  return { id: ref.id, ...row, createdAt: new Date().toISOString() };
}

export async function clearCalcHistory(): Promise<void> {
  const user = requireUser();
  const history = collection(db, "users", user.uid, "calculatorHistory");
  for (;;) {
    const snapshot = await getDocs(query(history, limit(BATCH_LIMIT)));
    if (snapshot.empty) break;
    const batch = writeBatch(db);
    snapshot.docs.forEach((entry) => batch.delete(entry.ref));
    await trackSyncOperation(() => batch.commit());
  }
}

export async function deleteCalcRow(id: string): Promise<void> {
  const user = requireUser();
  await trackSyncOperation(() => deleteDoc(doc(db, "users", user.uid, "calculatorHistory", id)));
}
