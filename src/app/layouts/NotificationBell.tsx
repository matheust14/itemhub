import { AnimatePresence, motion } from "framer-motion";
import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";

import { coreStore } from "@/services/api.js";
import { useConfirm, useToast } from "@/shared/components";
import { RefBellIcon, RefXIcon } from "@/shared/components/refIcons";
import type { Notification } from "@/shared/types";

import { useAnchoredMenu } from "./useAnchoredMenu.js";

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
  const { triggerRef, panelRef, panelStyle, ready } = useAnchoredMenu(isOpen, () =>
    onOpenChange(false)
  );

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

  const handleNotificationPress = (notification: Notification) => {
    if (!notification.isRead) {
      coreStore
        .markNotificationAsRead(notification.id)
        .catch((error) =>
          console.warn("Não foi possível marcar notificação como lida:", error)
        );
    }
    if (notification.audience === "ADMIN") {
      navigate("/admin/approvals");
      onOpenChange(false);
    }
  };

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
    <div ref={triggerRef} className="relative">
      <button
        type="button"
        onClick={() => onOpenChange(!isOpen)}
        aria-label="Notificações"
        aria-expanded={isOpen}
        className="ih-icon-btn relative"
      >
        <RefBellIcon size={20} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-danger-solid ring-2 ring-surface" />
        )}
      </button>

      <AnimatePresence>
        {isOpen &&
          ready &&
          createPortal(
            <motion.div
              ref={panelRef}
              initial={{ opacity: 0, y: 6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.99 }}
              transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
              style={panelStyle}
              className="fixed z-[45] flex max-h-[min(75dvh,40rem)] w-[min(28rem,calc(100vw-2rem))] max-w-none flex-col overflow-hidden rounded-2xl border border-line bg-surface-elevated shadow-ih-lg max-sm:inset-x-3 max-sm:top-20 max-sm:bottom-4 max-sm:right-auto max-sm:w-auto"
            >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line bg-surface-muted/50 px-4 py-3.5 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="text-sm font-semibold text-ink">Notificações</span>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-bold text-primary-text tabular-nums">
                    {unreadCount} não lida{unreadCount === 1 ? "" : "s"}
                  </span>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {notifications.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="inline-flex min-h-9 items-center rounded-lg px-2.5 text-xs font-semibold text-primary-text hover:bg-primary/10 active:bg-primary/20 motion-fast"
                    >
                      Marcar todas como lidas
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={handleClearNotifications}
                        className="inline-flex min-h-9 items-center rounded-lg px-2.5 text-xs font-semibold text-danger hover:bg-danger/10 active:bg-danger/20 motion-fast"
                      >
                        Limpar
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label="Fechar notificações"
                  className="ih-icon-btn !h-9 !w-9"
                >
                  <RefXIcon size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="max-h-[70dvh] flex-1 overflow-y-auto divide-y divide-line sm:max-h-[75dvh] max-sm:max-h-none">
              {notificationsLoading ? (
                <div className="space-y-3 p-5" aria-label="Carregando notificações">
                  <div className="ih-skeleton h-3.5 w-2/3 rounded" />
                  <div className="ih-skeleton h-3.5 w-full rounded" />
                  <div className="ih-skeleton h-3.5 w-4/5 rounded" />
                </div>
              ) : notificationsError ? (
                <div className="p-5 text-center text-sm text-danger" role="alert">
                  <p>{notificationsError}</p>
                  <button
                    type="button"
                    className="mt-2 inline-flex min-h-11 items-center font-semibold underline"
                    onClick={() => setNotificationsRetry((value) => value + 1)}
                  >
                    Tentar novamente
                  </button>
                </div>
              ) : notifications.length === 0 ? (
                <div className="p-8 text-center text-sm text-ink-muted">Nenhuma notificação no momento.</div>
              ) : (
                notifications.map((notification) => {
                  const isCritical = notification.type === "CRITICAL";
                  const isWarning = notification.type === "WARNING";
                  const isUnread = !notification.isRead;

                  let bgColor = "bg-transparent";
                  let titleColor = "text-ink";
                  let textColor = "text-ink-secondary";

                  if (isUnread) {
                    if (isCritical) {
                      bgColor = "bg-danger/10";
                      titleColor = "text-danger";
                    } else if (isWarning) {
                      bgColor = "bg-warning/10";
                      titleColor = "text-warning";
                    } else {
                      bgColor = "bg-primary/10";
                    }
                  }

                  const createdAtLabel = (() => {
                    const date = new Date(notification.createdAt);
                    if (Number.isNaN(date.getTime())) return "";
                    return date.toLocaleString("pt-BR", {
                      day: "2-digit",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    });
                  })();

                  return (
                    <button
                      key={notification.id}
                      type="button"
                      onClick={() => handleNotificationPress(notification)}
                      className={`block w-full px-4 py-3.5 text-left sm:px-5 ${bgColor} ${notification.audience === "ADMIN" ? "hover:bg-surface-muted" : isUnread ? "hover:bg-surface-muted/70" : "hover:bg-surface-muted/40"} motion-fast active:bg-surface-muted`}
                    >
                      <span className="flex items-start gap-2.5">
                        {isUnread && (
                          <span
                            className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${isCritical ? "bg-danger-solid" : isWarning ? "bg-warning-solid" : "bg-primary"}`}
                            aria-hidden="true"
                          />
                        )}
                        <span className={`min-w-0 flex-1 ${isUnread ? "" : "pl-[18px]"}`}>
                          <span className="flex items-baseline justify-between gap-3">
                            <span className={`text-sm font-semibold leading-snug ${titleColor}`}>
                              {notification.title}
                            </span>
                            {createdAtLabel && (
                              <span className="shrink-0 text-[11px] text-ink-muted tabular-nums">
                                {createdAtLabel}
                              </span>
                            )}
                          </span>
                          <span className={`mt-1 block text-sm leading-relaxed ${textColor}`}>
                            {notification.message}
                          </span>
                          {notification.audience === "ADMIN" && (
                            <span className="mt-2 inline-block text-xs font-semibold text-primary-text">
                              Revisar solicitações →
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  );
                })
              )}
            </div>
            </motion.div>,
            document.body
          )}
      </AnimatePresence>
    </div>
  );
};
