import type { MetadataRoute } from "next";
import { getProducts } from "@/lib/store";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return [{ url: site }, { url: `${site}/ayuda` }, ...(await getProducts()).map((p) => ({ url: `${site}/producto/${p.slug}` }))];
}
