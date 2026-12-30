"use client";

import { useState } from "react";

export function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) return await navigator.share({ title, url });
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // La persona cerró el menú de compartir.
    }
  }
  return <button onClick={share} className="btn btn-quiet mt-3 w-full"><span aria-live="polite">{copied ? "Enlace copiado" : "Compartir"}</span></button>;
}
