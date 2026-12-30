"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { leadVariant, normalize } from "@/lib/format";
import { animateChange } from "@/lib/motion";
import { plate } from "@/lib/plates";
import type { Category, Product, Settings } from "@/lib/types";
import { MiniDisc } from "./disc";
import { Hero } from "./hero";
import { SearchIcon } from "./icons";
import { ProductTile } from "./product-tile";

type Sort = "destacados" | "menor" | "mayor";

export function Catalog({ settings, categories, products }: { settings: Settings; categories: Category[]; products: Product[] }) {
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [brand, setBrand] = useState("");
  const [sort, setSort] = useState<Sort>("destacados");
  const [offers, setOffers] = useState(false);
  const section = useRef<HTMLElement>(null);

  // La categoría y la búsqueda viven en la dirección: se conservan al volver de un producto y se pueden compartir.
  const loaded = useRef(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const saved = categories.find((c) => normalize(c.name) === normalize(params.get("categoria") ?? ""));
    if (saved) setCategory(saved.id);
    setQuery(params.get("buscar") ?? "");
  }, [categories]);
  useEffect(() => {
    if (!loaded.current) { loaded.current = true; return; }
    const params = new URLSearchParams();
    const name = categories.find((c) => c.id === category)?.name;
    if (name) params.set("categoria", normalize(name));
    if (query.trim()) params.set("buscar", query.trim());
    window.history.replaceState(null, "", params.size ? `/?${params}` : "/");
  }, [category, query, categories]);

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

  /** Cambia un filtro animando los productos; si la lista quedó arriba, vuelve a su inicio. */
  const filter = (update: () => void) =>
    animateChange(() => {
      update();
      if (section.current && section.current.getBoundingClientRect().top < 0) section.current.scrollIntoView({ behavior: "instant" });
    });
  const reset = () => filter(() => { setCategory(null); setQuery(""); setBrand(""); setOffers(false); });
  const title = category ? categories.find((c) => c.id === category)?.name : "Todo el catálogo";
  const pill = "flex min-h-11 shrink-0 items-center gap-2.5 rounded-full px-4 font-semibold transition-colors duration-300 aria-pressed:bg-iron aria-pressed:text-white [&:not([aria-pressed=true])]:hover:bg-white";

  return (
    <>
      <Hero settings={settings} categories={used} products={products} />

      <section ref={section} id="catalogo" className="scroll-mt-16" aria-label="Catálogo">
        {used.length > 1 && (
          <nav aria-label="Categorías" className="sticky top-16 z-10 bg-chalk/85 backdrop-blur-md" style={{ viewTransitionName: "categorias" }}>
            <div className="no-bar mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 py-3 sm:px-6">
              <button className={pill} aria-pressed={!category} onClick={() => filter(() => setCategory(null))}>Todo</button>
              {used.map((c, i) => (
                <button key={c.id} className={`group/pill ${pill}`} aria-pressed={category === c.id} onClick={() => filter(() => setCategory(c.id === category ? null : c.id))}>
                  <span className="transition-transform duration-700 ease-roll group-hover/pill:rotate-180 group-aria-pressed/pill:rotate-[360deg]"><MiniDisc color={plate(i).bg} /></span>
                  {c.name}
                </button>
              ))}
            </div>
          </nav>
        )}

        <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="wide text-3xl sm:text-4xl">{title}</h2>
            <p className="tabular shrink-0 text-steel" aria-live="polite">{shown.length} {shown.length === 1 ? "producto" : "productos"}</p>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-[1fr_auto_auto_auto]">
            <div className="relative col-span-2 md:col-span-1">
              <span className="pointer-events-none absolute inset-y-0 left-4 grid place-items-center text-steel"><SearchIcon /></span>
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar producto, marca o sabor" aria-label="Buscar" className="field !pl-12" />
            </div>
            {brands.length > 1 && (
              <select value={brand} onChange={(e) => { const value = e.target.value; filter(() => setBrand(value)); }} aria-label="Marca" className="field">
                <option value="">Todas las marcas</option>
                {brands.map((b) => <option key={b}>{b}</option>)}
              </select>
            )}
            <select value={sort} onChange={(e) => { const value = e.target.value as Sort; filter(() => setSort(value)); }} aria-label="Ordenar" className="field">
              <option value="destacados">Destacados</option>
              <option value="menor">Menor precio</option>
              <option value="mayor">Mayor precio</option>
            </select>
            <label className="flex min-h-12 items-center gap-3 font-semibold">
              <input type="checkbox" checked={offers} onChange={(e) => { const value = e.target.checked; filter(() => setOffers(value)); }} className="switch" />
              Solo ofertas
            </label>
          </div>

          {shown.length > 0 ? (
            <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 sm:gap-y-14 md:grid-cols-3 lg:grid-cols-4">
              {shown.map((p, i) => <ProductTile key={p.id} product={p} currency={settings.currency} index={i} transition />)}
            </ul>
          ) : products.length === 0 ? (
            <p className="mt-8">Estamos preparando el catálogo. Vuelve pronto.</p>
          ) : (
            <div className="mt-8">
              <p>Ningún producto coincide con tu búsqueda.</p>
              <button onClick={reset} className="btn btn-quiet mt-4">Quitar filtros</button>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
