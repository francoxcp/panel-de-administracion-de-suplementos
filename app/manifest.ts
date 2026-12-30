import type { MetadataRoute } from "next";
import { getSettings } from "@/lib/store";

/** Permite agregar la tienda a la pantalla de inicio del teléfono. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const s = await getSettings();
  return {
    name: s.name, short_name: s.name, description: s.tagline, lang: "es", start_url: "/", display: "standalone",
    background_color: "#f5f6f8", theme_color: "#ffffff",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }, { src: "/icono-512.png", sizes: "512x512", type: "image/png" }],
  };
}
