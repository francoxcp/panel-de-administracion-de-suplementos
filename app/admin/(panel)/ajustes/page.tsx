import { PasswordForm } from "@/components/admin/password-form";
import { SettingsForm } from "@/components/admin/settings-form";
import { fileSize } from "@/lib/format";
import { requireAdmin } from "@/lib/supabase-server";
import type { Category, Settings } from "@/lib/types";

export default async function SettingsPage() {
  const supabase = await requireAdmin();
  const [settings, categories, media] = await Promise.all([
    supabase.from("store_settings").select("*").single(),
    supabase.from("categories").select("*").order("position").order("name"),
    supabase.from("product_media").select("bytes").limit(10000),
  ]);
  if (settings.error || categories.error || media.error) throw new Error("No se pudieron leer los ajustes");
  const bytes = media.data.reduce((n, m) => n + m.bytes, 0);
  return (
    <>
      <SettingsForm settings={settings.data as Settings} categories={categories.data as Category[]} />
      <PasswordForm />
      <section className="mt-12 border-t border-knurl pt-6">
        <h2 className="text-xl font-bold">Espacio usado</h2>
        <p className="mt-1">{media.data.length === 0 ? "Aún no hay fotos ni videos." : `${fileSize(bytes)} en ${media.data.length} fotos y videos.`}</p>
      </section>
    </>
  );
}
