import React, { createContext, useEffect, useMemo, useState } from "react";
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
import { useToast } from "../components/UI.js";

interface AuthContextValue {
  user: User | null;
  role: string;
  loading: boolean;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState("USER");
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();

  useEffect(() => {
    let active = true;
    let claimsRequest = 0;
    let unsubscribeProfile: Unsubscribe | undefined;

    // Conclui o login do Google feito por redirecionamento (celular/tablet).
    getRedirectResult(auth).catch((error) => {
      console.warn("Falha ao concluir o login por redirecionamento:", error);
    });

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      const requestId = ++claimsRequest;
      if (!active) return;
      unsubscribeProfile?.();
      unsubscribeProfile = undefined;
      setUser(currentUser);
      setRole("USER");

      if (!currentUser) {
        setLoading(false);
        return;
      }

      setLoading(true);
      void (async () => {
        try {
          const claims = await getUserClaims(currentUser);
          if (!active || requestId !== claimsRequest) return;
          if (claims.blocked) {
            showToast("Esta conta está bloqueada. Entre em contato com um administrador.", "error");
            await signOut(auth);
            setUser(null);
            return;
          }
          setRole(claims.role);
          if (currentUser.emailVerified) {
            const profileRef = doc(db, "users", currentUser.uid);
            const profile = await getDoc(profileRef);
            await setDoc(profileRef, {
              displayName: currentUser.displayName || currentUser.email || "Usuário",
              email: currentUser.email || "",
              photoURL: currentUser.photoURL || "",
              role: claims.role,
              active: true,
              ...(profile.exists() ? {} : { criadoEm: serverTimestamp() }),
              ultimoAcessoEm: serverTimestamp()
            }, { merge: true });
            void addDoc(collection(db, "auditLogs"), {
              userId: currentUser.uid,
              userName: (currentUser.displayName || currentUser.email || "Usuário").slice(0, 160),
              userRole: claims.role,
              action: "LOGIN",
              entity: "User",
              entityId: currentUser.uid,
              details: "Entrou no ItemHub.",
              criadoEm: serverTimestamp()
            }).catch((error) => console.error("Não foi possível registrar o login na auditoria:", error));
            unsubscribeProfile = onSnapshot(profileRef, (snapshot) => {
              if (!snapshot.exists()) return;
              const profileData = snapshot.data();
              if (profileData.active === false) {
                showToast("Seu acesso foi bloqueado por um administrador.", "error");
                void signOut(auth);
              } else if (typeof profileData.role === "string" && profileData.role !== claims.role) {
                showToast("Seu papel foi alterado. Entre novamente para aplicar as novas permissões.", "warning");
                void signOut(auth);
              }
            }, (error) => {
              console.error("Não foi possível acompanhar as permissões do usuário:", error);
            });
          }
        } catch (error) {
          console.error("Não foi possível sincronizar o perfil e o papel do usuário:", error);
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
  }, [showToast]);

  const value = useMemo(() => ({ user, role, loading }), [user, role, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
