"use client";

import Link from "next/link";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { browserClient } from "@/lib/supabase-browser";

export function AdminNav({ pending }: { pending: number }) {
  const path = usePathname();
  const links = [
    { href: "/admin", label: "Inicio", active: path === "/admin" },
    { href: "/admin/productos", label: "Productos", active: path.startsWith("/admin/productos") },
    { href: "/admin/pedidos", label: "Pedidos", active: path.startsWith("/admin/pedidos") },
    { href: "/admin/ajustes", label: "Ajustes", active: path.startsWith("/admin/ajustes") },
  ];
  // Los pedidos nuevos aparecen solos mientras el panel está abierto.
  const router = useRouter();
  const watching = path === "/admin" || path === "/admin/pedidos";
  useEffect(() => {
    if (!watching) return;
    const timer = setInterval(() => { if (!document.hidden) router.refresh(); }, 60_000);
    return () => clearInterval(timer);
  }, [watching, router]);

  async function leave() {
    await browserClient().auth.signOut();
    window.location.assign("/admin/entrar");
  }
  return (
    <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 px-4 py-2 sm:px-6">
        <nav aria-label="Panel" className="no-bar -mx-2 flex max-w-full overflow-x-auto">
          {links.map((l) => (
            <Link key={l.href} href={l.href} aria-current={l.active ? "page" : undefined}
              className="flex min-h-11 items-center gap-1.5 rounded-full px-3 font-semibold sm:px-4 transition-colors duration-300 hover:bg-iron/8 aria-[current=page]:bg-iron aria-[current=page]:text-white">
              {l.label}
              {l.href === "/admin/pedidos" && pending > 0 && (
                <span className="tabular rounded-full bg-plate-red px-2 text-sm text-white" aria-label={`${pending} pendientes`}>{pending}</span>
              )}
            </Link>
          ))}
        </nav>
        <div className="flex gap-4 text-sm">
          <a href="/" target="_blank" className="flex min-h-11 items-center underline underline-offset-4">Ver tienda</a>
          <button onClick={leave} className="min-h-11 underline underline-offset-4">Salir</button>
        </div>
      </div>
    </header>
  );
}
