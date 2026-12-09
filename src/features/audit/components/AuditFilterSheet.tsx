import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import React from "react";

import { Button } from "@/shared/components";

export function AuditFilterSheet({
  isOpen,
  onClose,
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-end bg-slate-950/60 backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Filtros da auditoria"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="max-h-[85dvh] w-full overflow-y-auto rounded-t-2xl border-t border-line bg-surface p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] shadow-ih-lg"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-ink">Filtrar auditoria</h3>
              <button
                type="button"
                aria-label="Fechar filtros"
                onClick={onClose}
                className="rounded-xl p-2 text-ink-muted hover:bg-surface-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {children}
            <Button className="mt-4 w-full" onClick={onClose}>
              Aplicar filtros
            </Button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
