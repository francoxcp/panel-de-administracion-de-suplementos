import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { getSettings } from "@/lib/store";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo" });

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    title: { default: s.name, template: `%s | ${s.name}` },
    description: s.tagline,
    openGraph: { siteName: s.name, locale: "es_CR", type: "website" },
  };
}

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" data-scroll-behavior="smooth" className={archivo.variable}>
      <body>{children}</body>
    </html>
  );
}
