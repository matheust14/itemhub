import { useState } from "react";

import { listItems } from "@/features/items";
import { generateInventoryPdf, saveOrSharePdf } from "@/lib/pdfReport.js";
import { useConfirm, useToast } from "@/shared/components";
import type { Location } from "@/shared/types";

interface UseReportExportsOptions {
  searchTerm: string;
  hasPageItems: boolean;
  locations: Location[];
  generatedBy: string;
  isCompact: boolean;
}

export function useReportExports({
  searchTerm,
  hasPageItems,
  locations,
  generatedBy,
  isCompact,
}: UseReportExportsOptions) {
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [isGeneratingCSV, setIsGeneratingCSV] = useState(false);
  const { showToast } = useToast();
  const { confirm, dialog } = useConfirm();

  const handleGeneratePDF = async () => {
    if (!hasPageItems && !searchTerm) {
      showToast("Não existem dados disponíveis para gerar o relatório.", "warning");
      return;
    }
    const accepted = await confirm({
      title: "Gerar relatório em PDF",
      description: "Um relatório de inventário em PDF será gerado com os dados do filtro atual.",
      confirmText: "Gerar PDF",
      variant: "primary",
    });
    if (!accepted) return;

    setIsGeneratingPDF(true);
    try {
      const exportItems = await listItems({ namePrefix: searchTerm || undefined });
      if (exportItems.length === 0) {
        showToast("Nenhuma publicação corresponde aos filtros atuais.", "warning");
        return;
      }

      const { fileName, doc } = await generateInventoryPdf({
        items: exportItems,
        resolveLocationName: (item) =>
          locations.find((location) => location.id === item.locationId)?.name ||
          item.location?.name ||
          "Geral",
        generatedBy,
        searchFilter: searchTerm || undefined,
      });

      await saveOrSharePdf({
        doc,
        fileName,
        shareTitle: "Relatório de Inventário",
        isCompact,
      });
      showToast("Relatório PDF gerado com sucesso!", "success");
    } catch (error) {
      console.error(error);
      showToast("Erro ao gerar PDF.", "error");
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const handleExportCSV = async () => {
    const accepted = await confirm({
      title: "Exportar inventário em CSV",
      description: "Um arquivo CSV com as publicações do filtro atual será baixado no seu dispositivo.",
      confirmText: "Exportar CSV",
      variant: "primary",
    });
    if (!accepted) return;
    setIsGeneratingCSV(true);
    try {
      const exportItems = await listItems({ namePrefix: searchTerm || undefined });
      if (exportItems.length === 0) {
        showToast("Nenhuma publicação corresponde aos filtros atuais.", "warning");
        return;
      }
      const escapeCsv = (value: string | number) => {
        const text = String(value).replace(/^[\u0000-\u0020]*[=+\-@]/, (prefix) => `'${prefix}`);
        return `"${text.replace(/"/g, '""')}"`;
      };
      const rows = [
        ["Código", "Nome", "Localização", "Quantidade", "Status"],
        ...exportItems.map((item) => [
          item.code,
          item.name,
          locations.find((location) => location.id === item.locationId)?.name ||
            item.location?.name ||
            "Geral",
          item.quantity,
          item.status,
        ]),
      ];
      const csv = `\uFEFF${rows.map((row) => row.map(escapeCsv).join(",")).join("\r\n")}`;
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `inventario_publicacoes_${Date.now()}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      showToast("Arquivo CSV exportado!", "success");
    } catch (error) {
      console.error("Falha ao exportar CSV:", error);
      showToast("Não foi possível gerar o CSV.", "error");
    } finally {
      setIsGeneratingCSV(false);
    }
  };

  return { isGeneratingPDF, isGeneratingCSV, handleGeneratePDF, handleExportCSV, confirmDialog: dialog };
}
