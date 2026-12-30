import { describe, expect, it } from "vitest";
import { customerWhatsapp, deliveriesOf, paymentsOf, shippingFor, showPhone, cover, leadVariant, mediaUrl, money, normalize, orderMessage, parsePrice, slugify, whatsappUrl } from "@/lib/format";
import type { PlacedOrder, Product, Settings } from "@/lib/types";
import { MAX_BYTES, planVideo } from "@/lib/video-plan";

const MB = 1024 * 1024;

describe("planVideo", () => {
  it("conserva intacto un video H.264 1080p de peso razonable", () => {
    expect(planVideo({ width: 1080, height: 1920, seconds: 30, bytes: 25 * MB, codec: "avc" })).toEqual({ copy: true });
  });
  it("reduce un 4K vertical a 1080p sin deformarlo", () => {
    expect(planVideo({ width: 2160, height: 3840, seconds: 20, bytes: 120 * MB, codec: "avc" })).toEqual({
      copy: false, width: 1080, height: 1920, bitrate: 7_000_000,
    });
  });
  it("convierte HEVC aunque sea ligero, porque no todos los navegadores lo abren", () => {
    expect(planVideo({ width: 1920, height: 1080, seconds: 20, bytes: 10 * MB, codec: "hevc" }).copy).toBe(false);
  });
  it("no agranda videos pequeños y usa medidas pares", () => {
    expect(planVideo({ width: 641, height: 361, seconds: 5, bytes: 9 * MB, codec: "vp9" })).toMatchObject({ width: 642, height: 362 });
  });
  it("con 90 segundos sigue cabiendo en el límite", () => {
    const plan = planVideo({ width: 3840, height: 2160, seconds: 90, bytes: 500 * MB, codec: "hevc" });
    if (plan.copy) throw new Error("debía convertirse");
    expect(((plan.bitrate + 192_000) * 90) / 8).toBeLessThan(MAX_BYTES);
    expect(plan.bitrate).toBeGreaterThan(3_000_000);
  });
});

describe("formato", () => {
  it("escribe precios sin centavos cuando son enteros", () => {
    expect(money(1250, "MXN")).toBe("$1,250");
    expect(money(99.5, "MXN")).toBe("$99.50");
  });
  it("entiende los precios como se escriben en Costa Rica", () => {
    for (const text of ["15000", "15.000", "15,000", "15 000", "₡15.000", "15.000,00"]) expect(parsePrice(text)).toBe(15000);
    expect(parsePrice("1.250.000")).toBe(1250000);
    expect(parsePrice("99.5")).toBe(99.5);
    expect(parsePrice("1,250.75")).toBe(1250.75);
    for (const text of ["", "abc", "1.2.3", "-5", "15.0000"]) expect(parsePrice(text)).toBeNaN();
    expect(money(15000, "CRC")).toBe("₡15,000");
  });
  it("ignora acentos al buscar", () => expect(normalize("Proteína")).toBe("proteina"));
  it("crea direcciones únicas y legibles", () => {
    expect(slugify("Creatina Ñandú 300 g", "abcdef12-0")).toBe("creatina-nandu-300-g-abcdef");
    expect(slugify("★★", "abcdef12-0")).toBe("producto-abcdef");
  });
  it("arma el mensaje de WhatsApp con el total", () => {
    const order: PlacedOrder = {
      id: "x", number: 1001, name: "Ana", status: "pendiente", delivery: "envio", payment: "sinpe", shipping: 100, created_at: "", total: 1400,
      items: [{ name: "Creatina", label: "300 g", price: 400, quantity: 2 }, { name: "Straps", label: "", price: 500, quantity: 1 }],
    };
    const text = orderMessage(order, "MXN", "https://tienda.test/pedido/x");
    expect(text).toContain("pedido #1001");
    expect(text).toContain("• 2 x Creatina, 300 g: $800");
    expect(text).toContain("• 1 x Straps: $500");
    expect(text).toContain("*Total: $1,400*");
    expect(text).toContain("• Envío: $100");
    expect(text).toContain("Pago: SINPE Móvil");
    expect(text).toContain("https://tienda.test/pedido/x");
    expect(whatsappUrl("+52 55 1234 5678", "a & b")).toBe("https://wa.me/525512345678?text=a%20%26%20b");
  });
});

describe("catálogo", () => {
  const variant = (price: number, stock: number) => ({ id: `${price}`, label: "", price, stock, compare_at_price: null, position: 0 });
  it("muestra el precio más bajo que sí tiene existencias", () => {
    expect(leadVariant({ variants: [variant(300, 2), variant(100, 0), variant(200, 1)] } as Product).price).toBe(200);
    expect(leadVariant({ variants: [variant(300, 0), variant(100, 0)] } as Product).price).toBe(100);
  });
  it("distingue los archivos del almacén de los de prueba", () => {
    expect(mediaUrl("/prueba/a.webp")).toBe("/prueba/a.webp");
    expect(mediaUrl("abc/a.webp")).toContain("/storage/v1/object/public/media/abc/a.webp");
  });
  it("no usa el archivo de video como imagen", () => {
    const base = { id: "1", width: 0, height: 0, bytes: 0, position: 0 };
    expect(cover([{ ...base, kind: "video", path: "a.mp4", thumb_path: null }])).toBeNull();
    expect(cover([{ ...base, kind: "video", path: "a.mp4", thumb_path: "a.webp" }])).toBe("a.webp");
  });
});

describe("entrega y pago", () => {
  const s = { offers_delivery: true, offers_pickup: false, shipping_cost: 2500, free_shipping_from: 40000, sinpe_phone: "88887777", bank_info: "", accepts_cash: false } as Settings;
  it("cobra el envío hasta el monto gratis, y nunca al retirar", () => {
    expect(shippingFor(s, "envio", 39999)).toBe(2500);
    expect(shippingFor(s, "envio", 40000)).toBe(0);
    expect(shippingFor({ ...s, free_shipping_from: null }, "envio", 90000)).toBe(2500);
    expect(shippingFor(s, "retiro", 100)).toBe(0);
  });
  it("ofrece solo lo que la tienda configuró", () => {
    expect(paymentsOf(s)).toEqual(["sinpe"]);
    expect(deliveriesOf(s)).toEqual(["envio"]);
  });
  it("completa el código de país del cliente y muestra el número legible", () => {
    expect(customerWhatsapp("88887777", "50660001111")).toBe("50688887777");
    expect(customerWhatsapp("15551234567", "50660001111")).toBe("15551234567");
    expect(showPhone("50688887777")).toBe("8888 7777");
  });
});
