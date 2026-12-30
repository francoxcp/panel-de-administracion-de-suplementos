import Link from "next/link";
import { RemoveSamples } from "@/components/admin/remove-samples";
import { money } from "@/lib/format";
import { requireAdmin } from "@/lib/supabase-server";
import type { Settings, Summary } from "@/lib/types";

const LOW = 3;

export default async function SummaryPage() {
  const supabase = await requireAdmin();
  const [summary, settings, low, count, sampleProducts, sampleOrders] = await Promise.all([
    supabase.rpc("store_summary"),
    supabase.from("store_settings").select("*").single(),
    supabase.from("product_variants").select("id, label, stock, product:products!inner(id, name)").lte("stock", LOW).eq("products.active", true).order("stock").limit(12),
    supabase.from("products").select("id", { count: "exact", head: true }),
    // De ejemplo son solo los que aún usan las fotos que vienen con el sitio.
    supabase.from("products").select("id, media:product_media!inner(path)").like("slug", "prueba-%").like("product_media.path", "/prueba/%"),
    supabase.from("orders").select("id").like("customer_name", "Cliente de prueba%").like("phone", "0000000%"),
  ]);
  if (summary.error || settings.error || low.error || sampleProducts.error || sampleOrders.error) throw new Error("No se pudo leer el resumen");
  const s = settings.data as Settings;
  const { sales, orders, pending, top } = summary.data as Summary;
  const samples = sampleProducts.data.length;

  const steps = [
    { done: Boolean(s.whatsapp), text: "Agrega tu número de WhatsApp", why: "Sin él, la tienda no recibe pedidos.", href: "/admin/ajustes" },
    { done: Boolean(s.sinpe_phone || s.bank_info), text: "Agrega tu SINPE Móvil o cuenta bancaria", why: "Por ahora solo se ofrece pago en efectivo.", href: "/admin/ajustes" },
    { done: !s.offers_delivery || s.shipping_cost > 0 || s.offers_pickup, text: "Revisa el costo de envío", why: "Hoy el envío aparece gratis.", href: "/admin/ajustes" },
    { done: (count.count ?? 0) > samples, text: "Agrega tu primer producto real", why: "Con su foto, precio y cantidad de piezas.", href: "/admin/productos/nuevo" },
  ].filter((step) => !step.done);

  return (
    <>
      <h1 className="wide text-3xl">Inicio</h1>

      {steps.length > 0 && (
        <section className="mt-6 rounded-2xl bg-plate-yellow p-5">
          <h2 className="text-lg font-bold">Para empezar a vender</h2>
          <ul className="mt-2 divide-y divide-iron/15">
            {steps.map((step) => (
              <li key={step.text}>
                <Link href={step.href} className="group block py-3">
                  <span className="font-semibold underline underline-offset-4">{step.text}</span>
                  <span className="block">{step.why}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-6 flex flex-wrap items-end justify-between gap-x-10 gap-y-5 rounded-2xl bg-white p-5" aria-label="Ventas">
        <div>
          <p className="text-steel">Vendido este mes</p>
          <p className="wide tabular text-3xl">{money(sales, s.currency)}</p>
          <p className="text-steel">{orders} {orders === 1 ? "pedido pagado" : "pedidos pagados"}</p>
        </div>
        <Link href="/admin/pedidos" className={`btn ${pending ? "btn-main" : "btn-quiet"}`}>
          {pending === 0 ? "Ver pedidos" : pending === 1 ? "Atender 1 pedido pendiente" : `Atender ${pending} pedidos pendientes`}
        </Link>
      </section>

      <div className="mt-8 grid gap-8 md:grid-cols-2">
        <section>
          <h2 className="text-xl font-bold">Por agotarse</h2>
          {low.data.length === 0 ? <p className="mt-2 text-steel">Todos tus productos tienen más de {LOW} piezas.</p> : (
            <ul className="mt-2 divide-y divide-knurl">
              {low.data.map((v) => {
                const product = v.product as unknown as { id: string; name: string };
                return (
                  <li key={v.id}>
                    <Link href={`/admin/productos/${product.id}`} className="flex min-h-12 items-center justify-between gap-4 py-2 hover:underline">
                      <span>{[product.name, v.label].filter(Boolean).join(", ")}</span>
                      <span className={`tabular shrink-0 font-semibold ${v.stock === 0 ? "text-plate-red" : ""}`}>{v.stock === 0 ? "Agotado" : v.stock === 1 ? "Queda 1" : `Quedan ${v.stock}`}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <section>
          <h2 className="text-xl font-bold">Lo más vendido este mes</h2>
          {top.length === 0 ? <p className="mt-2 text-steel">Aparecerá aquí cuando marques pedidos como pagados.</p> : (
            <ul className="mt-2 divide-y divide-knurl">
              {top.map((t) => (
                <li key={t.name} className="flex min-h-12 items-center justify-between gap-4 py-2">
                  <span>{t.name}</span><span className="tabular shrink-0 font-semibold">{t.quantity} {t.quantity === 1 ? "pieza" : "piezas"}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {samples + sampleOrders.data.length > 0 && <RemoveSamples products={sampleProducts.data.map((p) => p.id)} orders={sampleOrders.data.map((o) => o.id)} />}
    </>
  );
}
