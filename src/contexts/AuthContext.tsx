import React, { createContext, useCallback, useEffect, useMemo, useState } from "react";
import { getRedirectResult, onAuthStateChanged, signOut, type User } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe
} from "firebase/firestore";
import { auth, db } from "../firebase/config.js";
import { getUserClaims } from "../services/claims.js";
import { requestAccess } from "../services/access.js";
import { useToast } from "../components/UI.js";
import { trackSyncOperation } from "../services/syncStatus.js";

export type AccessStatus = "CHECKING" | "UNVERIFIED" | "PENDING" | "APPROVED" | "REJECTED" | "BLOCKED";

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

  const refreshAccess = useCallback(async (requestIfPending = true) => {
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
    setRole(claims.role);
    if (claims.blocked) {
      setStatus("BLOCKED");
      return;
    }

    const profileSnapshot = await getDoc(doc(db, "users", currentUser.uid));
    const profile = profileSnapshot.data();
    const profileStatus = String(profile?.status || "");
    setRequestedAt(dateValue(profile?.requestedAt));
    setRejectionReason(String(profile?.rejectionReason || ""));
    if (profileStatus === "REJECTED") {
      setStatus("REJECTED");
      return;
    }
    if (claims.approved) {
      setStatus("APPROVED");
      return;
    }
    if (profileStatus === "BLOCKED" || profile?.active === false) {
      setStatus("BLOCKED");
      return;
    }
    setStatus("PENDING");
    if (requestIfPending && (!profileSnapshot.exists() || profileStatus === "PENDING")) {
      const requestResult = await requestAccess(currentUser);
      if (requestResult.notificationWarning) {
        showToast(requestResult.notificationWarning, "warning");
      }
    }
  }, [showToast, status]);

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
          setRole(claims.role);
          if (claims.blocked) {
            setStatus("BLOCKED");
            return;
          }

          const profileRef = doc(db, "users", currentUser.uid);
          let profileSnapshot = await getDoc(profileRef);
          if (!active || requestId !== claimsRequest) return;
          let profile = profileSnapshot.data();
          let profileStatus = String(profile?.status || "");
          setRequestedAt(dateValue(profile?.requestedAt));
          setRejectionReason(String(profile?.rejectionReason || ""));

          if (claims.blocked || profileStatus === "BLOCKED" || profile?.active === false) {
            setStatus("BLOCKED");
          } else if (profileStatus === "REJECTED") {
            setStatus("REJECTED");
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
            setStatus("APPROVED");
            const profileIdentity = {
              displayName: currentUser.displayName || currentUser.email || "Usuário",
              email: currentUser.email || "",
              photoURL: currentUser.photoURL || "",
              ultimoAcessoEm: serverTimestamp()
            };
            if (profileSnapshot.exists()) {
              await trackSyncOperation(() => setDoc(profileRef, profileIdentity, { merge: true }));
            } else {
              await trackSyncOperation(() => setDoc(profileRef, {
                ...profileIdentity,
                role: claims.role,
                active: true,
                status: "APPROVED",
                criadoEm: serverTimestamp()
              }));
            }
            void trackSyncOperation(() => addDoc(collection(db, "auditLogs"), {
              userId: currentUser.uid,
              userName: (currentUser.displayName || currentUser.email || "Usuário").slice(0, 160),
              userRole: claims.role,
              action: "LOGIN",
              entity: "User",
              entityId: currentUser.uid,
              details: "Entrou no ItemHub.",
              criadoEm: serverTimestamp()
            })).catch((error) => console.error("Não foi possível registrar o login na auditoria:", error));
          }

          if (profileStatus !== "PENDING" && profileStatus !== "REJECTED" && profileStatus !== "BLOCKED"
            && !claims.approved && !claims.blocked) {
            setStatus("PENDING");
          }

          let observedRole = claims.role;
          unsubscribeProfile = onSnapshot(profileRef, (snapshot) => {
            if (!active || requestId !== claimsRequest || !snapshot.exists()) return;
            const profileData = snapshot.data();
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
            if (profileData.status === "APPROVED" && !approvalRefreshInFlight) {
              approvalRefreshInFlight = true;
              void (async () => {
                for (let attempt = 0; attempt < 4; attempt++) {
                  if (attempt > 0) await new Promise((resolve) => window.setTimeout(resolve, 900));
                  const freshClaims = await getUserClaims(currentUser, true);
                  if (!active || requestId !== claimsRequest) return;
                  if (freshClaims.approved && !freshClaims.blocked) {
                    setRole(freshClaims.role);
                    setStatus("APPROVED");
                    showToast("Acesso aprovado. Boas-vindas ao ItemHub!", "success");
                    return;
                  }
                }
                console.warn("O perfil foi aprovado, mas o token ainda não contém o claim approved.");
              })().catch((error) => {
                console.error("Não foi possível atualizar o token após aprovação:", error);
              }).finally(() => {
                approvalRefreshInFlight = false;
              });
            }
            if (
              typeof profileData.role === "string"
              && profileData.role !== observedRole
              && !approvalRefreshInFlight
            ) {
              approvalRefreshInFlight = true;
              showToast("Seu papel foi alterado. Atualizando suas permissões...", "info");
              void currentUser.getIdToken(true)
                .then(() => getUserClaims(currentUser, true))
                .then((freshClaims) => {
                  if (!active || requestId !== claimsRequest) return;
                  if (freshClaims.blocked || freshClaims.role !== profileData.role) {
                    throw new Error("O token atualizado ainda não corresponde às permissões do perfil.");
                  }
                  observedRole = freshClaims.role;
                  setRole(freshClaims.role);
                  showToast(`Permissões atualizadas para ${freshClaims.role}.`, "success");
                })
                .catch((error) => {
                  if (!active || requestId !== claimsRequest) return;
                  console.warn("Não foi possível renovar o papel da sessão:", error);
                  showToast("Seu papel mudou. Entre novamente para aplicar as novas permissões.", "warning");
                  void signOut(auth).catch((signOutError) => {
                    console.error("Não foi possível encerrar a sessão após a alteração do papel:", signOutError);
                  });
                })
                .finally(() => {
                  approvalRefreshInFlight = false;
                });
            }
          }, (error) => {
            console.error("Não foi possível acompanhar o estado de acesso:", error);
          });
        } catch (error) {
          console.error("Não foi possível sincronizar o acesso do usuário:", error);
          if (active && requestId === claimsRequest) {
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

  const approved = status === "APPROVED";
  const value = useMemo(() => ({
    user,
    role,
    status,
    approved,
    loading,
    requestedAt,
    rejectionReason,
    refreshAccess
  }), [user, role, status, approved, loading, requestedAt, rejectionReason, refreshAccess]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
