import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cache } from "react";
import type { Category, PlacedOrder, Product, Settings } from "./types";

// Lectura pública sin sesión: permite guardar las páginas en caché.
const db = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });

export const PRODUCT_FIELDS = "*, variants:product_variants(*), media:product_media(*)";

export const getSettings = cache(async (): Promise<Settings> => {
  const { data, error } = await db().from("store_settings").select("*").single();
  if (error) throw new Error(`No se pudo leer la tienda: ${error.message}`);
  return data;
});

export const getCategories = cache(async (): Promise<Category[]> => {
  const { data, error } = await db().from("categories").select("*").order("position").order("name");
  if (error) throw new Error(`No se pudieron leer las categorías: ${error.message}`);
  return data;
});

export const getProducts = cache(async (): Promise<Product[]> => {
  const { data, error } = await db()
    .from("products")
    .select(PRODUCT_FIELDS)
    .order("featured", { ascending: false })
    .order("created_at", { ascending: false })
    .order("position", { referencedTable: "product_variants" })
    .order("position", { referencedTable: "product_media" });
  if (error) throw new Error(`No se pudieron leer los productos: ${error.message}`);
  return data;
});

export const getProduct = cache(async (slug: string): Promise<Product | null> => {
  const { data, error } = await db()
    .from("products")
    .select(PRODUCT_FIELDS)
    .eq("slug", slug)
    .order("position", { referencedTable: "product_variants" })
    .order("position", { referencedTable: "product_media" })
    .maybeSingle();
  if (error) throw new Error(`No se pudo leer el producto: ${error.message}`);
  return data;
});

/** Pedido por su enlace privado. Nunca se guarda en caché. */
export async function getOrder(id: string): Promise<PlacedOrder | null> {
  const { data, error } = await db().rpc("get_order", { p_id: id });
  if (error) throw new Error(`No se pudo leer el pedido: ${error.message}`);
  return data;
}
