import Link from "next/link";
import { AccountLink } from "@/components/account-link";
import { CartProvider } from "@/components/cart";
import { CartButton, CartDrawer } from "@/components/cart-drawer";
import { getSettings } from "@/lib/store";
import { whatsappUrl } from "@/lib/format";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  return (
    <CartProvider>
      <a href="#contenido" className="btn btn-main sr-only !fixed left-3 top-2 z-30 focus:not-sr-only">Saltar al contenido</a>
      <header className="sticky top-0 z-20 bg-white/85 backdrop-blur-md" style={{ viewTransitionName: "encabezado" }}>
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="wide truncate text-lg min-[360px]:text-xl">{settings.name}</Link>
          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            <AccountLink />
            <CartButton />
          </div>
        </div>
      </header>
      <main id="contenido">{children}</main>
      <footer className="mt-28 bg-iron text-white">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-12 sm:grid-cols-2 sm:px-6">
          <div>
            <p className="wide text-lg">{settings.name}</p>
            {settings.delivery_info && (
              <p className="mt-2 max-w-md whitespace-pre-line text-knurl">{settings.delivery_info}</p>
            )}
          </div>
          <div className="flex flex-col gap-1 sm:items-end">
            <Link className="inline-flex min-h-11 items-center underline-offset-4 hover:underline" href="/ayuda">Entregas, pagos y cambios</Link>
            <Link className="inline-flex min-h-11 items-center underline-offset-4 hover:underline" href="/ayuda#privacidad">Privacidad</Link>
          {settings.whatsapp && (
            <p>
              <a className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4" href={whatsappUrl(settings.whatsapp, "Hola, tengo una duda.")}>
                Pregúntanos por WhatsApp
              </a>
            </p>
          )}
          </div>
        </div>
      </footer>
      <CartDrawer currency={settings.currency} />
    </CartProvider>
  );
}
