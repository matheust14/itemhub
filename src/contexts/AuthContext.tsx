import { getRedirectResult, onAuthStateChanged, signOut, type User } from "firebase/auth";
import { doc, getDoc, onSnapshot, type Unsubscribe } from "firebase/firestore";
import React, { createContext, useCallback, useEffect, useMemo, useState } from "react";

import { auth, db } from "@/core/firebase";
import { isAppRole, normalizeRole } from "@/core/security";

import { useToast } from "../components/UI.js";
import { requestAccess } from "../services/access.js";
import { backendRequest } from "../services/backend.js";
import { getUserClaims } from "../services/claims.js";
import { adminMfaAccessStatus } from "../services/mfa.js";

export type AccessStatus =
  | "CHECKING"
  | "ERROR"
  | "UNVERIFIED"
  | "PENDING"
  | "APPROVED"
  | "MFA_SETUP_REQUIRED"
  | "MFA_SIGN_IN_REQUIRED"
  | "REJECTED"
  | "BLOCKED"
  | "REMOVED";

interface AuthContextValue {
  user: User | null;
  role: string;
  status: AccessStatus;
  approved: boolean;
  loading: boolean;
  requestedAt: string;
  rejectionReason: string;
  refreshAccess: (requestIfPending?: boolean) => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function dateValue(value: unknown): string {
  if (value && typeof value === "object" && "toDate" in value) {
    const date = (value as { toDate: () => Date }).toDate();
    return Number.isNaN(date.getTime()) ? "" : date.toISOString();
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString();
  return "";
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState("USER");
  const [status, setStatus] = useState<AccessStatus>("CHECKING");
  const [loading, setLoading] = useState(true);
  const [requestedAt, setRequestedAt] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [sessionVersion, setSessionVersion] = useState(0);
  const { showToast } = useToast();

  const refreshAccess = useCallback(
    async (requestIfPending = true) => {
      const currentUser = auth.currentUser;
      if (!currentUser) return;
      if (!currentUser.emailVerified) {
        setStatus("UNVERIFIED");
        return;
      }
      if (status === "UNVERIFIED") {
        setStatus("CHECKING");
        setSessionVersion((current) => current + 1);
        return;
      }

      const claims = await getUserClaims(currentUser, true);
      if (claims.blocked) {
        setRole("VIEWER");
        setStatus("BLOCKED");
        return;
      }
      const profileSnapshot = await getDoc(doc(db, "users", currentUser.uid));
      if (profileSnapshot.data()?.removido === true || profileSnapshot.data()?.status === "REMOVED") {
        setRole("VIEWER");
        setStatus("REMOVED");
        return;
      }
      if (!profileSnapshot.exists() && claims.approved) {
        setRole("VIEWER");
        setStatus("REMOVED");
        return;
      }
      const profile = profileSnapshot.data();
      setRole(normalizeRole(profile?.role || claims.role));
      const profileStatus = String(profile?.status || "");
      setRequestedAt(dateValue(profile?.requestedAt));
      setRejectionReason(String(profile?.rejectionReason || ""));
      if (claims.blocked || profileStatus === "BLOCKED" || profile?.active === false) {
        setStatus("BLOCKED");
        return;
      }
      if (profileStatus === "REJECTED") {
        setStatus("REJECTED");
        return;
      }
      if (profileStatus === "PENDING") {
        setStatus("PENDING");
        return;
      }
      if (claims.approved) {
        setStatus(await adminMfaAccessStatus(currentUser, normalizeRole(profile?.role || claims.role)));
        return;
      }
      setStatus("PENDING");
      if (requestIfPending && (!profileSnapshot.exists() || profileStatus === "PENDING")) {
        const requestResult = await requestAccess(currentUser);
        if (requestResult.notificationWarning) {
          showToast(requestResult.notificationWarning, "warning");
        }
      }
    },
    [showToast, status]
  );

  useEffect(() => {
    let active = true;
    let claimsRequest = 0;
    let unsubscribeProfile: Unsubscribe | undefined;
    let approvalRefreshInFlight = false;

    getRedirectResult(auth).catch((error) => {
      console.warn("Falha ao concluir o login por redirecionamento:", error);
    });

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      const requestId = ++claimsRequest;
      unsubscribeProfile?.();
      unsubscribeProfile = undefined;
      setUser(currentUser);
      setRole("USER");
      setStatus(currentUser ? "CHECKING" : "CHECKING");
      setRequestedAt("");
      setRejectionReason("");

      if (!currentUser) {
        setLoading(false);
        return;
      }

      setLoading(true);
      void (async () => {
        try {
          if (!currentUser.emailVerified) {
            if (active && requestId === claimsRequest) setStatus("UNVERIFIED");
            return;
          }

          let claims = await getUserClaims(currentUser);
          if (!active || requestId !== claimsRequest) return;
          if (claims.blocked) {
            setRole("VIEWER");
            setStatus("BLOCKED");
            return;
          }
          const profileRef = doc(db, "users", currentUser.uid);
          let profileSnapshot = await getDoc(profileRef);
          if (!active || requestId !== claimsRequest) return;
          let profile = profileSnapshot.data();
          let profileStatus = String(profile?.status || "");
          setRole(normalizeRole(profile?.role || claims.role));
          setRequestedAt(dateValue(profile?.requestedAt));
          setRejectionReason(String(profile?.rejectionReason || ""));

          if (profile?.removido === true || profileStatus === "REMOVED") {
            setRole("VIEWER");
            setStatus("REMOVED");
          } else if (!profileSnapshot.exists() && claims.approved) {
            setRole("VIEWER");
            setStatus("REMOVED");
          } else if (claims.blocked || profileStatus === "BLOCKED" || profile?.active === false) {
            setStatus("BLOCKED");
          } else if (profileStatus === "REJECTED") {
            setStatus("REJECTED");
          } else if (profileStatus === "APPROVED" && !claims.approved) {
            setStatus("CHECKING");
          } else if (!claims.approved) {
            setStatus("PENDING");
            try {
              const requestResult = await requestAccess(currentUser);
              if (requestResult.notificationWarning) {
                showToast(requestResult.notificationWarning, "warning");
              }
              profileSnapshot = await getDoc(profileRef);
              profile = profileSnapshot.data();
              profileStatus = String(profile?.status || "PENDING");
              if (!active || requestId !== claimsRequest) return;
              setRequestedAt(dateValue(profile?.requestedAt));
              setRejectionReason(String(profile?.rejectionReason || ""));
              if (profileStatus === "REJECTED") setStatus("REJECTED");
              else if (profileStatus === "BLOCKED") setStatus("BLOCKED");
            } catch (error) {
              console.error("Não foi possível enviar a solicitação de acesso:", error);
              showToast(
                error instanceof Error ? error.message : "Não foi possível registrar sua solicitação.",
                "error"
              );
            }
          } else {
            const accessStatus = await adminMfaAccessStatus(
              currentUser,
              normalizeRole(profile?.role || claims.role)
            );
            setStatus(accessStatus);
            if (accessStatus === "APPROVED") {
              void backendRequest("/api/login-event", { method: "POST" }).catch((error) => {
                console.error("Não foi possível registrar o login na auditoria:", error);
              });
            }
          }

          if (
            profileStatus !== "PENDING" &&
            profileStatus !== "REJECTED" &&
            profileStatus !== "BLOCKED" &&
            profileStatus !== "APPROVED" &&
            !claims.approved &&
            !claims.blocked
          ) {
            setStatus("PENDING");
          }

          let observedRole = claims.role;
          let observedApproved = claims.approved;
          let observedStatus = profileStatus;
          unsubscribeProfile = onSnapshot(
            profileRef,
            (snapshot) => {
              if (!active || requestId !== claimsRequest) return;
              if (!snapshot.exists()) {
                setRole("VIEWER");
                setStatus("REMOVED");
                return;
              }
              const profileData = snapshot.data();
              const previousStatus = observedStatus;
              observedStatus = String(profileData.status || "");
              if (profileData.removido === true || profileData.status === "REMOVED") {
                setRole("VIEWER");
                setStatus("REMOVED");
                return;
              }
              if (isAppRole(profileData.role)) {
                setRole(normalizeRole(profileData.role));
              }
              setRequestedAt(dateValue(profileData.requestedAt));
              setRejectionReason(String(profileData.rejectionReason || ""));
              if (profileData.status === "REJECTED") {
                setStatus("REJECTED");
                return;
              }
              if (profileData.status === "BLOCKED" || profileData.active === false) {
                setStatus("BLOCKED");
                void currentUser.getIdToken(true).catch((error) => {
                  console.info("Token atualizado após bloqueio:", error);
                });
                return;
              }
              if (profileData.status === "PENDING") {
                setStatus("PENDING");
                return;
              }
              if (
                profileData.status === "APPROVED" &&
                (!observedApproved || previousStatus === "BLOCKED" || previousStatus === "REJECTED") &&
                !approvalRefreshInFlight
              ) {
                approvalRefreshInFlight = true;
                void (async () => {
                  for (let attempt = 0; attempt < 4; attempt++) {
                    if (attempt > 0) await new Promise((resolve) => window.setTimeout(resolve, 900));
                    const freshClaims = await getUserClaims(currentUser, true);
                    if (!active || requestId !== claimsRequest) return;
                    if (
                      freshClaims.approved &&
                      !freshClaims.blocked &&
                      freshClaims.role === normalizeRole(profileData.role)
                    ) {
                      observedApproved = true;
                      observedRole = freshClaims.role;
                      setRole(freshClaims.role);
                      setStatus(await adminMfaAccessStatus(currentUser, freshClaims.role));
                      showToast(
                        previousStatus === "BLOCKED"
                          ? "Acesso liberado."
                          : "Acesso aprovado. Boas-vindas ao ItemHub!",
                        "success"
                      );
                      return;
                    }
                  }
                  console.warn("O perfil foi aprovado, mas o token ainda não contém o claim approved.");
                })()
                  .catch(async (error) => {
                    console.error("Não foi possível atualizar o token após aprovação:", error);
                  })
                  .finally(() => {
                    approvalRefreshInFlight = false;
                  });
              }
              if (
                typeof profileData.role === "string" &&
                profileData.role !== observedRole &&
                !approvalRefreshInFlight
              ) {
                approvalRefreshInFlight = true;
                showToast("Seu papel foi alterado. Atualizando suas permissões...", "info");
                void (async () => {
                  for (let attempt = 0; attempt < 4; attempt++) {
                    if (attempt > 0) await new Promise((resolve) => window.setTimeout(resolve, 900));
                    const freshClaims = await getUserClaims(currentUser, true);
                    if (!active || requestId !== claimsRequest) return;
                    if (!freshClaims.blocked && freshClaims.role === profileData.role) {
                      observedRole = freshClaims.role;
                      observedApproved = freshClaims.approved;
                      setRole(freshClaims.role);
                      if (freshClaims.approved && profileData.status === "APPROVED") {
                        setStatus(await adminMfaAccessStatus(currentUser, freshClaims.role));
                      }
                      showToast(`Permissões atualizadas para ${freshClaims.role}.`, "success");
                      return;
                    }
                  }
                  throw new Error("O token atualizado ainda não corresponde às permissões do perfil.");
                })()
                  .catch(async (error) => {
                    if (!active || requestId !== claimsRequest) return;
                    console.warn("Não foi possível renovar o papel da sessão:", error);
                    setRole(normalizeRole(profileData.role));
                    if (profileData.status === "APPROVED") {
                      setStatus(await adminMfaAccessStatus(currentUser, normalizeRole(profileData.role)));
                    }
                    showToast(
                      "O papel foi atualizado; algumas ações podem levar alguns instantes para sincronizar.",
                      "warning"
                    );
                  })
                  .finally(() => {
                    approvalRefreshInFlight = false;
                  });
              }
            },
            (error) => {
              console.error("Não foi possível acompanhar o estado de acesso:", error);
              if ((error as { code?: string }).code === "permission-denied") {
                setStatus((current) =>
                  current === "BLOCKED" || current === "REMOVED" || current === "REJECTED" ? current : "ERROR"
                );
                showToast("Não foi possível confirmar seu acesso. Tente verificar novamente.", "error");
              }
            }
          );
        } catch (error) {
          console.error("Não foi possível sincronizar o acesso do usuário:", error);
          if (active && requestId === claimsRequest) {
            setStatus("ERROR");
            showToast("Não foi possível verificar seu acesso. Tente novamente.", "error");
          }
        } finally {
          if (active && requestId === claimsRequest) setLoading(false);
        }
      })();
    });

    return () => {
      active = false;
      unsubscribeProfile?.();
      unsubscribe();
    };
  }, [sessionVersion, showToast]);

  useEffect(() => {
    if (!user || status !== "APPROVED") return;
    let timer: number;
    const expireSession = () => {
      void signOut(auth)
        .then(() => {
          showToast("Sua sessão foi encerrada após um período de inatividade.", "info");
        })
        .catch((error) => {
          console.error("Não foi possível encerrar a sessão inativa:", error);
        });
    };
    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(expireSession, 30 * 60 * 1000);
    };
    const activityEvents: Array<keyof WindowEventMap> = ["pointerdown", "keydown", "touchstart"];
    activityEvents.forEach((event) => window.addEventListener(event, resetTimer, { passive: true }));
    resetTimer();
    return () => {
      window.clearTimeout(timer);
      activityEvents.forEach((event) => window.removeEventListener(event, resetTimer));
    };
  }, [user, status, showToast]);

  const approved = status === "APPROVED";
  const value = useMemo(
    () => ({
      user,
      role,
      status,
      approved,
      loading,
      requestedAt,
      rejectionReason,
      refreshAccess,
    }),
    [user, role, status, approved, loading, requestedAt, rejectionReason, refreshAccess]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
