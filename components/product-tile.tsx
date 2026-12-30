"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cover, leadVariant, mediaUrl, money } from "@/lib/format";
import { useReveal } from "@/lib/motion";
import type { Product } from "@/lib/types";
import { useCart } from "./cart";
import { CheckIcon, PlusIcon } from "./icons";

type Props = { product: Product; currency: string; index: number; className?: string; transition?: boolean };

export function ProductTile({ product, currency, index, className = "", transition }: Props) {
  const ref = useReveal<HTMLLIElement>();
  const { add } = useCart();
  const [added, setAdded] = useState(false);
  const variant = leadVariant(product);
  const image = cover(product.media);
  const second = product.media.slice(1).find((m) => m.kind === "image");
  const soldOut = product.variants.every((v) => v.stock === 0);
  const priceVaries = new Set(product.variants.map((v) => v.price)).size > 1;

  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => setAdded(false), 1600);
    return () => clearTimeout(timer);
  }, [added]);

  return (
    <li
      ref={ref} className={`group relative ${className}`}
      style={{ "--delay": `${(index % 4) * 80}ms`, viewTransitionName: transition ? `p-${product.id}` : undefined } as React.CSSProperties}
    >
      <Link href={`/producto/${product.slug}`} className="block rounded-2xl">
        <div className="relative aspect-square overflow-hidden rounded-2xl bg-white">
          {image ? (
            <div className={`h-full w-full transition-transform duration-700 ease-roll group-hover:scale-[1.05] ${soldOut ? "opacity-45" : ""}`}>
              <img src={mediaUrl(image)} alt="" loading={index < 4 ? "eager" : "lazy"} decoding="async" className="drift h-full w-full object-cover" />
              {second && (
                <img src={mediaUrl(second.thumb_path ?? second.path)} alt="" loading="lazy" className="drift absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 [@media(hover:hover)]:group-hover:opacity-100" />
              )}
            </div>
          ) : (
            <span className="grid h-full place-items-center p-4 text-center text-steel">Sin foto</span>
          )}
          {(soldOut || variant.compare_at_price) && (
            <span className={`absolute left-3 top-3 rounded-full px-3 py-1 text-sm font-semibold text-white ${soldOut ? "bg-iron" : "bg-plate-red"}`}>
              {soldOut ? "Agotado" : `${Math.round((1 - variant.price / variant.compare_at_price!) * 100)}% menos`}
            </span>
          )}
        </div>
        <div className="px-1">
          {product.brand && <p className="mt-3 text-sm text-steel">{product.brand}</p>}
          <h3 className={`font-semibold leading-snug ${product.brand ? "" : "mt-3"}`}>{product.name}</h3>
          <p className="tabular mt-1 flex flex-wrap items-baseline gap-x-2">
            <span className="text-lg font-semibold">{priceVaries && <span className="text-sm font-normal">Desde </span>}{money(variant.price, currency)}</span>
            {variant.compare_at_price && <s className="text-sm text-steel">{money(variant.compare_at_price, currency)}</s>}
          </p>
        </div>
      </Link>
      {!soldOut && product.variants.length === 1 && (
        // Cuadro del tamaño de la foto, para anclar el botón a su esquina.
        <div className="pointer-events-none absolute inset-x-0 top-0 aspect-square">
          <button
            aria-label={added ? `${product.name} agregado` : `Agregar ${product.name} al carrito`}
            onClick={() => {
              add({ variantId: variant.id, slug: product.slug, name: product.name, label: variant.label, price: variant.price, stock: variant.stock, image, quantity: 1 }, false);
              setAdded(true);
            }}
            className={`btn-round pointer-events-auto absolute bottom-3 right-3 ${added ? "!bg-plate-green !text-white" : ""}`}
          >
            <span key={String(added)} className="pop">{added ? <CheckIcon /> : <PlusIcon />}</span>
          </button>
        </div>
      )}
    </li>
  );
}
