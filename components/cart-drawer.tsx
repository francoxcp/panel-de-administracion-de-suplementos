"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { mediaUrl, money } from "@/lib/format";
import { savedOrders, type SavedOrder } from "@/lib/saved-orders";
import { useCart } from "./cart";
import { BagIcon, CloseIcon } from "./icons";

export function CartButton() {
  const { count, setOpen } = useCart();
  return (
    <button onClick={() => setOpen(true)} aria-label={`Carrito, ${count} ${count === 1 ? "producto" : "productos"}`} className="relative grid h-11 w-11 place-items-center rounded-full transition-colors hover:bg-iron/8">
      <BagIcon />
      {count > 0 && (
        <span key={count} className="pop tabular absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-plate-red px-1 text-xs font-bold text-white">{count}</span>
      )}
    </button>
  );
}

export function CartDrawer({ currency }: { currency: string }) {
  const { items, total, open, setOpen, setQuantity, sync, changed } = useCart();
  const dialog = useRef<HTMLDialogElement>(null);
  const [orders, setOrders] = useState<SavedOrder[]>([]);

  useEffect(() => {
    if (!open) return dialog.current?.close();
    dialog.current?.showModal();
    setOrders(savedOrders());
    void sync();
  }, [open, sync]);

  return (
    <dialog
      ref={dialog}
      aria-label="Carrito"
      onClose={() => setOpen(false)}
      onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
      className="drawer m-0 ml-auto h-dvh max-h-none w-full max-w-md bg-chalk shadow-2xl sm:rounded-l-3xl"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between py-3 pl-5 pr-3">
          <h2 className="wide text-xl">Tu carrito</h2>
          <button onClick={() => setOpen(false)} aria-label="Cerrar carrito" className="grid h-11 w-11 place-items-center rounded-full transition-colors hover:bg-iron/8"><CloseIcon /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5">
          {changed && <p role="status" className="rounded-xl bg-plate-yellow px-4 py-3 font-semibold">Actualizamos tu carrito con los precios y piezas de hoy.</p>}
          {items.length === 0 ? (
            <div className="py-2">
              <p>Aún no agregas productos.</p>
              <button onClick={() => setOpen(false)} className="btn btn-quiet mt-5">Seguir viendo</button>
            </div>
          ) : (
            <ul className="divide-y divide-knurl">
              {items.map((item) => (
                <li key={item.variantId} className="fade-in flex gap-4 py-4">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-white">
                    {item.image && <img src={mediaUrl(item.image)} alt="" className="h-full w-full object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link href={`/producto/${item.slug}`} onClick={() => setOpen(false)} className="font-semibold leading-snug hover:underline">{item.name}</Link>
                    {item.label && <p className="text-steel">{item.label}</p>}
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="flex items-center rounded-full bg-white ring-1 ring-knurl">
                        <button className="h-11 w-11 text-xl" aria-label={`Quitar uno de ${item.name}`} onClick={() => setQuantity(item.variantId, item.quantity - 1)}>−</button>
                        <span className="tabular w-7 text-center font-bold">{item.quantity}</span>
                        <button className="h-11 w-11 text-xl disabled:opacity-30" aria-label={`Agregar uno de ${item.name}`} disabled={item.quantity >= Math.min(item.stock, 99)} onClick={() => setQuantity(item.variantId, item.quantity + 1)}>+</button>
                      </div>
                      <span className="tabular font-semibold">{money(item.price * item.quantity, currency)}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {orders.length > 0 && (
            <section className="my-6 border-t border-knurl pt-5">
              <h3 className="font-semibold">Tus pedidos</h3>
              <ul className="mt-1">
                {orders.map((o) => (
                  <li key={o.id}><Link href={`/pedido/${o.id}`} onClick={() => setOpen(false)} className="inline-flex min-h-11 items-center underline underline-offset-4">Ver pedido #{o.number}</Link></li>
                ))}
              </ul>
            </section>
          )}
        </div>
        {items.length > 0 && (
          <div className="rounded-t-3xl bg-white p-5">
            <p className="flex items-baseline justify-between">
              <span className="text-lg font-semibold">Subtotal</span>
              <span className="wide tabular text-2xl">{money(total, currency)}</span>
            </p>
            <Link href="/comprar" onClick={() => setOpen(false)} className="btn btn-main mt-4 w-full text-lg">Comprar</Link>
          </div>
        )}
      </div>
    </dialog>
  );
}
