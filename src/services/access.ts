import type { User } from "firebase/auth";
import { doc, getDoc, serverTimestamp, writeBatch } from "firebase/firestore";
import { db } from "../firebase/config.js";
import { trackSyncOperation } from "./syncStatus.js";

export interface AccessRequestResult {
  status?: "PENDING" | "APPROVED" | "BLOCKED";
  notificationWarning?: string;
}

export async function requestAccess(user: User): Promise<AccessRequestResult> {
  const token = await user.getIdToken();
  const response = await trackSyncOperation(() => fetch("/api/request-access", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` }
  }));
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const body = await response.json().catch(() => ({})) as {
      error?: string;
      notificationWarning?: string;
      status?: AccessRequestResult["status"];
    };
    if (!response.ok) throw new Error(body.error || "Não foi possível registrar sua solicitação de acesso.");
    return {
      status: body.status,
      notificationWarning: body.notificationWarning
    };
  }

  if (!import.meta.env.DEV) {
    throw new Error("O serviço de solicitação de acesso não respondeu corretamente.");
  }
  await createLocalRequest(user);
  return { status: "PENDING" };
}

async function createLocalRequest(user: User): Promise<void> {
  const profileRef = doc(db, "users", user.uid);
  const requestRef = doc(db, "accessRequests", user.uid);
  const existingRequest = await getDoc(requestRef);
  if (existingRequest.data()?.status === "PENDING") return;
  if (existingRequest.exists()) {
    throw new Error("A nova solicitação após rejeição deve ser enviada pela API da Vercel.");
  }

  const profileSnapshot = await getDoc(profileRef);
  const displayName = (user.displayName || user.email || "Usuário").slice(0, 160);
  const email = (user.email || "").slice(0, 320);
  const photoURL = (user.photoURL || "").slice(0, 2048);
  const provider = user.providerData.some((entry) => entry.providerId === "google.com") ? "google" : "password";
  const timestamp = serverTimestamp();
  const batch = writeBatch(db);
  batch.set(requestRef, {
    userId: user.uid,
    displayName,
    email,
    photoURL,
    provider,
    status: "PENDING",
    requestedAt: timestamp,
    requestCount: 1,
    lastRequestAt: timestamp
  });
  if (!profileSnapshot.exists()) {
    batch.set(profileRef, {
      displayName,
      email,
      photoURL,
      provider,
      status: "PENDING",
      role: "USER",
      active: true,
      requestedAt: timestamp,
      ultimoAcessoEm: timestamp,
      criadoEm: timestamp
    });
  }
  await trackSyncOperation(() => batch.commit());
}
