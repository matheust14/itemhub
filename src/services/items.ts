export function subscribeRecentStockMovements(
  onMovements: (movements: StockMovement[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    query(movementsCollection, orderBy("criadoEm", "desc"), limit(4)),
    (snapshot) => onMovements(snapshot.docs.map((movement) => toStockMovement(movement.id, movement.data()))),
    onError
  );
}

export async function registerStockMovement(
