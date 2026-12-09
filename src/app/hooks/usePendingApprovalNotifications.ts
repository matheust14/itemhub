import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { subscribePendingAccessRequests } from "@/features/users";
import { useToast } from "@/shared/components";

export function usePendingApprovalNotifications(isAdmin: boolean, userId?: string): number {
  const [pendingApprovals, setPendingApprovals] = useState(0);
  const navigate = useNavigate();
  const { showToast } = useToast();

  useEffect(() => {
    if (!isAdmin || !userId) {
      setPendingApprovals(0);
      return;
    }

    const seenKey = `itemhub:seen-access-requests:${userId}`;
    let seen = new Set<string>();
    try {
      const saved = sessionStorage.getItem(seenKey);
      if (saved) seen = new Set(JSON.parse(saved) as string[]);
    } catch (error) {
      console.warn("Não foi possível restaurar as solicitações já vistas:", error);
    }
    const originalTitle = document.title;
    const unsubscribe = subscribePendingAccessRequests(
      ({ count, added }) => {
        setPendingApprovals(count);
        added.forEach((request) => {
          if (seen.has(request.id)) return;
          seen.add(request.id);
          showToast(`${request.displayName} pediu acesso ao ItemHub`, "info", {
            label: "Revisar",
            onClick: () => navigate("/admin/approvals"),
          });
        });
        try {
          sessionStorage.setItem(seenKey, JSON.stringify(Array.from(seen).slice(-200)));
        } catch (error) {
          console.warn("Não foi possível salvar as solicitações já vistas:", error);
        }
        document.title = count > 0 ? `(${count}) ItemHub` : originalTitle;
      },
      (error) => {
        console.error("Não foi possível acompanhar as solicitações de acesso:", error);
      }
    );

    return () => {
      unsubscribe();
      document.title = originalTitle;
    };
  }, [isAdmin, navigate, showToast, userId]);

  return pendingApprovals;
}
