/**
 * Client-side shopping cart, persisted in `localStorage` (there is no
 * server-side cart/session for anonymous shoppers). Only product ids and
 * quantities are stored — never prices, which are always re-read from the
 * server catalog (src/lib/products.ts) when checking out, so nothing here
 * needs to be trusted for money calculations.
 *
 * Used by the "Ajouter au panier" buttons (src/pages/tarifs.astro), the cart
 * page (src/pages/panier.astro) and the header cart badge (src/layouts/Layout.astro).
 */
export interface CartLine {
  id: string;
  quantity: number;
}

const STORAGE_KEY = "cart";
const CHANGE_EVENT = "cart:change";

function read(): CartLine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (l): l is CartLine => typeof l?.id === "string" && Number.isInteger(l?.quantity) && l.quantity > 0,
    );
  } catch {
    return [];
  }
}

/** Persists and broadcasts a change so every open tab/component can re-render (see `onCartChange`). */
function write(lines: CartLine[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  } catch {
    // storage unavailable (private browsing, quota) — cart just won't persist
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: lines }));
}

export function getCart(): CartLine[] {
  return read();
}

export function addToCart(id: string, quantity = 1) {
  const lines = read();
  const existing = lines.find((l) => l.id === id);
  if (existing) {
    existing.quantity += quantity;
  } else {
    lines.push({ id, quantity });
  }
  write(lines);
}

export function setQuantity(id: string, quantity: number) {
  let lines = read();
  if (quantity <= 0) {
    lines = lines.filter((l) => l.id !== id);
  } else {
    const existing = lines.find((l) => l.id === id);
    if (existing) existing.quantity = quantity;
  }
  write(lines);
}

export function removeFromCart(id: string) {
  write(read().filter((l) => l.id !== id));
}

export function clearCart() {
  write([]);
}

export function getCartCount(): number {
  return read().reduce((sum, l) => sum + l.quantity, 0);
}

/**
 * Subscribes to cart updates: our own `cart:change` event (same-tab writes)
 * plus the native `storage` event (writes from another tab). Returns an
 * unsubscribe function, though most call sites here just call it once per
 * page and let the page teardown handle cleanup.
 */
export function onCartChange(callback: (lines: CartLine[]) => void): () => void {
  const handler = (e: Event) => callback((e as CustomEvent<CartLine[]>).detail);
  window.addEventListener(CHANGE_EVENT, handler);
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY) callback(read());
  });
  return () => window.removeEventListener(CHANGE_EVENT, handler);
}
