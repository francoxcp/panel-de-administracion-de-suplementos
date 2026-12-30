import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/product-form";
import { PRODUCT_FIELDS } from "@/lib/store";
import { requireAdmin } from "@/lib/supabase-server";
import type { Category, Product } from "@/lib/types";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await requireAdmin();
  const categories = await supabase.from("categories").select("*").order("position").order("name");
  if (categories.error) throw new Error("No se pudieron leer las categorías");
  if (id === "nuevo") return <ProductForm product={null} categories={categories.data as Category[]} />;

  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const product = await supabase.from("products").select(PRODUCT_FIELDS).eq("id", id)
    .order("position", { referencedTable: "product_variants" }).order("position", { referencedTable: "product_media" }).maybeSingle();
  if (product.error) throw new Error("No se pudo leer el producto");
  if (!product.data) notFound();
  return <ProductForm product={product.data as Product} categories={categories.data as Category[]} />;
}
