"use client";

import { useEffect, useRef, useState } from "react";
import { browserClient } from "@/lib/supabase-browser";
import { digits, mediaUrl, money, orderMessage, whatsappUrl } from "@/lib/format";
import type { PlacedOrder, Settings } from "@/lib/types";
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

export function CartDrawer({ settings }: { settings: Settings }) {
  const { items, total, open, setOpen, setQuantity, clear } = useCart();
  const dialog = useRef<HTMLDialogElement>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState<{ number: number; url: string } | null>(null);

  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name")).trim();
    const phone = digits(String(form.get("phone")));
    const notes = String(form.get("notes")).trim();
    if (!name) return setError("Escribe tu nombre.");
    if (phone.length < 8 || phone.length > 15) return setError("Escribe un teléfono válido, solo números.");

    setSending(true);
    setError("");
    const { data, error: failure } = await browserClient().rpc("create_order", {
      p_name: name,
      p_phone: phone,
      p_notes: notes,
      p_items: items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
    });
    setSending(false);
    if (failure) {
      // P0001 = mensaje escrito por nosotros en la base de datos, apto para mostrarse.
      return setError(failure.code === "P0001" ? failure.message : "No se pudo enviar el pedido. Revisa tu conexión e inténtalo de nuevo.");
    }
    const order = data as PlacedOrder;
    const url = whatsappUrl(settings.whatsapp, orderMessage(order, { name, notes }, settings.currency));
    setSent({ number: order.number, url });
    clear();
    window.location.assign(url);
  }

  return (
    <dialog
      ref={dialog}
      aria-label="Carrito"
      onClose={() => { setOpen(false); setSent(null); setError(""); }}
      onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
      className="drawer m-0 ml-auto h-dvh max-h-none w-full max-w-md bg-chalk shadow-2xl sm:rounded-l-3xl"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between py-3 pl-5 pr-3">
          <h2 className="wide text-xl">Tu carrito</h2>
          <button onClick={() => setOpen(false)} aria-label="Cerrar carrito" className="grid h-11 w-11 place-items-center rounded-full transition-colors hover:bg-iron/8"><CloseIcon /></button>
        </div>

        {sent ? (
          <div className="p-5">
            <h3 className="text-xl font-bold">Pedido #{sent.number} registrado</h3>
            <p className="mt-2">Falta un paso: envía el mensaje que se abrió en WhatsApp para confirmarlo.</p>
            <a href={sent.url} className="btn btn-main mt-5 w-full">Abrir WhatsApp</a>
          </div>
        ) : items.length === 0 ? (
          <div className="p-5">
            <p>Aún no agregas productos.</p>
            <button onClick={() => setOpen(false)} className="btn btn-quiet mt-5">Ver el catálogo</button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto">
            <ul className="divide-y divide-knurl px-5">
              {items.map((item) => (
                <li key={item.variantId} className="fade-in flex gap-4 py-4">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-white">
                    {item.image && <img src={mediaUrl(item.image)} alt="" className="h-full w-full object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold leading-snug">{item.name}</p>
                    {item.label && <p className="text-steel">{item.label}</p>}
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="flex items-center rounded-full bg-white ring-1 ring-knurl">
                        <button className="h-11 w-11 text-xl" aria-label={`Quitar uno de ${item.name}`} onClick={() => setQuantity(item.variantId, item.quantity - 1)}>−</button>
                        <span className="tabular w-7 text-center font-bold">{item.quantity}</span>
                        <button className="h-11 w-11 text-xl disabled:opacity-30" aria-label={`Agregar uno de ${item.name}`} disabled={item.quantity >= Math.min(item.stock, 99)} onClick={() => setQuantity(item.variantId, item.quantity + 1)}>+</button>
                      </div>
                      <span className="tabular font-bold">{money(item.price * item.quantity, settings.currency)}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <form onSubmit={submit} className="space-y-4 rounded-t-3xl bg-white p-5">
              <p className="flex items-baseline justify-between">
                <span className="text-lg font-bold">Total</span>
                <span className="wide tabular text-2xl">{money(total, settings.currency)}</span>
              </p>
              <label className="block font-semibold">Nombre
                <input name="name" required maxLength={80} autoComplete="name" className="field mt-1 font-normal" />
              </label>
              <label className="block font-semibold">Teléfono
                <input name="phone" type="tel" required maxLength={20} autoComplete="tel" className="field mt-1 font-normal" />
              </label>
              <label className="block font-semibold">Dirección o comentarios (opcional)
                <textarea name="notes" maxLength={500} rows={2} className="field mt-1 font-normal" />
              </label>
              {error && <p role="alert" className="font-semibold text-plate-red">{error}</p>}
              {settings.whatsapp ? (
                <button disabled={sending} className="btn btn-main w-full">
                  {sending ? "Enviando pedido…" : "Enviar pedido por WhatsApp"}
                </button>
              ) : (
                <p className="font-semibold">La tienda aún no recibe pedidos. Vuelve pronto.</p>
              )}
              <p className="text-sm text-steel">El pago y la entrega se acuerdan por WhatsApp.</p>
            </form>
          </div>
        )}
      </div>
    </dialog>
  );
}
