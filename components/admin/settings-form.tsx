"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { refreshStore } from "@/app/admin/actions";
import { digits, parsePrice } from "@/lib/format";
import { browserClient } from "@/lib/supabase-browser";
import type { Category, Settings } from "@/lib/types";

const CURRENCIES = {
  MXN: "Peso mexicano", USD: "Dólar", HNL: "Lempira", GTQ: "Quetzal", CRC: "Colón costarricense", NIO: "Córdoba",
  DOP: "Peso dominicano", COP: "Peso colombiano", PEN: "Sol", CLP: "Peso chileno", ARS: "Peso argentino",
  BOB: "Boliviano", PYG: "Guaraní", UYU: "Peso uruguayo", VES: "Bolívar", EUR: "Euro",
};

type Row = { id: string; name: string };

export function SettingsForm({ settings, categories }: { settings: Settings; categories: Category[] }) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(categories.map(({ id, name }) => ({ id, name })));
  const [delivery, setDelivery] = useState(settings.offers_delivery);
  const [pickup, setPickup] = useState(settings.offers_pickup);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  function move(index: number, by: number) {
    setRows((list) => {
      const next = [...list];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const whatsapp = digits(String(form.get("whatsapp")));
    const named = rows.map((r) => ({ ...r, name: r.name.trim() })).filter((r) => r.name);
    const fail = (text: string) => setMessage({ ok: false, text });
    if (whatsapp && (whatsapp.length < 10 || whatsapp.length > 15)) return fail("Escribe el WhatsApp con código de país, por ejemplo 506 8888 7777.");
    const text = (field: string) => String(form.get(field) ?? "").trim();
    const shipping = delivery && text("shipping_cost") ? parsePrice(text("shipping_cost")) : 0;
    const freeFrom = delivery && text("free_shipping_from") ? parsePrice(text("free_shipping_from")) : null;
    const sinpe = digits(text("sinpe_phone"));
    const cash = form.get("accepts_cash") === "on";
    if (!delivery && !pickup) return fail("Activa al menos una forma de entrega.");
    if (Number.isNaN(shipping)) return fail("Escribe el costo de envío solo con números.");
    if (freeFrom !== null && !(freeFrom > 0)) return fail("Escribe desde qué monto es gratis el envío, o déjalo vacío.");
    if (pickup && !text("pickup_address")) return fail("Escribe dónde se retiran los pedidos.");
    if (sinpe && sinpe.length < 8) return fail("El número de SINPE Móvil debe tener 8 dígitos.");
    if (!sinpe && !text("bank_info") && !cash) return fail("Activa al menos una forma de pago.");
    if (new Set(named.map((r) => r.name.toLowerCase())).size < named.length) return fail("Hay dos categorías con el mismo nombre.");

    setBusy(true);
    setMessage(null);
    const supabase = browserClient();
    const removed = categories.filter((c) => !named.some((r) => r.id === c.id)).map((c) => c.id);
    const steps = [
      () => supabase.from("store_settings").update({
        name: String(form.get("name")).trim(), tagline: String(form.get("tagline")).trim(), whatsapp,
        currency: String(form.get("currency")), delivery_info: text("delivery_info"), returns_info: text("returns_info"),
        offers_delivery: delivery, shipping_cost: shipping, free_shipping_from: freeFrom,
        offers_pickup: pickup, pickup_address: pickup ? text("pickup_address") : settings.pickup_address,
        sinpe_phone: sinpe, sinpe_name: text("sinpe_name"), bank_info: text("bank_info"), accepts_cash: cash,
      }).eq("id", true),
      ...(removed.length ? [() => supabase.from("categories").delete().in("id", removed)] : []),
      ...(named.length ? [() => supabase.from("categories").upsert(named.map((r, position) => ({ ...r, position })))] : []),
    ];
    for (const step of steps) {
      const { error } = await step();
      if (error) {
        setBusy(false);
        return fail("No se pudieron guardar todos los ajustes. Inténtalo de nuevo.");
      }
    }
    setRows(named);
    await refreshStore();
    router.refresh();
    setBusy(false);
    setMessage({ ok: true, text: "Ajustes guardados" });
  }

  return (
    <form onSubmit={submit} className="max-w-2xl">
      <h1 className="wide text-3xl">Ajustes</h1>
      <div className="mt-8 space-y-4">
        <label className="block font-semibold">Nombre de la tienda
          <input name="name" required maxLength={60} defaultValue={settings.name} className="field mt-1 font-normal" />
        </label>
        <label className="block font-semibold">Frase de la portada
          <input name="tagline" required maxLength={120} defaultValue={settings.tagline} className="field mt-1 font-normal" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block font-semibold">WhatsApp con código de país
            <input name="whatsapp" type="tel" defaultValue={settings.whatsapp} placeholder="506 8888 7777" className="field mt-1 font-normal" />
          </label>
          <label className="block font-semibold">Moneda
            <select name="currency" defaultValue={settings.currency} className="field mt-1 font-normal">
              {Object.entries(CURRENCIES).map(([code, name]) => <option key={code} value={code}>{name} ({code})</option>)}
            </select>
          </label>
        </div>
      </div>

      <h2 className="mt-10 text-xl font-bold">Entregas</h2>
      <div className="mt-3 space-y-4">
        <label className="flex min-h-11 items-center gap-3 font-semibold">
          <input type="checkbox" checked={delivery} onChange={(e) => setDelivery(e.target.checked)} className="switch" /> Envío a domicilio
        </label>
        {delivery && (
          <div className="fade-in grid gap-4 sm:grid-cols-2">
            <label className="block font-semibold">Costo de envío
              <input name="shipping_cost" inputMode="decimal" defaultValue={settings.shipping_cost || ""} placeholder="0" className="field tabular mt-1 font-normal" />
            </label>
            <label className="block font-semibold">Gratis desde (opcional)
              <input name="free_shipping_from" inputMode="decimal" defaultValue={settings.free_shipping_from ?? ""} className="field tabular mt-1 font-normal" />
            </label>
          </div>
        )}
        <label className="flex min-h-11 items-center gap-3 font-semibold">
          <input type="checkbox" checked={pickup} onChange={(e) => setPickup(e.target.checked)} className="switch" /> Retiro en el local
        </label>
        {pickup && (
          <label className="fade-in block font-semibold">Dirección y horario para retirar
            <textarea name="pickup_address" rows={2} maxLength={300} defaultValue={settings.pickup_address} className="field mt-1 font-normal" />
          </label>
        )}
        <label className="block font-semibold">Información de entregas (opcional)
          <textarea name="delivery_info" rows={3} maxLength={400} defaultValue={settings.delivery_info} placeholder="Zonas, días y tiempos de entrega." className="field mt-1 font-normal" />
        </label>
      </div>

      <h2 className="mt-10 text-xl font-bold">Formas de pago</h2>
      <p className="mt-1 text-steel">El cliente ve estos datos al terminar su pedido. Lo que dejes vacío no se ofrece.</p>
      <div className="mt-4 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block font-semibold">Número de SINPE Móvil
            <input name="sinpe_phone" type="tel" defaultValue={settings.sinpe_phone} placeholder="8888 7777" className="field mt-1 font-normal" />
          </label>
          <label className="block font-semibold">A nombre de
            <input name="sinpe_name" maxLength={80} defaultValue={settings.sinpe_name} className="field mt-1 font-normal" />
          </label>
        </div>
        <label className="block font-semibold">Datos para transferencia
          <textarea name="bank_info" rows={3} maxLength={400} defaultValue={settings.bank_info} placeholder="Banco, cuenta IBAN, nombre y cédula." className="field mt-1 font-normal" />
        </label>
        <label className="flex min-h-11 items-center gap-3 font-semibold">
          <input name="accepts_cash" type="checkbox" defaultChecked={settings.accepts_cash} className="switch" /> Efectivo al recibir
        </label>
        <label className="block font-semibold">Cambios y devoluciones (opcional)
          <textarea name="returns_info" rows={3} maxLength={1000} defaultValue={settings.returns_info} placeholder="En qué casos aceptas cambios y en cuántos días." className="field mt-1 font-normal" />
        </label>
      </div>

      <h2 className="mt-10 text-xl font-bold">Categorías</h2>
      <p className="mt-1 text-steel">Aparecen en este orden en la portada. Si quitas una, sus productos quedan sin categoría.</p>
      <ul className="mt-4 space-y-2">
        {rows.map((r, i) => (
          <li key={r.id} className="flex items-center gap-1">
            <input value={r.name} maxLength={40} aria-label={`Categoría ${i + 1}`} onChange={(e) => setRows((list) => list.map((x) => (x.id === r.id ? { ...x, name: e.target.value } : x)))} className="field" />
            <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Subir ${r.name}`} className="h-11 w-10 shrink-0 text-xl font-bold disabled:opacity-25">↑</button>
            <button type="button" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label={`Bajar ${r.name}`} className="h-11 w-10 shrink-0 text-xl font-bold disabled:opacity-25">↓</button>
            <button type="button" onClick={() => setRows((list) => list.filter((x) => x.id !== r.id))} aria-label={`Quitar ${r.name}`} className="min-h-11 px-2 font-semibold text-plate-red underline underline-offset-4">Quitar</button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setRows((list) => [...list, { id: crypto.randomUUID(), name: "" }])} className="btn btn-quiet mt-3">Agregar categoría</button>

      <div className="sticky bottom-0 z-10 -mx-4 mt-8 flex flex-wrap items-center gap-4 bg-chalk/95 px-4 py-3 backdrop-blur">
        <button disabled={busy} className="btn btn-main">{busy ? "Guardando…" : "Guardar ajustes"}</button>
        {message && <p role={message.ok ? "status" : "alert"} className={`font-semibold ${message.ok ? "text-plate-green" : "text-plate-red"}`}>{message.text}</p>}
      </div>
    </form>
  );
}
