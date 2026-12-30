"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { cover, leadVariant, mediaUrl, money, normalize } from "@/lib/format";
import { plate } from "@/lib/plates";
import type { Category, Product, Settings } from "@/lib/types";

type Sort = "destacados" | "menor" | "mayor";

export function Catalog({ settings, categories, products }: { settings: Settings; categories: Category[]; products: Product[] }) {
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [brand, setBrand] = useState("");
  const [sort, setSort] = useState<Sort>("destacados");
  const [offers, setOffers] = useState(false);

  const used = useMemo(() => {
    const ids = new Set(products.map((p) => p.category_id));
    return categories.filter((c) => ids.has(c.id));
  }, [categories, products]);
  const brands = useMemo(
    () => [...new Set(products.map((p) => p.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")),
    [products],
  );

  const shown = useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    const list = products.filter((p) => {
      if (!p.variants.length) return false;
      if (category && p.category_id !== category) return false;
      if (brand && p.brand !== brand) return false;
      if (offers && !p.variants.some((v) => v.compare_at_price)) return false;
      const text = normalize([p.name, p.brand, p.description, ...p.variants.map((v) => v.label)].join(" "));
      return words.every((w) => text.includes(w));
    });
    if (sort === "destacados") return list;
    const sign = sort === "menor" ? 1 : -1;
    return list.sort((a, b) => sign * (leadVariant(a).price - leadVariant(b).price));
  }, [products, category, brand, offers, query, sort]);

  const reset = () => { setCategory(null); setQuery(""); setBrand(""); setOffers(false); };
  const title = category ? categories.find((c) => c.id === category)?.name : "Todo el catálogo";

  return (
    <>
      <section className="overflow-hidden bg-iron text-white">
        <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-14">
          <h1 className="wide max-w-5xl text-4xl leading-[1.02] sm:text-6xl">{settings.tagline}</h1>
        </div>
        {used.length > 0 && (
          <Barbell categories={used} selected={category} onSelect={(id) => setCategory(id === category ? null : id)} />
        )}
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6" aria-label="Catálogo">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-[1fr_auto_auto_auto]">
          <input
            type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar producto, marca o sabor" aria-label="Buscar" className="field col-span-2 md:col-span-1"
          />
          {brands.length > 1 && (
            <select value={brand} onChange={(e) => setBrand(e.target.value)} aria-label="Marca" className="field">
              <option value="">Todas las marcas</option>
              {brands.map((b) => <option key={b}>{b}</option>)}
            </select>
          )}
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Ordenar" className="field">
            <option value="destacados">Destacados</option>
            <option value="menor">Menor precio</option>
            <option value="mayor">Mayor precio</option>
          </select>
          <label className="flex min-h-11 items-center gap-2 font-semibold">
            <input type="checkbox" checked={offers} onChange={(e) => setOffers(e.target.checked)} className="h-5 w-5 accent-plate-red" />
            Solo ofertas
          </label>
        </div>

        <div className="mt-8 flex items-baseline justify-between gap-4">
          <h2 className="wide text-2xl">{title}</h2>
          <p className="tabular text-steel" aria-live="polite">{shown.length} {shown.length === 1 ? "producto" : "productos"}</p>
        </div>

        {shown.length > 0 ? (
          <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
            {shown.map((p, i) => <ProductTile key={p.id} product={p} currency={settings.currency} eager={i < 4} />)}
          </ul>
        ) : products.length === 0 ? (
          <p className="mt-6">Estamos preparando el catálogo. Vuelve pronto.</p>
        ) : (
          <div className="mt-6">
            <p>Ningún producto coincide con tu búsqueda.</p>
            <button onClick={reset} className="btn btn-quiet mt-4">Quitar filtros</button>
          </div>
        )}
      </section>
    </>
  );
}

/** Las categorías son discos cargados en una barra. Tocar uno filtra el catálogo. */
function Barbell({ categories, selected, onSelect }: { categories: Category[]; selected: string | null; onSelect: (id: string) => void }) {
  return (
    <nav aria-label="Categorías" className="relative mt-8 overflow-x-auto">
      <div className="relative mx-auto flex h-60 w-max min-w-full max-w-7xl items-center px-4 sm:h-64 sm:px-6">
        <div aria-hidden className="absolute inset-x-0 top-1/2 h-5 -translate-y-1/2 bg-knurl shadow-[inset_0_-6px_0_#93a0af]" />
        <div aria-hidden className="relative h-14 w-5 shrink-0 rounded-sm bg-[#93a0af]" />
        {categories.map((c, i) => {
          const color = plate(i);
          const active = selected === c.id;
          return (
            <button
              key={c.id}
              onClick={() => onSelect(c.id)}
              aria-pressed={active}
              style={{ "--i": i, background: color.bg, color: color.fg, height: `${Math.max(66, 96 - i * 6)}%` } as React.CSSProperties}
              className={`plate-in relative ml-1 grid w-13 shrink-0 place-items-center rounded-lg shadow-[inset_-7px_0_0_rgb(0_0_0/0.18)] focus-visible:outline-white sm:w-20 ${
                selected && !active ? "opacity-45 hover:opacity-100" : ""
              }`}
            >
              <span className="wide rotate-180 whitespace-nowrap pl-1.5 text-lg [writing-mode:vertical-rl] sm:text-2xl">{c.name}</span>
            </button>
          );
        })}
        <div aria-hidden className="relative ml-1 h-12 w-7 shrink-0 rounded-sm bg-[#93a0af]" />
      </div>
    </nav>
  );
}

function ProductTile({ product, currency, eager }: { product: Product; currency: string; eager: boolean }) {
  const variant = leadVariant(product);
  const image = cover(product.media);
  const soldOut = product.variants.every((v) => v.stock === 0);
  const priceVaries = new Set(product.variants.map((v) => v.price)).size > 1;
  return (
    <li>
      <Link href={`/producto/${product.slug}`} className="group block">
        <div className="relative aspect-square overflow-hidden rounded bg-white">
          {image ? (
            <img
              src={mediaUrl(image)} alt="" loading={eager ? "eager" : "lazy"} decoding="async"
              className={`h-full w-full object-cover ${soldOut ? "opacity-40" : ""}`}
            />
          ) : (
            <span className="grid h-full place-items-center p-4 text-center text-steel">Sin foto</span>
          )}
          {(soldOut || variant.compare_at_price) && (
            <span className={`absolute left-0 top-3 rounded-r px-2.5 py-1 text-sm font-bold text-white ${soldOut ? "bg-iron" : "bg-plate-red"}`}>
              {soldOut ? "Agotado" : `${Math.round((1 - variant.price / variant.compare_at_price!) * 100)}% menos`}
            </span>
          )}
        </div>
        {product.brand && <p className="mt-3 text-sm text-steel">{product.brand}</p>}
        <h3 className={`font-bold leading-snug group-hover:underline ${product.brand ? "" : "mt-3"}`}>{product.name}</h3>
        <p className="tabular mt-1 flex flex-wrap items-baseline gap-x-2">
          <span className="text-lg font-extrabold">{priceVaries && <span className="text-sm font-normal">Desde </span>}{money(variant.price, currency)}</span>
          {variant.compare_at_price && <s className="text-sm text-steel">{money(variant.compare_at_price, currency)}</s>}
        </p>
      </Link>
    </li>
  );
}
