import { SlidersHorizontal } from "lucide-react";
import React from "react";

import { Button, Modal } from "@/shared/components";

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
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Filtros da auditoria"
      description="Refine os registros exibidos na trilha."
      icon={SlidersHorizontal}
      tone="primary"
      footer={
        <Button size="xl" className="w-full" onClick={onClose}>
          Aplicar filtros
        </Button>
      }
    >
      {children}
    </Modal>
  );
}
