"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { DELIVERIES, deliveriesOf, digits, mediaUrl, money, PAYMENTS, paymentsOf, shippingFor } from "@/lib/format";
import { browserClient } from "@/lib/supabase-browser";
import type { Delivery, Payment, Settings } from "@/lib/types";
import { useCart } from "./cart";

const option = "flex cursor-pointer items-start gap-3 rounded-2xl bg-white p-4 ring-1 ring-knurl transition duration-300 hover:ring-steel has-checked:ring-2 has-checked:ring-iron has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-plate-blue";

export function Checkout({ settings }: { settings: Settings }) {
  const router = useRouter();
  const { items, total: subtotal, clear, sync, ready } = useCart();
  const ways = deliveriesOf(settings);
  const payments = paymentsOf(settings);
  const [delivery, setDelivery] = useState<Delivery>(ways[0]);
  const [payment, setPayment] = useState<Payment>(payments[0]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  // El mismo número en cada reintento: si la señal falla, no se duplica el pedido.
  const orderId = useRef("");
  const { currency } = settings;
  const shipping = shippingFor(settings, delivery, subtotal);
  const missing = delivery === "envio" && shipping > 0 && settings.free_shipping_from ? settings.free_shipping_from - subtotal : 0;

  useEffect(() => { if (ready) void sync(); }, [ready, sync]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (field: string) => String(form.get(field) ?? "").trim();
    const phone = digits(text("phone"));
    if (!text("name")) return setError("Escribe tu nombre.");
    if (phone.length < 8 || phone.length > 15) return setError("Escribe un teléfono de 8 dígitos.");
    if (delivery === "envio" && text("address").length < 5) return setError("Escribe la dirección de entrega.");

    setSending(true);
    setError("");
    orderId.current ||= crypto.randomUUID();
    const { data: id, error: failure } = await browserClient().rpc("place_order", {
      p: {
        id: orderId.current, name: text("name"), phone, notes: text("notes"), delivery, address: text("address"), payment,
        total: subtotal + shipping, items: items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
      },
    });
    if (failure) {
      setSending(false);
      // P0001 = mensaje escrito por nosotros en la base de datos, apto para mostrarse.
      if (failure.code !== "P0001") return setError("No se pudo enviar el pedido. Revisa tu conexión y vuelve a intentarlo; no se duplicará.");
      setError(failure.message);
      await sync();
      router.refresh(); // por si cambiaron las entregas o los pagos
      return;
    }
    router.push(`/pedido/${id}`);
    clear();
  }

  if (!ready || sending && !items.length) return <p className="py-16 text-steel" role="status">{sending ? "Abriendo tu pedido…" : "Cargando tu carrito…"}</p>;
  if (!items.length) return (
    <div className="py-10">
      <p>Tu carrito está vacío.</p>
      <Link href="/" className="btn btn-main mt-5">Ver catálogo</Link>
    </div>
  );

  return (
    <form onSubmit={submit} className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14">
      <div className="space-y-10">
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Tus datos</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block font-semibold">Nombre
              <input name="name" required maxLength={80} autoComplete="name" className="field mt-1 font-normal" />
            </label>
            <label className="block font-semibold">Teléfono
              <input name="phone" type="tel" required maxLength={20} autoComplete="tel" className="field mt-1 font-normal" />
            </label>
          </div>
        </section>

        <fieldset>
          <legend className="text-xl font-semibold">Entrega</legend>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {ways.map((way) => (
              <label key={way} className={option}>
                <input type="radio" name="delivery" checked={way === delivery} onChange={() => setDelivery(way)} className="mt-1 h-4 w-4 accent-iron" />
                <span>
                  <span className="block font-semibold">{DELIVERIES[way]}</span>
                  <span className="block whitespace-pre-line text-steel">
                    {way === "retiro" ? settings.pickup_address : shippingFor(settings, "envio", subtotal) ? money(settings.shipping_cost, currency) : "Gratis"}
                  </span>
                </span>
              </label>
            ))}
          </div>
          {delivery === "envio" && (
            <label className="fade-in mt-4 block font-semibold">Dirección de entrega
              <textarea name="address" required minLength={5} maxLength={300} rows={2} autoComplete="street-address" placeholder="Provincia, cantón, distrito y señas" className="field mt-1 font-normal" />
            </label>
          )}
        </fieldset>

        <fieldset>
          <legend className="text-xl font-semibold">Forma de pago</legend>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {payments.map((way) => (
              <label key={way} className={option}>
                <input type="radio" name="payment" checked={way === payment} onChange={() => setPayment(way)} className="mt-1 h-4 w-4 accent-iron" />
                <span>
                  <span className="block font-semibold">{PAYMENTS[way]}</span>
                  <span className="block text-steel">{way === "efectivo" ? "Pagas al recibir." : "Te damos los datos al confirmar."}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="block font-semibold">Comentarios (opcional)
          <textarea name="notes" maxLength={500} rows={2} className="field mt-1 font-normal" />
        </label>
      </div>

      <section aria-label="Resumen" className="rounded-3xl bg-white p-5 sm:p-6 lg:sticky lg:top-24">
        <ul className="space-y-4">
          {items.map((i) => (
            <li key={i.variantId} className="flex items-center gap-4">
              <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-chalk">{i.image && <img src={mediaUrl(i.image)} alt="" className="h-full w-full object-cover" />}</span>
              <span className="min-w-0 flex-1 leading-snug">{i.quantity} x {[i.name, i.label].filter(Boolean).join(", ")}</span>
              <span className="tabular">{money(i.price * i.quantity, currency)}</span>
            </li>
          ))}
        </ul>
        <dl className="tabular mt-5 space-y-1 border-t border-knurl pt-4">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(subtotal, currency)}</dd></div>
          {delivery === "envio" && <div className="flex justify-between"><dt>Envío</dt><dd>{shipping ? money(shipping, currency) : "Gratis"}</dd></div>}
          <div className="flex items-baseline justify-between pt-2"><dt className="text-lg font-semibold">Total</dt><dd className="wide text-2xl">{money(subtotal + shipping, currency)}</dd></div>
        </dl>
        {missing > 0 && <p className="mt-3 rounded-xl bg-chalk px-4 py-3">Agrega {money(missing, currency)} más y el envío es gratis.</p>}
        {error && <p role="alert" className="mt-4 font-semibold text-plate-red">{error}</p>}
        {settings.whatsapp ? (
          <button disabled={sending} className="btn btn-main mt-5 w-full text-lg">{sending ? "Enviando pedido…" : "Hacer pedido"}</button>
        ) : <p className="mt-5 font-semibold">La tienda aún no recibe pedidos. Vuelve pronto.</p>}
        <p className="mt-3 text-sm text-steel">Usamos tus datos solo para atender este pedido. <Link href="/ayuda#privacidad" className="underline underline-offset-4">Privacidad</Link></p>
      </section>
    </form>
  );
}
