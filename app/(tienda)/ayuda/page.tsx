import type { Metadata } from "next";
import { DELIVERIES, deliveriesOf, money, PAYMENTS, paymentsOf, whatsappUrl } from "@/lib/format";
import { getSettings } from "@/lib/store";

export const revalidate = 60;
export const metadata: Metadata = { title: "Entregas, pagos y cambios" };

export default async function HelpPage() {
  const s = await getSettings();
  const contact = s.whatsapp && <a className="font-semibold underline underline-offset-4" href={whatsappUrl(s.whatsapp, "Hola, tengo una consulta.")}>escríbenos por WhatsApp</a>;
  const h2 = "wide text-2xl";
  return (
    <div className="mx-auto max-w-2xl space-y-12 px-4 pt-10 leading-relaxed sm:px-6">
      <h1 className="wide text-3xl leading-tight sm:text-4xl">Entregas, pagos y cambios</h1>
      <section>
        <h2 className={h2}>Cómo comprar</h2>
        <p className="mt-3">Agrega productos al carrito, elige la entrega y la forma de pago, y haz tu pedido. No necesitas crear una cuenta. Al terminar recibes un enlace para ver cómo va.</p>
      </section>
      <section>
        <h2 className={h2}>Entregas</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5">
          {deliveriesOf(s).map((way) => (
            <li key={way} className="whitespace-pre-line">
              {DELIVERIES[way]}: {way === "retiro" ? s.pickup_address : !s.shipping_cost ? "gratis" : `${money(s.shipping_cost, s.currency)}${s.free_shipping_from ? `, gratis desde ${money(s.free_shipping_from, s.currency)}` : ""}`}
            </li>
          ))}
        </ul>
        {s.delivery_info && <p className="mt-3 whitespace-pre-line">{s.delivery_info}</p>}
      </section>
      <section>
        <h2 className={h2}>Pagos</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5">{paymentsOf(s).map((p) => <li key={p}>{PAYMENTS[p]}</li>)}</ul>
      </section>
      {s.returns_info && (
        <section>
          <h2 className={h2}>Cambios y devoluciones</h2>
          <p className="mt-3 whitespace-pre-line">{s.returns_info}</p>
        </section>
      )}
      <section id="privacidad" className="scroll-mt-24">
        <h2 className={h2}>Privacidad</h2>
        <p className="mt-3">Para atender tu pedido guardamos tu nombre, teléfono, dirección de entrega, comentarios y lo que compraste. Solo los usa {s.name} para preparar, cobrar y entregar el pedido.</p>
        <p className="mt-3">Esta página no usa cookies de publicidad ni de seguimiento. Tu carrito y los enlaces de tus pedidos se guardan en tu propio dispositivo. Para frenar pedidos falsos guardamos una huella cifrada de tu conexión, que se borra con los pedidos siguientes, pasada una hora.</p>
        <p className="mt-3">Los datos se guardan en Supabase y el sitio funciona en Vercel, dos servicios con servidores fuera de Costa Rica. Al tocar un botón de WhatsApp, sales a ese servicio y se aplican sus reglas.</p>
        <p className="mt-3">Para consultar, corregir o borrar tus datos, {contact || "contáctanos"}.</p>
      </section>
    </div>
  );
}
