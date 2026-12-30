"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { refreshStore } from "@/app/admin/actions";
import { customerWhatsapp, DELIVERIES, digits, money, normalize, PAYMENTS, showPhone, statusMessage, whatsappUrl } from "@/lib/format";
import { browserClient } from "@/lib/supabase-browser";
import type { Order, OrderStatus } from "@/lib/types";

const STATUS: { value: OrderStatus; label: string; many: string }[] = [
  { value: "pendiente", label: "Pendiente", many: "Pendientes" },
  { value: "pagado", label: "Pagado", many: "Pagados" },
  { value: "entregado", label: "Entregado", many: "Entregados" },
  { value: "cancelado", label: "Cancelado", many: "Cancelados" },
];

export function OrderList({ orders, store }: { orders: Order[]; store: { name: string; whatsapp: string; currency: string } }) {
  const { currency } = store;
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [filter, setFilter] = useState<OrderStatus | "todos">("todos");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; text: string } | null>(null);
  const shown = orders.filter((o) => {
    if (filter !== "todos" && o.status !== filter) return false;
    const text = normalize(query.trim());
    const number = digits(query);
    return !text || normalize(o.customer_name).includes(text) || (number !== "" && (String(o.number) === number || o.phone.includes(number)));
  });

  async function remove(order: Order) {
    setBusy(order.id);
    const { error: failure } = await browserClient().from("orders").delete().eq("id", order.id).eq("status", "cancelado");
    if (failure) setError({ id: order.id, text: "No se pudo borrar el pedido. Inténtalo de nuevo." });
    else router.refresh();
    setDeleting(null);
    setBusy(null);
  }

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
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nombre, teléfono o número" aria-label="Buscar pedido" className="field mt-6" />
      <p className="mt-4 text-steel">Las piezas se descuentan al marcar el pedido como pagado o entregado, y regresan si lo cancelas.</p>
      {shown.length === 0 && (
        <p className="mt-8">{orders.length === 0 ? "Aún no hay pedidos. Aparecerán aquí cuando un cliente envíe su carrito." : "Ningún pedido coincide."}</p>
      )}
      <ul className="mt-6 space-y-4">
        {shown.map((o) => (
          <li key={o.id} className="rounded-2xl bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">#{o.number}, {o.customer_name}</h2>
                <p className="text-steel">
                  <time dateTime={o.created_at}>{new Date(o.created_at).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Costa_Rica" })}</time>
                  {", "}<a href={`tel:${o.phone}`} className="underline underline-offset-4">{showPhone(o.phone)}</a>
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
            {o.shipping > 0 && <p className="tabular flex justify-between py-0.5"><span>Envío</span><span>{money(o.shipping, currency)}</span></p>}
            <p className="tabular mt-2 flex justify-between text-lg font-extrabold"><span>Total</span><span>{money(o.total, currency)}</span></p>
            {o.delivery && <p className="mt-2 break-words"><b>{DELIVERIES[o.delivery]}{o.address ? ":" : ""}</b> {o.address}</p>}
            {o.payment && <p><b>Pago:</b> {PAYMENTS[o.payment]}</p>}
            {o.notes && <p className="mt-2 whitespace-pre-line break-words"><b>Nota:</b> {o.notes}</p>}
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
              <a href={whatsappUrl(customerWhatsapp(o.phone, store.whatsapp), statusMessage(o, store.name, `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/pedido/${o.id}`))} target="_blank" rel="noreferrer" className="btn btn-quiet">Escribirle por WhatsApp</a>
              {o.status === "cancelado" && (deleting === o.id ? (
                <span className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold">Se borrará para siempre.</span>
                  <button disabled={busy === o.id} onClick={() => remove(o)} className="btn btn-main">Borrar pedido</button>
                  <button onClick={() => setDeleting(null)} className="btn btn-quiet">Conservar</button>
                </span>
              ) : (
                <button onClick={() => setDeleting(o.id)} className="min-h-11 font-semibold text-plate-red underline underline-offset-4">Borrar pedido</button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
