import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RememberOrder } from "@/components/remember-order";
import { DELIVERIES, money, orderMessage, PAYMENTS, showPhone, whatsappUrl } from "@/lib/format";
import { getOrder, getSettings } from "@/lib/store";
import type { PlacedOrder, Settings } from "@/lib/types";

export const dynamic = "force-dynamic"; // cada cliente ve su pedido al día
export const metadata: Metadata = { title: "Tu pedido", robots: { index: false, follow: false } };

const HEADLINE = { pendiente: "Recibimos tu pedido", pagado: "Tu pago está confirmado", entregado: "Pedido entregado", cancelado: "Pedido cancelado" };
const STEPS = ["Recibido", "Pagado", "Entregado"];

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const [order, settings] = await Promise.all([getOrder(id), getSettings()]);
  if (!order) notFound();
  const { currency } = settings;
  const reached = { pendiente: 0, pagado: 1, entregado: 2, cancelado: -1 }[order.status];
  const link = `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/pedido/${order.id}`;

  return (
    <div className="mx-auto max-w-2xl px-4 pt-10 sm:px-6">
      <RememberOrder id={order.id} number={order.number} />
      <p className="text-steel">Pedido #{order.number}</p>
      <h1 className="wide mt-1 text-3xl sm:text-4xl">{HEADLINE[order.status]}</h1>

      {reached >= 0 && (
        <ol className="mt-7 grid grid-cols-3 gap-2">
          {STEPS.map((step, i) => (
            <li key={step} aria-current={i === reached ? "step" : undefined} className={i <= reached ? "font-semibold" : "text-steel"}>
              <span aria-hidden className={`mb-2 block h-2 rounded-full ${i <= reached ? "bg-plate-green" : "bg-knurl"}`} />{step}
            </li>
          ))}
        </ol>
      )}

      {order.status === "pendiente" && <NextStep order={order} settings={settings} link={link} />}

      <section aria-label="Detalle" className="mt-8 rounded-3xl bg-white p-5 sm:p-6">
        <ul className="tabular space-y-2">
          {order.items.map((i, k) => (
            <li key={k} className="flex justify-between gap-4"><span>{i.quantity} x {[i.name, i.label].filter(Boolean).join(", ")}</span><span>{money(i.price * i.quantity, currency)}</span></li>
          ))}
          {order.delivery === "envio" && <li className="flex justify-between gap-4"><span>Envío</span><span>{order.shipping ? money(order.shipping, currency) : "Gratis"}</span></li>}
        </ul>
        <p className="tabular mt-4 flex items-baseline justify-between border-t border-knurl pt-4"><span className="text-lg font-semibold">Total</span><span className="wide text-2xl">{money(order.total, currency)}</span></p>
        {order.delivery && <p className="mt-4"><b className="font-semibold">Entrega:</b> {DELIVERIES[order.delivery]}</p>}
        {order.delivery === "retiro" && <p className="whitespace-pre-line text-steel">{settings.pickup_address}</p>}
        {order.payment && <p><b className="font-semibold">Pago:</b> {PAYMENTS[order.payment]}</p>}
      </section>
      <p className="mt-5 text-steel">Guarda esta página para ver cómo va tu pedido. También la encuentras en tu carrito, en este dispositivo.</p>
      {order.status !== "pendiente" && settings.whatsapp && (
        <a href={whatsappUrl(settings.whatsapp, `Hola, tengo una duda sobre mi pedido #${order.number}.`)} className="btn btn-quiet mt-5">Preguntar por WhatsApp</a>
      )}
    </div>
  );
}

function NextStep({ order, settings, link }: { order: PlacedOrder; settings: Settings; link: string }) {
  const sinpe = order.payment === "sinpe" && settings.sinpe_phone;
  const bank = order.payment === "transferencia" && settings.bank_info;
  return (
    <section className="mt-8">
      {(sinpe || bank) && (
        <div className="mb-5">
          <h2 className="text-xl font-semibold">Paga {money(order.total, settings.currency)}</h2>
          {sinpe
            ? <p className="mt-2">SINPE Móvil al <b className="tabular text-xl">{showPhone(settings.sinpe_phone)}</b>{settings.sinpe_name && `, a nombre de ${settings.sinpe_name}`}. En el detalle escribe “Pedido {order.number}”.</p>
            : <p className="mt-2 whitespace-pre-line break-words">{settings.bank_info}</p>}
        </div>
      )}
      {settings.whatsapp && (
        <>
          <p>{sinpe || bank ? "Después envíanos el comprobante por WhatsApp para confirmar tu pedido." : "Escríbenos por WhatsApp para confirmar tu pedido y coordinar la entrega."}</p>
          <a href={whatsappUrl(settings.whatsapp, orderMessage(order, settings.currency, link))} className="btn btn-main mt-4 w-full text-lg sm:w-auto">{sinpe || bank ? "Enviar comprobante por WhatsApp" : "Confirmar por WhatsApp"}</a>
        </>
      )}
    </section>
  );
}
