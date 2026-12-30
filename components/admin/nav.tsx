"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { browserClient } from "@/lib/supabase-browser";

export function AdminNav({ pending }: { pending: number }) {
  const path = usePathname();
  const links = [
    { href: "/admin", label: "Productos", active: path === "/admin" || path.startsWith("/admin/productos") },
    { href: "/admin/pedidos", label: "Pedidos", active: path.startsWith("/admin/pedidos") },
    { href: "/admin/ajustes", label: "Ajustes", active: path.startsWith("/admin/ajustes") },
  ];
  async function leave() {
    await browserClient().auth.signOut();
    window.location.assign("/admin/entrar");
  }
  return (
    <header className="bg-iron text-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 px-4 py-2 sm:px-6">
        <nav aria-label="Panel" className="-ml-3 flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} aria-current={l.active ? "page" : undefined}
              className="flex min-h-11 items-center gap-1.5 rounded-md px-3 font-bold text-knurl aria-[current=page]:text-white aria-[current=page]:underline aria-[current=page]:decoration-4 aria-[current=page]:underline-offset-8">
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
