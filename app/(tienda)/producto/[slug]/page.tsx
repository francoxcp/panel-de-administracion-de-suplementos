import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BuyBox } from "@/components/buy-box";
import { Gallery } from "@/components/gallery";
import { ShareButton } from "@/components/share-button";
import { Shelf } from "@/components/shelf";
import { cover, leadVariant, mediaUrl } from "@/lib/format";
import { getCategories, getProduct, getProducts, getSettings } from "@/lib/store";

export const revalidate = 60;
export const generateStaticParams = async () => [];

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct((await params).slug);
  if (!product) return { title: "Producto no encontrado" };
  const image = cover(product.media);
  return {
    title: product.name,
    description: product.description.slice(0, 160) || undefined,
    openGraph: { title: product.name, images: image ? [mediaUrl(image)] : [] },
  };
}

export default async function ProductPage({ params }: Props) {
  const [product, settings, categories, all] = await Promise.all([
    getProduct((await params).slug), getSettings(), getCategories(), getProducts(),
  ]);
  if (!product) notFound();
  const related = all
    .filter((p) => p.id !== product.id && p.variants.some((v) => v.stock > 0))
    .sort((a, b) => Number(b.category_id === product.category_id) - Number(a.category_id === product.category_id))
    .slice(0, 8);
  const category = categories.find((c) => c.id === product.category_id);

  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const lead = leadVariant(product);
  const schema = lead && {
    "@context": "https://schema.org", "@type": "Product", name: product.name, description: product.description || undefined,
    brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined,
    image: product.media.filter((m) => m.kind === "image").map((m) => new URL(mediaUrl(m.path), site || "http://localhost").href),
    offers: {
      "@type": "Offer", price: lead.price, priceCurrency: settings.currency, url: `${site}/producto/${product.slug}`,
      availability: `https://schema.org/${lead.stock > 0 ? "InStock" : "OutOfStock"}`,
    },
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
      {/* < escapado: una descripción no puede cerrar la etiqueta y meter código. */}
      {schema && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />}
      <Link href="/" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
        Volver al catálogo
      </Link>
      <div className="mt-2 grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14">
        <Gallery media={product.media} name={product.name} />
        <div className="lg:sticky lg:top-24 lg:self-start">
          <p className="text-steel">{[product.brand, category?.name].filter(Boolean).join(", ")}</p>
          <h1 className="wide mt-1 text-3xl leading-tight sm:text-4xl">{product.name}</h1>
          <BuyBox product={product} currency={settings.currency} />
          <ShareButton title={product.name} />
          {product.description && (
            <div className="mt-8 border-t border-knurl pt-6">
              <h2 className="text-lg font-semibold">Descripción</h2>
              <p className="mt-2 max-w-prose whitespace-pre-line leading-relaxed">{product.description}</p>
            </div>
          )}
          {settings.delivery_info && (
            <div className="mt-6 border-t border-knurl pt-6">
              <h2 className="text-lg font-semibold">Entrega</h2>
              <p className="mt-2 max-w-prose whitespace-pre-line leading-relaxed">{settings.delivery_info}</p>
            </div>
          )}
        </div>
      </div>
      {related.length > 0 && <Shelf title="También te puede servir" products={related} currency={settings.currency} />}
    </div>
  );
}
