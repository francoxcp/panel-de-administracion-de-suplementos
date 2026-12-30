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
  const order = (quantity: number, id = variant, tel = phone) =>
    anon.rpc("create_order", { p_name: "Ana", p_phone: tel, p_notes: "", p_items: [{ variant_id: id, quantity, price: 1 }] });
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
  });
  afterAll(async () => {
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
    const { data, error } = await order(2);
    expect(error).toBeNull();
    expect(data.total).toBe(800);
  });

  it("rechaza pedidos sin existencias, negativos o vacíos", async () => {
    expect((await order(6)).error?.message).toBe("Solo quedan 5 de Prueba 300 g");
    expect((await order(-1)).error).not.toBeNull();
    expect((await order(1, randomUUID())).error).not.toBeNull();
    expect((await anon.rpc("create_order", { p_name: "A", p_phone: phone, p_notes: "", p_items: [] })).error).not.toBeNull();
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
    for (let i = 0; i < 5; i++) expect((await order(1, variant, tel)).error).toBeNull();
    expect((await order(1, variant, tel)).error?.message).toContain("varios pedidos");
  });
});
