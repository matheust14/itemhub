import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { useTaxonomy } from "@/contexts/TaxonomyContext.js";
import { usePermission } from "@/core/security/usePermission.js";
import { useDevice } from "@/device/DeviceContext.js";
import { useAuth } from "@/hooks/useAuth.js";
import { usePullToRefresh } from "@/hooks/usePullToRefresh.js";
import { PageHeader, useConfirm, useToast } from "@/shared/components";
import { RefCubeIcon, RefPlusIcon, RefRefreshIcon } from "@/shared/components/refIcons";
import { SECTION_TONES } from "@/shared/theme/sectionTones";

import { ItemFormModal } from "../components/ItemFormModal.js";
import { ItemsAnalytics } from "../components/ItemsAnalytics.js";
import { ItemsBulkActions } from "../components/ItemsBulkActions.js";
import { ItemsFilters } from "../components/ItemsFilters.js";
import { ItemsListingResults } from "../components/ItemsListingResults.js";
import { ItemsPagination } from "../components/ItemsPagination.js";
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
    handleOpenCreate,
    handleOpenEdit,
    handleRequestClose,
    handleSave,
    isModalOpen,
    isSaving,
    modalTitle,
    onChange,
  } = useItemForm({ categories, locations, items, confirm, showToast });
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

  // FAB só no mobile: some ao rolar para baixo e volta ao subir.
  const [fabHidden, setFabHidden] = useState(false);
  const lastScrollTop = useRef(0);
  useEffect(() => {
    const onScroll = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || target.scrollHeight <= target.clientHeight + 8) return;
      const top = target.scrollTop;
      setFabHidden(top > lastScrollTop.current && top > 96);
      lastScrollTop.current = top;
    };
    window.addEventListener("scroll", onScroll, true);
    return () => window.removeEventListener("scroll", onScroll, true);
  }, []);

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
    <div className="ih-page" {...pullHandlers}>
      <PageHeader
        icon={RefCubeIcon}
        accent={SECTION_TONES.items.accent}
        title="Publicações"
        description="Gestão e acompanhamento das literaturas disponíveis no Salão do Reino."
        secondaryActions={
          <button type="button" className="ih-pill" onClick={() => void refreshData()} title="Atualizar">
            <RefRefreshIcon size={17} aria-hidden="true" />
            Atualizar
          </button>
        }
        primaryAction={
          canEditItems ? (
            <button type="button" className="ih-pill ih-pill--primary" onClick={handleOpenCreate}>
              <RefPlusIcon size={17} aria-hidden="true" />
              Nova publicação
            </button>
          ) : undefined
        }
      />

      <ItemsAnalytics
        items={filteredItems}
        categories={categories}
        loading={loading}
        selectedStatus={selectedStatus}
        selectedCategory={selectedCategory}
        onToggleStatus={(status) => {
          setSelectedStatus(status);
          resetPagination();
        }}
        onToggleCategory={(categoryId) => {
          setSelectedCategory(categoryId);
          resetPagination();
        }}
      />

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

      <ItemsPagination
        page={pageCursors.length + 1}
        hasPrevious={pageCursors.length > 0}
        hasNext={hasMore}
        loading={loading}
        onPrevious={goToPreviousPage}
        onNext={goToNextPage}
      />

      {canEditItems && (
        <div
          className={`ih-keyboard-hide group fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-4 z-30 flex items-center gap-2 transition-[transform,opacity] duration-200 motion-reduce:transition-none md:hidden ${
            fabHidden ? "translate-y-20 opacity-0 pointer-events-none" : "translate-y-0 opacity-100"
          }`}
        >
          <span className="rounded-full bg-surface-elevated border border-line px-3 py-1.5 text-xs font-semibold text-ink shadow-ih-md opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
            Nova publicação
          </span>
          <button
            type="button"
            onClick={handleOpenCreate}
            aria-label="Nova publicação"
            className="flex h-14 w-14 items-center justify-center rounded-full bg-primary hover:bg-primary-hover text-white shadow-ih-lg motion-fast"
          >
            <RefPlusIcon size={24} />
          </button>
        </div>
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
        onChange={onChange}
      />

      {dialog}
    </div>
  );
};
