// Requiere Supabase local (npx supabase start). Se omite si no está encendido.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

try { process.loadEnvFile(".env.local"); } catch { /* sin configuración local */ }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
const secret = process.env.SUPABASE_SECRET_KEY ?? "";
// Nunca corre contra la tienda real.
const local = url.includes("127.0.0.1");
const connect = (key: string) => createClient(url, key, { auth: { persistSession: false } });

describe.skipIf(!local)("base de datos", () => {
  let service: SupabaseClient, admin: SupabaseClient, stranger: SupabaseClient, anon: SupabaseClient;
  const users: string[] = [];
  const product = randomUUID();
  const variant = randomUUID();
  const phone = String(Date.now()).slice(-10);

  const payload = (over = {}, v = {}) => ({
    id: product, slug: `prueba-${product}`, name: "Prueba", brand: "", description: "", category_id: null, active: true, featured: false,
    variants: [{ id: variant, label: "300 g", price: 400, compare_at_price: null, stock: 5, ...v }], media: [], ...over,
  });
  let settings: Record<string, unknown>;
  // Cada pedido viene de otra conexión, salvo en la prueba del límite por conexión.
  const from = (ip: string) => createClient(url, publicKey, { auth: { persistSession: false }, global: { headers: { "x-forwarded-for": ip, "cf-connecting-ip": ip } } });
  const order = (quantity: number, over: Record<string, unknown> = {}, client = from(randomUUID())) =>
    client.rpc("place_order", { p: {
      id: randomUUID(), name: "Ana", phone, notes: "", delivery: "envio", address: "San José, Barrio Escalante", payment: "efectivo",
      total: 400 * quantity + 2000, items: [{ variant_id: variant, quantity, price: 1 }], ...over,
    } });
  const stock = async () => (await admin.from("product_variants").select("stock").eq("id", variant).single()).data!.stock;

  beforeAll(async () => {
    service = connect(secret); admin = connect(publicKey); stranger = connect(publicKey); anon = connect(publicKey);
    for (const [client, isAdmin] of [[admin, true], [stranger, false]] as const) {
      const email = `${randomUUID()}@prueba.test`;
      const { data, error } = await service.auth.admin.createUser({ email, password: "prueba-123456", email_confirm: true });
      if (error) throw error;
      users.push(data.user.id);
      if (isAdmin) await service.from("admins").insert({ user_id: data.user.id }).throwOnError();
      const login = await client.auth.signInWithPassword({ email, password: "prueba-123456" });
      if (login.error) throw login.error;
    }
    settings = (await service.from("store_settings").select("*").single()).data ?? (await admin.from("store_settings").select("*").single()).data!;
    await admin.from("store_settings").update({
      offers_delivery: true, shipping_cost: 2000, free_shipping_from: 1500, offers_pickup: false, accepts_cash: true, sinpe_phone: "", bank_info: "",
    }).eq("id", true).throwOnError();
  });
  afterAll(async () => {
    const { id: _, ...original } = settings;
    await admin.from("store_settings").update(original).eq("id", true);
    await admin.from("orders").delete().like("phone", `%${phone}`);
    await admin.from("products").delete().eq("id", product);
    for (const id of users) await service.auth.admin.deleteUser(id);
  });

  it("solo el administrador guarda productos", async () => {
    expect((await anon.rpc("save_product", { p: payload() })).error).not.toBeNull();
    expect((await stranger.rpc("save_product", { p: payload() })).error?.code).toBe("42501");
    expect((await admin.rpc("save_product", { p: payload() })).error).toBeNull();
  });

  it("un extraño no puede cambiar precios, volverse administrador ni ver pedidos", async () => {
    for (const client of [anon, stranger]) {
      await client.from("product_variants").update({ price: 1 }).eq("id", variant);
      await client.from("store_settings").update({ whatsapp: "999" }).eq("id", true);
      expect((await client.from("admins").insert({ user_id: users[1] })).error).not.toBeNull();
      expect((await client.from("orders").select("*")).data ?? []).toEqual([]);
      expect((await client.storage.from("media").upload(`x/${randomUUID()}.webp`, new Blob(["x"], { type: "image/webp" }))).error).not.toBeNull();
    }
    expect((await admin.from("product_variants").select("price").eq("id", variant).single()).data!.price).toBe(400);
    expect((await admin.from("store_settings").select("whatsapp").single()).data!.whatsapp).not.toBe("999");
  });

  it("calcula el total con el precio real y no con el del navegador", async () => {
    expect((await order(2, { total: 2 })).error?.message).toContain("precios cambiaron");
    const { data: id, error } = await order(2);
    expect(error).toBeNull();
    const { data } = await anon.rpc("get_order", { p_id: id });
    expect(data).toMatchObject({ total: 2800, shipping: 2000, status: "pendiente", items: [{ price: 400, quantity: 2 }] });
    // El enlace del pedido no revela datos de contacto.
    expect(JSON.stringify(data)).not.toContain(phone);
    expect(JSON.stringify(data)).not.toContain("Escalante");
    expect((await anon.rpc("get_order", { p_id: randomUUID() })).data).toBeNull();
  });

  it("regala el envío desde el monto configurado y no lo cobra al retirar", async () => {
    const tel = `2${phone}`;
    expect((await order(4, { phone: tel, total: 1600 })).error).toBeNull();
    expect((await order(1, { phone: tel, delivery: "retiro", total: 400 })).error?.message).toContain("recibir");
    await admin.from("store_settings").update({ offers_pickup: true }).eq("id", true).throwOnError();
    expect((await order(1, { phone: tel, delivery: "retiro", total: 400 })).error).toBeNull();
  });

  it("repetir el mismo envío no crea otro pedido", async () => {
    const id = randomUUID(), tel = `3${phone}`;
    const results = await Promise.all([order(1, { id, phone: tel }), order(1, { id, phone: tel })]);
    expect(results.map((r) => r.data)).toEqual([id, id]);
    expect((await admin.from("orders").select("id, items:order_items(id)").eq("phone", tel)).data).toMatchObject([{ id, items: [{}] }]);
  });

  it("rechaza pedidos sin existencias, negativos, vacíos o incompletos", async () => {
    expect((await order(6)).error?.message).toBe("Solo quedan 5 de Prueba 300 g");
    for (const bad of [
      { items: [{ variant_id: variant, quantity: -1 }] }, { items: [{ variant_id: randomUUID(), quantity: 1 }] }, { items: [] }, { items: null },
      { address: "" }, { delivery: null }, { delivery: "otro" }, { payment: "sinpe" }, { payment: null }, { phone: "abc" }, { phone: null }, { name: " " }, { id: null }, { total: null },
    ]) expect((await order(1, bad)).error, JSON.stringify(bad)).not.toBeNull();
  });

  it("frena muchos pedidos desde la misma conexión", async () => {
    const client = from(randomUUID());
    for (let i = 0; i < 15; i++) expect((await order(1, { phone: `4${String(i).padStart(2, "0")}${phone}` }, client)).error).toBeNull();
    expect((await order(1, { phone: `499${phone}` }, client)).error?.message).toContain("conexión");
    expect((await admin.from("order_attempts").select("*")).error).not.toBeNull();
  });

  it("solo el administrador ve las cifras de ventas", async () => {
    expect((await anon.rpc("store_summary")).error).not.toBeNull();
    expect((await stranger.rpc("store_summary")).data).toMatchObject({ sales: 0, orders: 0, pending: 0, top: [] });
    expect((await admin.rpc("store_summary")).data.pending).toBeGreaterThan(0);
  });

  it("descuenta existencias una sola vez y las regresa al cancelar", async () => {
    const { data: o } = await admin.from("orders").select("id").eq("phone", phone).single();
    const set = (p_status: string, client = admin) => client.rpc("set_order_status", { p_order: o!.id, p_status });
    expect((await set("pagado", stranger)).error).not.toBeNull();
    await set("pagado"); expect(await stock()).toBe(3);
    await set("entregado"); expect(await stock()).toBe(3);
    await set("cancelado"); expect(await stock()).toBe(5);
  });

  it("editar sin tocar las piezas respeta las existencias actuales", async () => {
    await admin.rpc("save_product", { p: payload({ name: "Prueba 2" }, { stock: null }) }).throwOnError();
    expect(await stock()).toBe(5);
  });

  it("lo oculto no se ve ni se compra", async () => {
    await admin.rpc("save_product", { p: payload({ active: false }) }).throwOnError();
    expect((await anon.from("products").select("id").eq("id", product)).data).toEqual([]);
    expect((await anon.from("product_variants").select("id").eq("id", variant)).data).toEqual([]);
    expect((await order(1)).error).not.toBeNull();
    await admin.rpc("save_product", { p: payload() }).throwOnError();
  });

  it("frena los pedidos repetidos del mismo teléfono", async () => {
    const tel = `1${phone}`;
    for (let i = 0; i < 5; i++) expect((await order(1, { phone: tel })).error).toBeNull();
    expect((await order(1, { phone: tel })).error?.message).toContain("varios pedidos");
  });
});
