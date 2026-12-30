import type { Media, PlacedOrder, Product } from "./types";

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

export function orderMessage(order: PlacedOrder, customer: { name: string; notes: string }, currency: string) {
  const lines = order.items.map(
    (i) => `• ${i.quantity} x ${[i.name, i.label].filter(Boolean).join(", ")}: ${money(i.price * i.quantity, currency)}`,
  );
  return [
    `Hola, soy ${customer.name}. Quiero hacer el pedido #${order.number}:`,
    "",
    ...lines,
    "",
    `*Total: ${money(order.total, currency)}*`,
    ...(customer.notes ? ["", `Nota: ${customer.notes}`] : []),
  ].join("\n");
}
