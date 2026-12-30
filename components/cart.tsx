"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type CartItem = {
  variantId: string;
  slug: string;
  name: string;
  label: string;
  price: number;
  stock: number;
  image: string | null;
  quantity: number;
};

type Cart = {
  items: CartItem[];
  count: number;
  total: number;
  open: boolean;
  setOpen: (open: boolean) => void;
  add: (item: CartItem, show?: boolean) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  clear: () => void;
};

const CartContext = createContext<Cart | null>(null);
const KEY = "carrito";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      if (Array.isArray(saved)) setItems(saved);
    } catch {
      // Carrito guardado ilegible: se empieza vacío.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {
      // Navegación privada sin almacenamiento: el carrito dura lo que la página.
    }
  }, [items, ready]);

  const add = useCallback((item: CartItem, show = true) => {
    setItems((list) => {
      const current = list.find((i) => i.variantId === item.variantId);
      if (!current) return [...list, item];
      const quantity = Math.min(item.stock, 99, current.quantity + item.quantity);
      return list.map((i) => (i === current ? { ...item, quantity } : i));
    });
    if (show) setOpen(true);
  }, []);

  const setQuantity = useCallback((variantId: string, quantity: number) => {
    setItems((list) =>
      quantity < 1
        ? list.filter((i) => i.variantId !== variantId)
        : list.map((i) => (i.variantId === variantId ? { ...i, quantity: Math.min(quantity, i.stock, 99) } : i)),
    );
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(
    () => ({
      items, open, setOpen, add, setQuantity, clear,
      count: items.reduce((n, i) => n + i.quantity, 0),
      total: items.reduce((n, i) => n + i.quantity * i.price, 0),
    }),
    [items, open, add, setQuantity, clear],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("useCart fuera de CartProvider");
  return cart;
}
