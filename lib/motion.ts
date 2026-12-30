"use client";

import { useEffect, useRef } from "react";
import { flushSync } from "react-dom";

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Hace aparecer un elemento cuando la página llega a él. Lo que ya está a la vista no se toca. */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion() || el.getBoundingClientRect().top < window.innerHeight) return;
    el.dataset.reveal = "wait";
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      el.dataset.reveal = "in";
      observer.disconnect();
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      delete el.dataset.reveal;
    };
  }, []);
  return ref;
}

/** Aplica un cambio animando cada elemento a su nueva posición, si el navegador puede. */
export function animateChange(update: () => void) {
  if (!document.startViewTransition || reducedMotion()) return update();
  document.startViewTransition(() => flushSync(update));
}
