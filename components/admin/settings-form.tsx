"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { refreshStore } from "@/app/admin/actions";
import { digits } from "@/lib/format";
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
    if (whatsapp && (whatsapp.length < 10 || whatsapp.length > 15)) return fail("Escribe el WhatsApp con código de país, por ejemplo 52 55 1234 5678.");
    if (new Set(named.map((r) => r.name.toLowerCase())).size < named.length) return fail("Hay dos categorías con el mismo nombre.");

    setBusy(true);
    setMessage(null);
    const supabase = browserClient();
    const removed = categories.filter((c) => !named.some((r) => r.id === c.id)).map((c) => c.id);
    const steps = [
      () => supabase.from("store_settings").update({
        name: String(form.get("name")).trim(), tagline: String(form.get("tagline")).trim(), whatsapp,
        currency: String(form.get("currency")), delivery_info: String(form.get("delivery_info")).trim(),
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
            <input name="whatsapp" type="tel" defaultValue={settings.whatsapp} placeholder="52 55 1234 5678" className="field mt-1 font-normal" />
          </label>
          <label className="block font-semibold">Moneda
            <select name="currency" defaultValue={settings.currency} className="field mt-1 font-normal">
              {Object.entries(CURRENCIES).map(([code, name]) => <option key={code} value={code}>{name} ({code})</option>)}
            </select>
          </label>
        </div>
        <label className="block font-semibold">Entregas y formas de pago
          <textarea name="delivery_info" rows={3} maxLength={400} defaultValue={settings.delivery_info} placeholder="Zonas de entrega, horarios y cómo se paga." className="field mt-1 font-normal" />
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

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <button disabled={busy} className="btn btn-main">{busy ? "Guardando…" : "Guardar ajustes"}</button>
        {message && <p role={message.ok ? "status" : "alert"} className={`font-semibold ${message.ok ? "text-plate-green" : "text-plate-red"}`}>{message.text}</p>}
      </div>
    </form>
  );
}
