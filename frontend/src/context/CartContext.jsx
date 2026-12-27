import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthContext.jsx";

const STORAGE_KEY = "kolarkhosha_cart_v1";
const MAX_QTY = 99;
const CartContext = createContext(null);

function readStoredCart() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (entry) =>
          entry &&
          Number.isInteger(entry.productId) &&
          Number.isInteger(entry.qty) &&
          entry.qty > 0
      )
      .map((entry) => ({
        productId: entry.productId,
        qty: Math.min(entry.qty, MAX_QTY),
      }));
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [entries, setEntries] = useState(readStoredCart);
  const restricted = Boolean(user && user.role !== "customer");

  useEffect(() => {
    if (restricted) setEntries([]);
  }, [restricted]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Storage can be unavailable (private mode/quota); cart still works for the session.
    }
  }, [entries]);

  useEffect(() => {
    function onStorage(event) {
      if (event.key === STORAGE_KEY) setEntries(readStoredCart());
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const addItem = useCallback(
    (product, quantity = 1) => {
      if (restricted) return false;
      if (!product || product.stock <= 0 || quantity <= 0) return false;
      let added = false;
      setEntries((current) => {
        const existing = current.find((entry) => entry.productId === product.id);
        if (existing) {
          const maxAllowed = Math.min(product.stock, MAX_QTY);
          const nextQty = Math.min(existing.qty + quantity, maxAllowed);
          if (nextQty === existing.qty) return current;
          added = true;
          return current.map((entry) =>
            entry.productId === product.id ? { ...entry, qty: nextQty } : entry
          );
        }
        added = true;
        return [
          ...current,
          { productId: product.id, qty: Math.min(quantity, product.stock, MAX_QTY) },
        ];
      });
      return added;
    },
    [restricted]
  );

  const setQuantity = useCallback((productId, quantity, stock) => {
    setEntries((current) => {
      if (quantity <= 0) return current.filter((entry) => entry.productId !== productId);
      const maxAllowed = Math.min(stock ?? MAX_QTY, MAX_QTY);
      const clamped = Math.min(quantity, Math.max(maxAllowed, 1));
      return current.map((entry) =>
        entry.productId === productId ? { ...entry, qty: clamped } : entry
      );
    });
  }, []);

  const removeItem = useCallback((productId) => {
    setEntries((current) => current.filter((entry) => entry.productId !== productId));
  }, []);

  const clearCart = useCallback(() => setEntries([]), []);

  const count = useMemo(
    () => entries.reduce((sum, entry) => sum + entry.qty, 0),
    [entries]
  );

  const value = useMemo(
    () => ({ entries, count, addItem, setQuantity, removeItem, clearCart }),
    [entries, count, addItem, setQuantity, removeItem, clearCart]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within CartProvider");
  return context;
}
