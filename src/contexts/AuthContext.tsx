import React, { createContext, useEffect, useMemo, useState } from "react";
import { getRedirectResult, onAuthStateChanged, signOut, type User } from "firebase/auth";
import { auth } from "../firebase/config.js";
import { getUserClaims } from "../services/claims.js";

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

  useEffect(() => {
    let active = true;
    let claimsRequest = 0;

    // Conclui o login do Google feito por redirecionamento (celular/tablet).
    getRedirectResult(auth).catch((error) => {
      console.warn("Falha ao concluir o login por redirecionamento:", error);
    });

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      const requestId = ++claimsRequest;
      if (!active) return;
      setUser(currentUser);
      setRole("USER");
      setLoading(false);

      if (!currentUser) return;
      void (async () => {
        try {
          const claims = await getUserClaims(currentUser);
          if (!active || requestId !== claimsRequest) return;
          if (claims.blocked) {
            await signOut(auth);
            return;
          }
          setRole(claims.role);
        } catch (error) {
          console.warn("Não foi possível carregar o papel do usuário:", error);
        }
      })();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const value = useMemo(() => ({ user, role, loading }), [user, role, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
