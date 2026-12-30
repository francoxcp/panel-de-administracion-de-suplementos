import { ImageResponse } from "next/og";
import { getSettings } from "@/lib/store";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Portada de la tienda";
export const revalidate = 3600;

/** Imagen que aparece al compartir la tienda en WhatsApp y redes. */
export default async function Image() {
  const s = await getSettings();
  const ring = { display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 999 } as const;
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: 80, background: "#f7dedd", color: "#16202c" }}>
      <div style={{ display: "flex", flexDirection: "column", width: 580 }}>
        <div style={{ fontSize: 92, fontWeight: 700, letterSpacing: -3 }}>{s.name}</div>
        <div style={{ fontSize: 38, marginTop: 20, lineHeight: 1.3 }}>{s.tagline}</div>
      </div>
      <div style={{ ...ring, width: 420, height: 420, background: "#cf1b22" }}>
        <div style={{ ...ring, width: 290, height: 290, border: "6px solid #fff" }}>
          <div style={{ ...ring, width: 130, height: 130, background: "#e6eaef" }}><div style={{ ...ring, width: 64, height: 64, background: "#16202c" }} /></div>
        </div>
      </div>
    </div>,
    size,
  );
}
