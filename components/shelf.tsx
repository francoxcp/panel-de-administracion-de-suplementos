"use client";

import { useEffect, useRef, useState } from "react";
import { reducedMotion } from "@/lib/motion";
import type { Product } from "@/lib/types";
import { ChevronIcon } from "./icons";
import { ProductTile } from "./product-tile";

/** Fila de productos que se desliza de lado. */
export function Shelf({ title, products, currency }: { title: string; products: Product[]; currency: string }) {
  const list = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });

  useEffect(() => {
    const el = list.current!;
    const check = () => setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
    check();
    el.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      el.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, []);

  const move = (direction: number) =>
    list.current?.scrollBy({ left: direction * list.current.clientWidth * 0.8, behavior: reducedMotion() ? "instant" : "smooth" });

  return (
    <section aria-label={title} className="mt-20">
      <div className="flex min-h-12 items-center justify-between gap-4">
        <h2 className="wide text-2xl sm:text-3xl">{title}</h2>
        {!(edge.start && edge.end) && (
          <div className="flex gap-2 max-sm:hidden">
            <button onClick={() => move(-1)} disabled={edge.start} aria-label="Ver anteriores" className="btn-round"><ChevronIcon left /></button>
            <button onClick={() => move(1)} disabled={edge.end} aria-label="Ver más" className="btn-round"><ChevronIcon /></button>
          </div>
        )}
      </div>
      <ul ref={list} className="no-bar -mx-4 mt-5 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:scroll-px-6 sm:gap-6 sm:px-6">
        {products.map((p, i) => <ProductTile key={p.id} product={p} currency={currency} index={i} className="w-[62vw] shrink-0 snap-start sm:w-64" />)}
      </ul>
    </section>
  );
}
