import type { Delivery, Media, Order, Payment, PlacedOrder, Product, Settings } from "./types";

export function money(amount: number, currency: string) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: Number.isInteger(Number(amount)) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** Lee un precio escrito a mano: 15000, 15.000, 15,000, 15 000, ₡15.000,50 o 99.5. Devuelve NaN si no se entiende. */
export function parsePrice(text: string) {
  const clean = text.replace(/[\s₡$€]/g, "");
  if (!/^\d[\d.,]*$/.test(clean)) return NaN;
  // Un punto o coma final con una o dos cifras son los céntimos; los demás separan miles.
  const [, whole, cents = ""] = clean.match(/^(.*?)(?:[.,](\d{1,2}))?$/)!;
  if (!/^(\d+|\d{1,3}([.,]\d{3})+)$/.test(whole)) return NaN;
  return Number(`${whole.replace(/[.,]/g, "")}.${cents || 0}`);
}

export function fileSize(bytes: number) {
  const mb = bytes / 1024 / 1024;
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function normalize(text: string) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function slugify(name: string, id: string) {
  const base = normalize(name).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return `${base || "producto"}-${id.slice(0, 6)}`;
}

export const digits = (phone: string) => phone.replace(/\D/g, "");

export function mediaUrl(path: string) {
  if (path.startsWith("/")) return path; // datos de prueba: vienen con el sitio, en public/prueba
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/media/${path}`;
}

/** La imagen que representa al producto en listas: la primera foto o la portada del primer video. */
export function cover(media: Media[]) {
  const item = media[0];
  if (!item) return null;
  return item.thumb_path ?? (item.kind === "image" ? item.path : null);
}

/** Variante que se muestra en listas: la más barata con existencias, o la más barata. */
export function leadVariant(product: Product) {
  const byPrice = [...product.variants].sort((a, b) => a.price - b.price);
  return byPrice.find((v) => v.stock > 0) ?? byPrice[0];
}

export function whatsappUrl(phone: string, text: string) {
  return `https://wa.me/${digits(phone)}?text=${encodeURIComponent(text)}`;
}

export const PAYMENTS: Record<Payment, string> = { sinpe: "SINPE Móvil", transferencia: "Transferencia bancaria", efectivo: "Efectivo" };
export const DELIVERIES: Record<Delivery, string> = { envio: "Envío a domicilio", retiro: "Retiro en el local" };

export function paymentsOf(s: Settings) {
  return [s.sinpe_phone && "sinpe", s.bank_info && "transferencia", s.accepts_cash && "efectivo"].filter(Boolean) as Payment[];
}
export function deliveriesOf(s: Settings) {
  return [s.offers_delivery && "envio", s.offers_pickup && "retiro"].filter(Boolean) as Delivery[];
}

/** Costo de envío. La base de datos hace el mismo cálculo y rechaza el pedido si no coincide. */
export function shippingFor(s: Settings, delivery: Delivery, subtotal: number) {
  if (delivery !== "envio" || (s.free_shipping_from !== null && subtotal >= s.free_shipping_from)) return 0;
  return s.shipping_cost;
}

/** Teléfono 50688887777 o 88887777 como 8888 7777; otros largos quedan igual. */
export const showPhone = (phone: string) => phone.replace(/^(506)?(\d{4})(\d{4})$/, "$2 $3");

/** Número del cliente listo para WhatsApp: si lo escribió sin código de país, usa el de la tienda. */
export function customerWhatsapp(phone: string, store: string) {
  return phone.length <= 8 && store.length > 8 ? store.slice(0, store.length - 8) + phone : phone;
}

const itemLines = (order: PlacedOrder, currency: string) =>
  order.items.map((i) => `• ${i.quantity} x ${[i.name, i.label].filter(Boolean).join(", ")}: ${money(i.price * i.quantity, currency)}`);

/** Mensaje del cliente a la tienda. */
export function orderMessage(order: PlacedOrder, currency: string, link: string) {
  return [
    `Hola, soy ${order.name}. Hice el pedido #${order.number}:`,
    "",
    ...itemLines(order, currency),
    ...(order.shipping ? [`• Envío: ${money(order.shipping, currency)}`] : []),
    "",
    `*Total: ${money(order.total, currency)}*`,
    ...(order.delivery ? [DELIVERIES[order.delivery]] : []),
    ...(order.payment ? [`Pago: ${PAYMENTS[order.payment]}`] : []),
    "",
    link,
  ].join("\n");
}

/** Mensaje de la tienda al cliente, según cómo va su pedido. */
export function statusMessage(order: Pick<Order, "number" | "customer_name" | "status" | "delivery">, store: string, link: string) {
  const news = {
    pendiente: "Recibimos tu pedido.",
    pagado: order.delivery === "retiro" ? "Confirmamos tu pago. Ya puedes pasar por tu pedido." : "Confirmamos tu pago y estamos preparando tu pedido.",
    entregado: "Tu pedido fue entregado. ¡Gracias por tu compra!",
    cancelado: "Tu pedido fue cancelado.",
  }[order.status];
  return `Hola, ${order.customer_name}. Te escribimos de ${store} por tu pedido #${order.number}. ${news}\n\n${link}`;
}
