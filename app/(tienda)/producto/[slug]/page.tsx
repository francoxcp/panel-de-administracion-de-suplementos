import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BuyBox } from "@/components/buy-box";
import { Gallery } from "@/components/gallery";
import { cover, mediaUrl } from "@/lib/format";
import { getCategories, getProduct, getSettings } from "@/lib/store";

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
  const [product, settings, categories] = await Promise.all([
    getProduct((await params).slug), getSettings(), getCategories(),
  ]);
  if (!product) notFound();
  const category = categories.find((c) => c.id === product.category_id);

  return (
    <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
      <Link href="/" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
        Volver al catálogo
      </Link>
      <div className="mt-2 grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14">
        <Gallery media={product.media} name={product.name} />
        <div className="lg:sticky lg:top-24 lg:self-start">
          <p className="text-steel">{[product.brand, category?.name].filter(Boolean).join(", ")}</p>
          <h1 className="wide mt-1 text-3xl leading-tight sm:text-4xl">{product.name}</h1>
          <BuyBox product={product} currency={settings.currency} />
          {product.description && (
            <div className="mt-8 border-t border-knurl pt-6">
              <h2 className="text-lg font-bold">Descripción</h2>
              <p className="mt-2 max-w-prose whitespace-pre-line leading-relaxed">{product.description}</p>
            </div>
          )}
          {settings.delivery_info && (
            <div className="mt-6 border-t border-knurl pt-6">
              <h2 className="text-lg font-bold">Entrega</h2>
              <p className="mt-2 max-w-prose whitespace-pre-line leading-relaxed">{settings.delivery_info}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
