"use client";

import { useEffect, useRef, useState } from "react";
import { mediaUrl } from "@/lib/format";
import { reducedMotion } from "@/lib/motion";
import type { Media } from "@/lib/types";
import { ChevronIcon } from "./icons";

export function Gallery({ media, name }: { media: Media[]; name: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const check = () => setActive(Math.round(el.scrollLeft / el.clientWidth));
    el.addEventListener("scroll", check, { passive: true });
    return () => el.removeEventListener("scroll", check);
  }, []);

  // Un video no sigue sonando cuando se pasa a otra foto.
  useEffect(() => {
    track.current?.querySelectorAll("video").forEach((v) => { if (Number(v.dataset.index) !== active) v.pause(); });
  }, [active]);

  const goTo = (i: number) =>
    track.current?.scrollTo({ left: i * track.current.clientWidth, behavior: reducedMotion() ? "instant" : "smooth" });

  if (!media.length) return <div className="grid aspect-square place-items-center rounded-3xl bg-white text-steel">Sin foto</div>;

  return (
    <div className="fade-in min-w-0">
      <div className="relative">
        <div ref={track} className="no-bar flex aspect-square snap-x snap-mandatory overflow-x-auto rounded-3xl bg-white">
          {media.map((m, i) => (
            <div key={m.id} className="h-full w-full shrink-0 snap-center snap-always" inert={i !== active}>
              {m.kind === "video" ? (
                <video
                  data-index={i} src={mediaUrl(m.path)} poster={m.thumb_path ? mediaUrl(m.thumb_path) : undefined}
                  controls playsInline preload="metadata" className="h-full w-full bg-iron object-contain" aria-label={`Video de ${name}`}
                />
              ) : (
                <a href={mediaUrl(m.path)} target="_blank" rel="noreferrer" aria-label="Ver la foto en tamaño completo" className="block h-full">
                  <img
                    src={mediaUrl(m.path)}
                    srcSet={m.thumb_path ? `${mediaUrl(m.thumb_path)} ${Math.round(m.width * Math.min(1, 800 / Math.max(m.width, m.height)))}w, ${mediaUrl(m.path)} ${m.width}w` : undefined}
                    sizes="(min-width: 1024px) 700px, 100vw" alt={name} loading={i === 0 ? "eager" : "lazy"}
                    fetchPriority={i === 0 ? "high" : "auto"} className="h-full w-full object-contain"
                  />
                </a>
              )}
            </div>
          ))}
        </div>
        {media.length > 1 && (
          <>
            <button onClick={() => goTo(active - 1)} disabled={active === 0} aria-label="Foto anterior" className="btn-round !absolute left-3 top-1/2 -translate-y-1/2 disabled:!opacity-0"><ChevronIcon left /></button>
            <button onClick={() => goTo(active + 1)} disabled={active === media.length - 1} aria-label="Foto siguiente" className="btn-round !absolute right-3 top-1/2 -translate-y-1/2 disabled:!opacity-0"><ChevronIcon /></button>
          </>
        )}
      </div>
      {media.length > 1 && (
        <div className="no-bar mt-3 flex gap-3 overflow-x-auto p-1">
          {media.map((m, i) => (
            <button
              key={m.id} onClick={() => goTo(i)} aria-pressed={i === active}
              aria-label={`${m.kind === "video" ? "Ver video" : "Ver foto"} ${i + 1} de ${media.length}`}
              className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-white opacity-65 ring-iron transition duration-300 hover:opacity-100 aria-pressed:opacity-100 aria-pressed:ring-2"
            >
              {(m.thumb_path || m.kind === "image") && <img src={mediaUrl(m.thumb_path ?? m.path)} alt="" loading="lazy" className="h-full w-full object-cover" />}
              {m.kind === "video" && <span className="absolute inset-x-0 bottom-0 bg-iron/80 py-0.5 text-xs font-semibold text-white">Video</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
