import { signOut, type User } from "firebase/auth";
import { useEffect } from "react";

import { auth } from "@/core/firebase";
import { useToast } from "@/shared/components";

export function useSessionInactivity(user: User | null, approved: boolean): void {
  const { showToast } = useToast();

  useEffect(() => {
    if (!user || !approved) return;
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
  }, [user, approved, showToast]);
}
