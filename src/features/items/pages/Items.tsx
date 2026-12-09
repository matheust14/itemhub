import { Plus, RefreshCw } from "lucide-react";
import React, { useEffect } from "react";
import { useSearchParams } from "react-router-dom";

import { useTaxonomy } from "@/contexts/TaxonomyContext.js";
import { usePermission } from "@/core/security/usePermission.js";
import { useDevice } from "@/device/DeviceContext.js";
import { useAuth } from "@/hooks/useAuth.js";
import { usePullToRefresh } from "@/hooks/usePullToRefresh.js";
import { Button, useConfirm, useToast } from "@/shared/components";

import { ItemFormModal } from "../components/ItemFormModal.js";
import { ItemsBulkActions } from "../components/ItemsBulkActions.js";
import { ItemsFilters } from "../components/ItemsFilters.js";
import { ItemsListingResults } from "../components/ItemsListingResults.js";
import { useItemForm } from "../hooks/useItemForm.js";
import { useItemsListing } from "../hooks/useItemsListing.js";
import { useItemsManagementActions } from "../hooks/useItemsManagementActions.js";
import { useItemsMovementActions } from "../hooks/useItemsMovementActions.js";
import { useItemsPageFilters } from "../hooks/useItemsPageFilters.js";
import { useItemsSelection } from "../hooks/useItemsSelection.js";

