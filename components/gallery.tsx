"use client";

import { useState } from "react";
import { mediaUrl } from "@/lib/format";
import type { Media } from "@/lib/types";

export function Gallery({ media, name }: { media: Media[]; name: string }) {
  const [index, setIndex] = useState(0);
  const current = media[index];
  if (!current) return <div className="grid aspect-square place-items-center rounded bg-white text-steel">Sin foto</div>;

  return (
    <div className="min-w-0">
      <div className="aspect-square overflow-hidden rounded bg-white">
        {current.kind === "video" ? (
          <video
            key={current.id} src={mediaUrl(current.path)} poster={current.thumb_path ? mediaUrl(current.thumb_path) : undefined}
            controls playsInline preload="metadata" className="h-full w-full bg-iron object-contain" aria-label={`Video de ${name}`}
          />
        ) : (
          <a href={mediaUrl(current.path)} target="_blank" rel="noreferrer" aria-label="Ver la foto en tamaño completo">
            <img
              key={current.id}
              src={mediaUrl(current.path)}
              srcSet={current.thumb_path ? `${mediaUrl(current.thumb_path)} ${Math.round(current.width * Math.min(1, 800 / Math.max(current.width, current.height)))}w, ${mediaUrl(current.path)} ${current.width}w` : undefined}
              sizes="(min-width: 1024px) 700px, 100vw"
              alt={name} fetchPriority="high" className="h-full w-full object-contain"
            />
          </a>
        )}
      </div>
      {media.length > 1 && (
        <div className="mt-3 flex gap-3 overflow-x-auto p-1">
          {media.map((m, i) => (
            <button
              key={m.id} onClick={() => setIndex(i)} aria-pressed={i === index}
              aria-label={`${m.kind === "video" ? "Ver video" : "Ver foto"} ${i + 1} de ${media.length}`}
              className="relative h-20 w-20 shrink-0 overflow-hidden rounded bg-white ring-knurl aria-pressed:ring-2 aria-pressed:ring-iron"
            >
              {(m.thumb_path || m.kind === "image") && (
                <img src={mediaUrl(m.thumb_path ?? m.path)} alt="" loading="lazy" className="h-full w-full object-cover" />
              )}
              {m.kind === "video" && (
                <span className="absolute inset-x-0 bottom-0 bg-iron/85 py-0.5 text-xs font-bold text-white">Video</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
