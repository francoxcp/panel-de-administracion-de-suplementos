"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { refreshStore } from "@/app/admin/actions";
import { browserClient } from "@/lib/supabase-browser";

/** Quita los productos y pedidos de ejemplo. Recibe la lista exacta, así nunca toca los reales. */
export function RemoveSamples({ products, orders }: { products: string[]; orders: string[] }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setBusy(true);
    const supabase = browserClient();
    const first = orders.length ? await supabase.from("orders").delete().in("id", orders) : { error: null };
    const second = products.length && !first.error ? await supabase.from("products").delete().in("id", products) : { error: null };
    if (first.error || second.error) setError("No se pudieron borrar todos. Inténtalo de nuevo.");
    await refreshStore();
    router.refresh();
    setBusy(false);
  }

  return (
    <section className="mt-8 rounded-2xl bg-white p-5">
      <h2 className="text-lg font-bold">Hay datos de prueba en tu tienda</h2>
      <p className="mt-1 text-steel">
        {products.length} {products.length === 1 ? "producto" : "productos"} y {orders.length} {orders.length === 1 ? "pedido" : "pedidos"} de ejemplo. Bórralos antes de compartir la tienda. Lo que tú agregaste se conserva.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        {asking ? (
          <>
            <button disabled={busy} onClick={remove} className="btn btn-main">{busy ? "Borrando…" : "Sí, borrar los de prueba"}</button>
            <button disabled={busy} onClick={() => setAsking(false)} className="btn btn-quiet">Conservar</button>
          </>
        ) : <button onClick={() => setAsking(true)} className="btn btn-quiet">Borrar datos de prueba</button>}
      </div>
      {error && <p role="alert" className="mt-3 font-semibold text-plate-red">{error}</p>}
    </section>
  );
}
