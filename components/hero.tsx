"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { cover, leadVariant, mediaUrl, money } from "@/lib/format";
import { reducedMotion } from "@/lib/motion";
import { plate } from "@/lib/plates";
import type { Category, Product, Settings } from "@/lib/types";
import { Disc } from "./disc";
import { ChevronIcon, PauseIcon, PlayIcon } from "./icons";

const SECONDS = 6;

/** Carrusel de portada: el lema de la tienda y luego los destacados. Se desliza con el dedo, flechas o solo. */
export function Hero({ settings, categories, products }: { settings: Settings; categories: Category[]; products: Product[] }) {
  const usable = products.filter((p) => p.variants.some((v) => v.stock > 0) && cover(p.media));
  const featured = usable.filter((p) => p.featured);
  const slides = (featured.length ? featured : usable).slice(0, 6);
  const colorOf = (p: Product) => plate(Math.max(0, categories.findIndex((c) => c.id === p.category_id)));
  const count = slides.length + 1;

  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false);

  const goTo = useCallback((index: number) => {
    const el = track.current;
    el?.scrollTo({ left: ((index + count) % count) * el.clientWidth, behavior: reducedMotion() ? "instant" : "smooth" });
  }, [count]);

  useEffect(() => {
    if (reducedMotion()) setPlaying(false);
    const el = track.current!;
    let frame = 0;
    const paint = () => {
      frame = 0;
      const position = el.scrollLeft / el.clientWidth;
      [...el.children].forEach((slide, i) => {
        const d = i - position;
        (slide as HTMLElement).style.setProperty("--d", d.toFixed(4));
        (slide as HTMLElement).style.setProperty("--o", String(Math.max(0, 1 - Math.abs(d) * 1.5)));
      });
      section.current?.style.setProperty("--page", (Math.min(window.scrollY, 1200) * 0.16).toFixed(1));
      setActive(Math.round(position));
    };
    const request = () => { frame ||= requestAnimationFrame(paint); };
    paint();
    el.addEventListener("scroll", request, { passive: true });
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", request);
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
    };
  }, [count]);

  useEffect(() => {
    if (!playing || held || count < 2) return;
    const timer = setInterval(() => {
      if (!document.hidden && window.scrollY < 500) goTo(active + 1);
    }, SECONDS * 1000);
    return () => clearInterval(timer);
  }, [playing, held, active, count, goTo]);

  const tint = active === 0 ? plate(0).bg : colorOf(slides[active - 1] ?? slides[0]).bg;
  const slideClass = "grid w-full shrink-0 snap-center snap-always items-center gap-7 px-4 pb-20 pt-8 sm:px-6 lg:grid-cols-2 lg:gap-10 lg:pb-16 lg:pt-10";
  const discClass = "mx-auto w-[min(76vw,21rem)] drop-shadow-[0_26px_26px_rgb(22_32_44/0.22)] lg:order-2 lg:w-[min(38vw,31rem)]";

  return (
    <section
      ref={section} aria-roledescription="carrusel" aria-label="Destacados"
      className="relative overflow-hidden transition-[background-color] duration-700"
      style={{ backgroundColor: `color-mix(in oklab, ${tint} 13%, var(--color-chalk))` }}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)} onPointerLeave={() => setHeld(false)}
      onTouchStart={() => setPlaying(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
    >
      <div ref={track} className="no-bar mx-auto flex max-w-7xl snap-x snap-mandatory overflow-x-auto">
        <div className={slideClass} role="group" aria-label={`1 de ${count}`} inert={active !== 0}>
          <div className={`${discClass} disc-enter`}><Disc color={plate(0)} label={settings.name} /></div>
          <div className="slide-text">
            <div className="text-enter text-center lg:text-left">
              <h1 className="wide text-[2.1rem] leading-[1.08] sm:text-5xl lg:text-6xl">{settings.tagline}</h1>
              <a href="#catalogo" className="btn btn-main mt-6">Ver catálogo</a>
            </div>
          </div>
        </div>
        {slides.map((p, i) => {
          const variant = leadVariant(p);
          const photo = p.media.find((m) => m.kind === "image")?.path ?? cover(p.media)!;
          return (
            <div key={p.id} className={slideClass} role="group" aria-label={`${i + 2} de ${count}`} inert={active !== i + 1}>
              <div className={discClass}>
                <Disc color={colorOf(p)} label={p.brand || settings.name}>
                  <img src={mediaUrl(photo)} alt="" loading={i === 0 ? "eager" : "lazy"} className="h-full w-full object-cover" />
                </Disc>
              </div>
              <div className="slide-text text-center lg:text-left">
                <h2 className="wide text-[2.1rem] leading-[1.08] sm:text-5xl lg:text-6xl">{p.name}</h2>
                <p className="tabular mt-4 flex items-baseline justify-center gap-3 lg:justify-start">
                  <span className="text-2xl font-semibold">{money(variant.price, settings.currency)}</span>
                  {variant.compare_at_price && <s className="text-steel">{money(variant.compare_at_price, settings.currency)}</s>}
                </p>
                <Link href={`/producto/${p.slug}`} className="btn btn-main mt-6">Ver producto</Link>
              </div>
            </div>
          );
        })}
      </div>

      {count > 1 && (
        <div className="absolute inset-x-0 bottom-5 mx-auto flex max-w-7xl items-center justify-center gap-3 px-4 sm:px-6 lg:justify-start">
          <button onClick={() => goTo(active - 1)} aria-label="Anterior" className="btn-round max-lg:hidden"><ChevronIcon left /></button>
          <button onClick={() => goTo(active + 1)} aria-label="Siguiente" className="btn-round max-lg:hidden"><ChevronIcon /></button>
          <div className="flex lg:ml-2">
            {Array.from({ length: count }, (_, i) => (
              <button key={i} onClick={() => goTo(i)} aria-label={`Ir a ${i + 1} de ${count}`} aria-current={i === active} className="group grid h-11 min-w-6 place-items-center px-1">
                <span className="block h-2 w-2 rounded-full bg-iron/30 transition-all duration-300 group-aria-[current=true]:w-7 group-aria-[current=true]:bg-iron" />
              </button>
            ))}
          </div>
          <button onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Detener carrusel" : "Reproducir carrusel"} className="grid h-11 w-11 place-items-center rounded-full hover:bg-white/60">
            {playing ? <PauseIcon /> : <PlayIcon />}
          </button>
        </div>
      )}
    </section>
  );
}
