import { ProductList } from "@/components/admin/product-list";
import { PRODUCT_FIELDS } from "@/lib/store";
import { requireAdmin } from "@/lib/supabase-server";
import type { Product, Settings } from "@/lib/types";

export default async function ProductsPage() {
  const supabase = await requireAdmin();
  const [products, settings] = await Promise.all([
    supabase.from("products").select(PRODUCT_FIELDS).order("created_at", { ascending: false })
      .order("position", { referencedTable: "product_variants" }).order("position", { referencedTable: "product_media" }),
    supabase.from("store_settings").select("*").single(),
  ]);
  if (products.error || settings.error) throw new Error("No se pudieron leer los productos");
  const store = settings.data as Settings;
  return <ProductList products={products.data as Product[]} currency={store.currency} needsWhatsapp={!store.whatsapp} />;
}
