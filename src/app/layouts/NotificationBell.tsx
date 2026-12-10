import { AnimatePresence, motion } from "framer-motion";
import { Bell } from "lucide-react";
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { coreStore } from "@/services/api.js";
import { useConfirm, useToast } from "@/shared/components";
import type { Notification } from "@/shared/types";

interface NotificationBellProps {
  isAdmin: boolean;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({ isAdmin, isOpen, onOpenChange }) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [notificationsError, setNotificationsError] = useState("");
  const [notificationsRetry, setNotificationsRetry] = useState(0);
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (isOpen && !target.closest(".notification-container")) {
        onOpenChange(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    } else {
      document.removeEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, onOpenChange]);

  useEffect(() => {
    setNotificationsLoading(true);
    setNotificationsError("");
    return coreStore.subscribeNotifications(
      (list) => {
        setNotifications(list);
        setNotificationsLoading(false);
      },
      isAdmin,
      (error) => {
        console.error("Não foi possível acompanhar notificações:", error);
        setNotificationsError("Não foi possível carregar as notificações.");
        setNotificationsLoading(false);
      }
    );
  }, [isAdmin, notificationsRetry]);

  const handleMarkAllRead = async () => {
    try {
      await coreStore.markAllNotificationsAsRead();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Não foi possível marcar como lidas.", "error");
    }
  };

  const handleClearNotifications = async () => {
    const accepted = await confirm({
      title: "Limpar notificações",
      description: "As notificações compartilhadas serão removidas para todos os usuários.",
      confirmText: "Limpar notificações",
      variant: "danger",
      onConfirm: () => coreStore.clearNotifications(),
    });
    if (accepted) showToast("Notificações removidas.", "success");
  };

  const unreadCount = notifications.filter((notification) => !notification.isRead).length;

  return (
    <div className="relative notification-container">
      <button
        type="button"
        onClick={() => onOpenChange(!isOpen)}
        aria-label="Notificações"
        aria-expanded={isOpen}
        className="w-9 h-9 bg-surface hover:bg-surface-muted rounded-xl relative motion-fast text-ink-secondary hover:text-ink inline-flex items-center justify-center"
      >
        <Bell className="w-4 h-4" strokeWidth={2.5} />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-danger-solid ring-2 ring-surface" />
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.99 }}
            transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
            className="absolute right-0 mt-2.5 w-[calc(100vw-2rem)] max-w-80 bg-surface-elevated border border-line rounded-2xl shadow-ih-lg z-50 overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-line bg-surface-muted/50 flex justify-between items-center">
              <span className="text-xs font-semibold text-ink">Notificações ({unreadCount})</span>
              <div className="flex gap-3">
                {notifications.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-[11px] font-medium text-primary-text hover:underline"
                    >
                      Marcar lidas
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={handleClearNotifications}
                        className="text-[11px] font-medium text-danger hover:underline"
                      >
                        Limpar
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-line">
              {notificationsLoading ? (
                <div className="space-y-3 p-4" aria-label="Carregando notificações">
                  <div className="ih-skeleton h-3 w-2/3 rounded" />
                  <div className="ih-skeleton h-3 w-full rounded" />
                  <div className="ih-skeleton h-3 w-4/5 rounded" />
                </div>
              ) : notificationsError ? (
                <div className="p-4 text-center text-xs text-danger" role="alert">
                  <p>{notificationsError}</p>
                  <button
                    type="button"
                    className="mt-2 font-semibold underline"
                    onClick={() => setNotificationsRetry((value) => value + 1)}
                  >
                    Tentar novamente
                  </button>
                </div>
              ) : notifications.length === 0 ? (
                <div className="p-6 text-center text-xs text-ink-muted">Nenhuma notificação no momento.</div>
              ) : (
                notifications.map((notification) => {
                  const isCritical = notification.type === "CRITICAL";
                  const isWarning = notification.type === "WARNING";

                  let bgColor = "bg-transparent";
                  let titleColor = "text-ink";
                  let textColor = "text-ink-secondary";

                  if (!notification.isRead) {
                    if (isCritical) {
                      bgColor = "bg-danger/5";
                      titleColor = "text-danger";
                    } else if (isWarning) {
                      bgColor = "bg-warning/5";
                      titleColor = "text-warning";
                    } else {
                      bgColor = "bg-primary/5";
                    }
                  }

                  return (
                    <button
                      key={notification.id}
                      type="button"
                      onClick={() => {
                        if (notification.audience === "ADMIN") {
                          navigate("/admin/approvals");
                          onOpenChange(false);
                        }
                      }}
                      className={`block w-full p-3.5 text-left text-xs motion-fast ${bgColor} ${notification.audience === "ADMIN" ? "hover:bg-surface-muted" : ""}`}
                    >
                      <p className={`font-semibold mb-0.5 ${titleColor}`}>{notification.title}</p>
                      <p className={`leading-relaxed text-xs ${textColor}`}>{notification.message}</p>
                      {notification.audience === "ADMIN" && (
                        <span className="mt-1.5 inline-block text-[11px] font-medium text-primary-text">
                          Revisar solicitações →
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
