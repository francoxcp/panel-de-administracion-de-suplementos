import { OrderList } from "@/components/admin/order-list";
import { requireAdmin } from "@/lib/supabase-server";
import type { Order } from "@/lib/types";

export default async function OrdersPage() {
  const supabase = await requireAdmin();
  const [orders, settings] = await Promise.all([
    supabase.from("orders").select("*, items:order_items(*)").order("created_at", { ascending: false }).limit(300),
    supabase.from("store_settings").select("name, whatsapp, currency").single(),
  ]);
  if (orders.error || settings.error) throw new Error("No se pudieron leer los pedidos");
  return <OrderList orders={orders.data as Order[]} store={settings.data} />;
}
