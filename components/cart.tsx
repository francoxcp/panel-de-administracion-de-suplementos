"use client";

import { browserClient } from "@/lib/supabase-browser";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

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
  /** Pone al día precios y existencias. Devuelve true si algo cambió. */
  sync: () => Promise<boolean>;
  changed: boolean;
  ready: boolean;
};

const CartContext = createContext<Cart | null>(null);
const KEY = "carrito";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [changed, setChanged] = useState(false);
  const latest = useRef(items);
  latest.current = items;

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

  const sync = useCallback(async () => {
    const list = latest.current;
    if (!list.length) return false;
    const { data, error } = await browserClient().from("product_variants")
      .select("id, price, stock").in("id", list.map((i) => i.variantId));
    if (error) return false; // sin conexión: al comprar se vuelve a revisar
    const current = new Map(data.map((v) => [v.id as string, v]));
    const refresh = (all: CartItem[]) => all.flatMap((i) => {
      if (!list.some((x) => x.variantId === i.variantId)) return [i]; // se agregó mientras tanto
      const v = current.get(i.variantId);
      return v && v.stock > 0 ? [{ ...i, price: v.price, stock: v.stock, quantity: Math.min(i.quantity, v.stock) }] : [];
    });
    const next = refresh(list);
    const different = next.length < list.length || next.some((n, k) => n.price !== list[k].price || n.quantity !== list[k].quantity);
    setItems(refresh);
    setChanged(different);
    return different;
  }, []);

  const value = useMemo(
    () => ({
      items, open, setOpen, add, setQuantity, clear, sync, changed, ready,
      count: items.reduce((n, i) => n + i.quantity, 0),
      total: items.reduce((n, i) => n + i.quantity * i.price, 0),
    }),
    [items, open, add, setQuantity, clear, sync, changed, ready],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("useCart fuera de CartProvider");
  return cart;
}
