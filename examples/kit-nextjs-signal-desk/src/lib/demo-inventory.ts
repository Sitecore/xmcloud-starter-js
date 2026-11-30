import stockSeed from '../../demo/stock-seed.json';

type Inventory = {
  stock: Map<string, number>;
  completed: Set<string>;
};

// Share inventory between page renders and Server Actions in the same Node process.
const processState = globalThis as typeof globalThis & { signalDeskDemoInventory?: Inventory };
const inventory = processState.signalDeskDemoInventory ??= {
  stock: new Map(Object.entries(stockSeed)),
  completed: new Set(),
};

export function availableStock(sku: string) {
  return inventory.stock.get(sku) ?? 0;
}

export function completeStockCheckout(revision: string, lines: readonly { sku: string; quantity: number }[]) {
  if (inventory.completed.has(revision)) return true;
  if (!lines.length) return false;

  const requested = new Map<string, number>();
  for (const { sku, quantity } of lines) {
    if (!Number.isSafeInteger(quantity) || quantity < 1) return false;
    requested.set(sku, (requested.get(sku) ?? 0) + quantity);
  }

  // No asynchronous work between the check and the deduction.
  for (const [sku, quantity] of requested) {
    if (quantity > availableStock(sku)) return false;
  }
  for (const [sku, quantity] of requested) {
    inventory.stock.set(sku, availableStock(sku) - quantity);
  }
  inventory.completed.add(revision);
  return true;
}
