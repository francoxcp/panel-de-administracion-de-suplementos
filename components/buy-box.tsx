"use client";

import { useEffect, useRef, useState } from "react";
import { cover, leadVariant, money } from "@/lib/format";
import type { Product } from "@/lib/types";
import { useCart } from "./cart";

export function BuyBox({ product, currency }: { product: Product; currency: string }) {
  const { add } = useCart();
  const [variantId, setVariantId] = useState(leadVariant(product)?.id);
  const [barVisible, setBarVisible] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const variant = product.variants.find((v) => v.id === variantId) ?? leadVariant(product);

  // En el teléfono, el botón de compra acompaña al cliente cuando el principal queda atrás.
  useEffect(() => {
    if (!button.current) return;
    const observer = new IntersectionObserver(([e]) => setBarVisible(!e.isIntersecting && e.boundingClientRect.top < 0));
    observer.observe(button.current);
    return () => observer.disconnect();
  }, []);

  if (!variant) return <p className="mt-6 font-semibold">No disponible por ahora.</p>;
  const hasOptions = product.variants.length > 1 || variant.label !== "";
  const buy = () => add({
    variantId: variant.id, slug: product.slug, name: product.name, label: variant.label,
    price: variant.price, stock: variant.stock, image: cover(product.media), quantity: 1,
  });

  return (
    <div className="mt-5">
      <p key={variant.id} className="fade-in tabular flex flex-wrap items-baseline gap-x-3">
        <span className="wide text-3xl sm:text-4xl">{money(variant.price, currency)}</span>
        {variant.compare_at_price && <s className="text-lg text-steel">{money(variant.compare_at_price, currency)}</s>}
      </p>

      {hasOptions && (
        <fieldset className="mt-6">
          <legend className="font-semibold">Presentación</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {product.variants.map((v) => (
              <label key={v.id} className={`relative flex min-h-12 cursor-pointer items-center rounded-full bg-white px-5 font-semibold ring-1 ring-knurl transition duration-300 hover:ring-iron has-checked:bg-iron has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-plate-blue ${v.stock === 0 ? "text-steel line-through" : ""}`}>
                <input type="radio" name="variant" className="absolute opacity-0" checked={v.id === variant.id} onChange={() => setVariantId(v.id)} />
                {v.label || "Única"}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <button ref={button} disabled={variant.stock === 0} className="btn btn-main mt-6 w-full text-lg" onClick={buy}>
        {variant.stock === 0 ? "Agotado" : "Agregar al carrito"}
      </button>
      {variant.stock > 0 && variant.stock <= 5 && (
        <p className="mt-3 font-semibold">{variant.stock === 1 ? "Queda 1 pieza" : `Quedan ${variant.stock} piezas`}</p>
      )}

      {variant.stock > 0 && (
        <div className={`buy-bar fixed inset-x-0 bottom-0 z-10 flex items-center justify-between gap-4 bg-white/95 px-4 py-3 shadow-[0_-6px_24px_rgb(22_32_44/0.12)] backdrop-blur lg:hidden ${barVisible ? "" : "invisible translate-y-full"}`}>
          <p className="min-w-0">
            <span className="block truncate text-sm text-steel">{[product.name, variant.label].filter(Boolean).join(", ")}</span>
            <span className="tabular font-semibold">{money(variant.price, currency)}</span>
          </p>
          <button onClick={buy} className="btn btn-main shrink-0">Agregar</button>
        </div>
      )}
    </div>
  );
}