export const Items: React.FC = () => {
  const { user } = useAuth();
  const canEditItems = usePermission("edit");
  const canDeleteItems = usePermission("delete");
  const { showToast } = useToast();
  const { confirm, dialog } = useConfirm();
  const { categories, locations, error: taxonomyError, retry: retryTaxonomy } = useTaxonomy();
  const { isMobile } = useDevice();
  const {
    isSelectionMode,
    setIsSelectionMode,
    selectedItemIds,
    setSelectedItemIds,
    expandedQuickActionsItemId,
    setExpandedQuickActionsItemId,
    toggleItemSelection,
    beginCardLongPress,
    moveCardTouch,
    endCardTouch,
    cancelCardTouch,
    handleCardClickCapture,
  } = useItemsSelection(isMobile);
  const [searchParams] = useSearchParams();
  const {
    search,
    setSearch,
    debouncedSearch,
    selectedCategory,
    setSelectedCategory,
    selectedLocation,
    setSelectedLocation,
    selectedStatus,
    setSelectedStatus,
    sortBy,
    setSortBy,
    viewMode,
    setViewMode,
  } = useItemsPageFilters({ userId: user?.uid, searchParams });
  const {
    items,
    setItems,
    loading,
    loadError,
    refreshKey,
    hasMore,
    pageCursor,
    pageCursors,
    refresh,
    reload,
    resetPagination,
    goToNextPage,
    goToPreviousPage,
  } = useItemsListing(
    {
      categoryId: selectedCategory || undefined,
      locationId: selectedLocation || undefined,
      status: selectedStatus || undefined,
      namePrefix: debouncedSearch || undefined,
    },
    12
  );
  const {
    quickActionItemId,
    quickQuantities,
    setQuickQuantities,
    selectedItems,
    handleQuickMovement,
    handleBulkMovement,
  } = useItemsMovementActions({
    items,
    selectedItemIds,
    confirm,
    showToast,
    setItems,
    setSelectedItemIds,
    setIsSelectionMode,
    reload,
  });

  const {
    form,
    formErrors,
    handleImageChange,
    handleOpenCreate,
    handleOpenEdit,
    handleRequestClose,
    handleSave,
    imagePreview,
    isModalOpen,
    isSaving,
    modalTitle,
    onChange,
  } = useItemForm({ categories, locations, confirm, showToast });
  const { handleDuplicate, requestDeleteItem } = useItemsManagementActions({ confirm, showToast });

  useEffect(() => {
    setSelectedItemIds([]);
    setIsSelectionMode(false);
  }, [
    pageCursor,
    debouncedSearch,
    selectedCategory,
    selectedLocation,
    selectedStatus,
    refreshKey,
    setIsSelectionMode,
    setSelectedItemIds,
  ]);

  useEffect(() => {
    const query = searchParams.get("q");
    const status = searchParams.get("status") || "";
    if (query === null && !["DISPONIVEL", "ESTOQUE_BAIXO", "INDISPONIVEL"].includes(status)) {
      return;
    }
    resetPagination();
  }, [resetPagination, searchParams]);

  const refreshData = () => {
    refresh();
    retryTaxonomy();
  };
  const pullHandlers = usePullToRefresh(() => {
    void refreshData();
  });

  const filteredItems = items
    .filter((item) => {
      const matchesLocation = selectedLocation ? item.locationId === selectedLocation : true;
      const matchesStatus = selectedStatus ? item.status === selectedStatus : true;
      return matchesLocation && matchesStatus;
    })
    .sort((a, b) => {
      if (sortBy === "NAME") return a.name.localeCompare(b.name);
      if (sortBy === "QTY_DESC") return b.quantity - a.quantity;
      if (sortBy === "QTY_ASC") return a.quantity - b.quantity;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  return (
    <div className="space-y-6" {...pullHandlers}>
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Controle de publicações</h1>
          <p className="text-xs text-ink-secondary mt-1">
            Gestão e acompanhamento das literaturas disponíveis no Salão do Reino.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            size="md"
            onClick={() => void refreshData()}
            title="Atualizar"
            aria-label="Atualizar"
          >
            <RefreshCw className="w-4 h-4" />
          </Button>
          {canEditItems && (
            <Button variant="primary" size="md" onClick={handleOpenCreate}>
              <Plus className="w-4 h-4" />
              Nova publicação
            </Button>
          )}
        </div>
      </div>

      <ItemsFilters
        taxonomyError={taxonomyError}
        onRetryTaxonomy={retryTaxonomy}
        categories={categories}
        locations={locations}
        search={search}
        onSearchChange={(value) => {
          setSearch(value);
          resetPagination();
        }}
        onClearSearch={() => setSearch("")}
        selectedCategory={selectedCategory}
        onCategoryChange={(value) => {
          setSelectedCategory(value);
          resetPagination();
        }}
        selectedLocation={selectedLocation}
        onLocationChange={(value) => {
          setSelectedLocation(value);
          resetPagination();
        }}
        selectedStatus={selectedStatus}
        onStatusChange={(value) => {
          setSelectedStatus(value);
          resetPagination();
        }}
        visibleCount={filteredItems.length}
        sortBy={sortBy}
        onSortByChange={setSortBy}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        isMobile={isMobile}
      />

      {canEditItems && (
        <ItemsBulkActions
          selectedCount={selectedItemIds.length}
          selectedItemCount={selectedItems.length}
          isSelectionMode={isSelectionMode}
          hasPageItems={filteredItems.length > 0}
          isBusy={Boolean(quickActionItemId)}
          isLoading={quickActionItemId === "bulk"}
          onToggleSelection={() => {
            setIsSelectionMode((active) => !active);
            setSelectedItemIds([]);
          }}
          onSelectPage={() => setSelectedItemIds(filteredItems.map((item) => item.id))}
          onMovement={(type) => void handleBulkMovement(type)}
        />
      )}

      <ItemsListingResults
        items={filteredItems}
        categories={categories}
        locations={locations}
        loading={loading}
        loadError={loadError}
        viewMode={viewMode}
        isMobile={isMobile}
        canEditItems={canEditItems}
        canDeleteItems={canDeleteItems}
        isSelectionMode={isSelectionMode}
        selectedItemIds={selectedItemIds}
        expandedQuickActionsItemId={expandedQuickActionsItemId}
        quickQuantities={quickQuantities}
        quickActionDisabled={Boolean(quickActionItemId)}
        onRetry={() => void refreshData()}
        onCreate={handleOpenCreate}
        onToggleSelection={toggleItemSelection}
        onTouchStart={beginCardLongPress}
        onTouchMove={moveCardTouch}
        onTouchEnd={endCardTouch}
        onTouchCancel={cancelCardTouch}
        onClickCapture={handleCardClickCapture}
        onToggleQuickActions={(itemId) =>
          setExpandedQuickActionsItemId((current) => (current === itemId ? "" : itemId))
        }
        onQuickQuantityChange={(itemId, quantity) =>
          setQuickQuantities((current) => ({ ...current, [itemId]: quantity }))
        }
        onQuickMovement={(item, type) => void handleQuickMovement(item, type)}
        onOpenEdit={handleOpenEdit}
        onDuplicate={(item) => void handleDuplicate(item)}
        onDelete={(item) => void requestDeleteItem(item)}
      />

      <div className="flex items-center justify-between text-xs text-ink-secondary">
        <Button
          variant="outline"
          size="sm"
          disabled={pageCursors.length === 0 || loading}
          onClick={goToPreviousPage}
        >
          Página anterior
        </Button>
        <span className="tabular-nums font-medium">Página {pageCursors.length + 1}</span>
        <Button variant="outline" size="sm" disabled={!hasMore || loading} onClick={goToNextPage}>
          Próxima página
        </Button>
      </div>

      {canEditItems && (
        <button
          type="button"
          onClick={handleOpenCreate}
          aria-label="Nova publicação"
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-5 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-primary hover:bg-primary-hover text-white shadow-ih-lg md:hidden motion-fast"
        >
          <Plus className="h-6 w-6" />
        </button>
      )}

      <ItemFormModal
        isOpen={isModalOpen}
        onClose={() => void handleRequestClose()}
        isSaving={isSaving}
        title={modalTitle}
        onSave={handleSave}
        form={form}
        errors={formErrors}
        categories={categories}
        locations={locations}
        imagePreview={imagePreview}
        onChange={onChange}
        onImageChange={handleImageChange}
      />

      {dialog}
    </div>
  );
};
