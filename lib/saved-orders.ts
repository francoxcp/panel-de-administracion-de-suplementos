export type SavedOrder = { id: string; number: number };
const KEY = "pedidos";

/** Últimos pedidos hechos en este dispositivo, para volver a encontrarlos sin tener cuenta. */
export function savedOrders(): SavedOrder[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveOrder(order: SavedOrder) {
  try {
    localStorage.setItem(KEY, JSON.stringify([order, ...savedOrders().filter((o) => o.id !== order.id)].slice(0, 5)));
  } catch {
    // Sin almacenamiento, el cliente conserva el enlace en su mensaje de WhatsApp.
  }
}
