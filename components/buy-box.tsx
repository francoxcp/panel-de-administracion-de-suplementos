"use client";

import { useState } from "react";
import { cover, leadVariant, money } from "@/lib/format";
import type { Product } from "@/lib/types";
import { useCart } from "./cart";

export function BuyBox({ product, currency }: { product: Product; currency: string }) {
  const { add } = useCart();
  const [variantId, setVariantId] = useState(leadVariant(product)?.id);
  const variant = product.variants.find((v) => v.id === variantId) ?? leadVariant(product);
  if (!variant) return <p className="mt-6 font-semibold">No disponible por ahora.</p>;
  const hasOptions = product.variants.length > 1 || variant.label !== "";

  return (
    <div className="mt-5">
      <p className="tabular flex flex-wrap items-baseline gap-x-3">
        <span className="wide text-4xl">{money(variant.price, currency)}</span>
        {variant.compare_at_price && <s className="text-lg text-steel">{money(variant.compare_at_price, currency)}</s>}
      </p>

      {hasOptions && (
        <fieldset className="mt-6">
          <legend className="font-bold">Presentación</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {product.variants.map((v) => (
              <label key={v.id} className={`relative flex min-h-11 cursor-pointer items-center rounded-md bg-white px-4 font-semibold ring-1 ring-knurl has-checked:bg-iron has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-plate-blue ${v.stock === 0 ? "text-steel line-through" : ""}`}>
                <input type="radio" name="variant" className="absolute opacity-0" checked={v.id === variant.id} onChange={() => setVariantId(v.id)} />
                {v.label || "Única"}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <button
        disabled={variant.stock === 0}
        className="btn btn-main mt-6 w-full text-lg"
        onClick={() => add({
          variantId: variant.id, slug: product.slug, name: product.name, label: variant.label,
          price: variant.price, stock: variant.stock, image: cover(product.media), quantity: 1,
        })}
      >
        {variant.stock === 0 ? "Agotado" : "Agregar al carrito"}
      </button>
      {variant.stock > 0 && variant.stock <= 5 && (
        <p className="mt-3 font-semibold">{variant.stock === 1 ? "Queda 1 pieza" : `Quedan ${variant.stock} piezas`}</p>
      )}
    </div>
  );
}
