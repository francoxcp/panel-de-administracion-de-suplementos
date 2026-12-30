"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { refreshStore } from "@/app/admin/actions";
import { money } from "@/lib/format";
import { browserClient } from "@/lib/supabase-browser";
import type { Order, OrderStatus } from "@/lib/types";

const STATUS: { value: OrderStatus; label: string; many: string }[] = [
  { value: "pendiente", label: "Pendiente", many: "Pendientes" },
  { value: "pagado", label: "Pagado", many: "Pagados" },
  { value: "entregado", label: "Entregado", many: "Entregados" },
  { value: "cancelado", label: "Cancelado", many: "Cancelados" },
];

export function OrderList({ orders, currency }: { orders: Order[]; currency: string }) {
  const router = useRouter();
  const [filter, setFilter] = useState<OrderStatus | "todos">("todos");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; text: string } | null>(null);
  const shown = orders.filter((o) => filter === "todos" || o.status === filter);

  async function change(order: Order, status: OrderStatus) {
    setBusy(order.id);
    setError(null);
    const { error: failure } = await browserClient().rpc("set_order_status", { p_order: order.id, p_status: status });
    if (failure) {
      setError({ id: order.id, text: failure.code === "P0001" ? `${failure.message}. Corrige las piezas del producto y vuelve a intentarlo.` : "No se pudo guardar el cambio. Inténtalo de nuevo." });
    } else {
      await refreshStore();
      router.refresh();
    }
    setBusy(null);
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="wide text-3xl">Pedidos</h1>
        <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} aria-label="Mostrar pedidos" className="field max-w-48">
          <option value="todos">Todos</option>
          {STATUS.map((s) => <option key={s.value} value={s.value}>{s.many}</option>)}
        </select>
      </div>
      <p className="mt-2 text-steel">Las piezas se descuentan al marcar el pedido como pagado o entregado, y regresan si lo cancelas.</p>
      {shown.length === 0 && (
        <p className="mt-8">{orders.length === 0 ? "Aún no hay pedidos. Aparecerán aquí cuando un cliente envíe su carrito." : "No hay pedidos con ese estado."}</p>
      )}
      <ul className="mt-6 space-y-4">
        {shown.map((o) => (
          <li key={o.id} className="rounded-2xl bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">#{o.number}, {o.customer_name}</h2>
                <p className="text-steel">
                  <time dateTime={o.created_at} suppressHydrationWarning>{new Date(o.created_at).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}</time>
                  {", "}<a href={`tel:${o.phone}`} className="underline underline-offset-4">{o.phone}</a>
                </p>
              </div>
              <label className="font-semibold">
                <span className="sr-only">Estado del pedido {o.number}</span>
                <select value={o.status} disabled={busy === o.id} onChange={(e) => change(o, e.target.value as OrderStatus)}
                  className={`field font-bold ${o.status === "pendiente" ? "!bg-plate-yellow" : ""}`}>
                  {STATUS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </label>
            </div>
            {error?.id === o.id && <p role="alert" className="mt-3 font-semibold text-plate-red">{error.text}</p>}
            <ul className="tabular mt-3 border-t border-knurl pt-3">
              {o.items.map((i) => (
                <li key={i.id} className="flex justify-between gap-4 py-0.5">
                  <span>{i.quantity} x {[i.product_name, i.variant_label].filter(Boolean).join(", ")}</span>
                  <span>{money(i.unit_price * i.quantity, currency)}</span>
                </li>
              ))}
            </ul>
            <p className="tabular mt-2 flex justify-between text-lg font-extrabold"><span>Total</span><span>{money(o.total, currency)}</span></p>
            {o.notes && <p className="mt-2 whitespace-pre-line break-words"><b>Nota:</b> {o.notes}</p>}
          </li>
        ))}
      </ul>
    </>
  );
}
