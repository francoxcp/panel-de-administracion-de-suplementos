import { AdminNav } from "@/components/admin/nav";
import { requireAdmin } from "@/lib/supabase-server";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const supabase = await requireAdmin();
  const { count } = await supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "pendiente");
  return (
    <>
      <AdminNav pending={count ?? 0} />
      <main className="mx-auto max-w-5xl px-4 py-8 pb-28 sm:px-6">{children}</main>
    </>
  );
}
