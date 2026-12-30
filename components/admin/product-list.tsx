"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { refreshStore } from "@/app/admin/actions";
import { cover, leadVariant, mediaUrl, money, normalize } from "@/lib/format";
import { browserClient } from "@/lib/supabase-browser";
import type { Product } from "@/lib/types";

export function ProductList({ products, currency, needsWhatsapp }: { products: Product[]; currency: string; needsWhatsapp: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const shown = products.filter((p) => normalize(`${p.name} ${p.brand}`).includes(normalize(query.trim())));

  async function toggle(product: Product) {
    setBusy(product.id);
    setError("");
    const { error: failure } = await browserClient().from("products").update({ active: !product.active }).eq("id", product.id);
    if (failure) setError("No se pudo guardar el cambio. Inténtalo de nuevo.");
    else {
      await refreshStore();
      router.refresh();
    }
    setBusy(null);
  }

  return (
    <>
      {needsWhatsapp && (
        <p className="mb-6 rounded-2xl bg-plate-yellow px-4 py-3 font-semibold">
          Para recibir pedidos, <Link href="/admin/ajustes" className="underline underline-offset-4">agrega tu número de WhatsApp</Link>.
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="wide text-3xl">Productos</h1>
        <Link href="/admin/productos/nuevo" className="btn btn-main w-full sm:w-auto">Agregar producto</Link>
      </div>
      {products.length === 0 ? (
        <p className="mt-8">Aún no hay productos. Agrega el primero con su foto y precio.</p>
      ) : (
        <>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar producto" aria-label="Buscar producto" className="field mt-6" />
          {error && <p role="alert" className="mt-4 font-semibold text-plate-red">{error}</p>}
          <ul className="mt-5 space-y-2">
            {shown.map((p) => {
              const image = cover(p.media);
              const stock = p.variants.reduce((n, v) => n + v.stock, 0);
              const lead = leadVariant(p);
              return (
                <li key={p.id} className="flex items-center gap-3 rounded-2xl bg-white p-3 pr-4 transition-shadow duration-300 hover:shadow-[0_8px_28px_rgb(22_32_44/0.09)] sm:gap-4">
                  <Link href={`/admin/productos/${p.id}`} className="group flex min-w-0 flex-1 items-center gap-4">
                    <span className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-white">
                      {image && <img src={mediaUrl(image)} alt="" loading="lazy" className="h-full w-full object-cover" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block line-clamp-2 font-bold group-hover:underline">{p.name}</span>
                      <span className="tabular block text-steel">
                        {lead && money(lead.price, currency)}{", "}
                        <span className={stock === 0 ? "font-bold text-plate-red" : ""}>{stock === 0 ? "agotado" : `${stock} en existencia`}</span>
                      </span>
                    </span>
                  </Link>
                  <label className="flex min-h-11 shrink-0 items-center gap-2 text-sm font-semibold">
                    <input type="checkbox" className="switch" checked={p.active} disabled={busy === p.id} onChange={() => toggle(p)} aria-label={`Mostrar ${p.name} en la tienda`} />
                    <span className="w-14">{p.active ? "Visible" : "Oculto"}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          {shown.length === 0 && <p className="mt-6">Ningún producto se llama así.</p>}
        </>
      )}
    </>
  );
}
