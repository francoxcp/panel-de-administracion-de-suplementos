import { Catalog } from "@/components/catalog";
import { getCategories, getProducts, getSettings } from "@/lib/store";

export const revalidate = 60;

export default async function Home() {
  const [settings, categories, products] = await Promise.all([getSettings(), getCategories(), getProducts()]);
  return <Catalog settings={settings} categories={categories} products={products} />;
}
