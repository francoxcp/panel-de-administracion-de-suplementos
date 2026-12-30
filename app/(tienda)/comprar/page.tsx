import type { Metadata } from "next";
import { Checkout } from "@/components/checkout";
import { getSettings } from "@/lib/store";

export const revalidate = 60;
export const metadata: Metadata = { title: "Comprar", robots: { index: false } };

export default async function CheckoutPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      <h1 className="wide text-3xl sm:text-4xl">Completa tu pedido</h1>
      <Checkout settings={await getSettings()} />
    </div>
  );
}
