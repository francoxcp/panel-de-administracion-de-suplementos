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
      <header className="sticky top-0 z-20 bg-white/85 backdrop-blur-md" style={{ viewTransitionName: "encabezado" }}>
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="wide truncate text-lg min-[360px]:text-xl">{settings.name}</Link>
          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            <AccountLink />
            <CartButton />
          </div>
        </div>
      </header>
      <main>{children}</main>
      <footer className="mt-28 bg-iron text-white">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-12 sm:grid-cols-2 sm:px-6">
          <div>
            <p className="wide text-lg">{settings.name}</p>
            {settings.delivery_info && (
              <p className="mt-2 max-w-md whitespace-pre-line text-knurl">{settings.delivery_info}</p>
            )}
          </div>
          {settings.whatsapp && (
            <p className="sm:text-right">
              <a className="font-bold underline underline-offset-4" href={whatsappUrl(settings.whatsapp, "Hola, tengo una duda.")}>
                Pregúntanos por WhatsApp
              </a>
            </p>
          )}
        </div>
      </footer>
      <CartDrawer settings={settings} />
    </CartProvider>
  );
}
