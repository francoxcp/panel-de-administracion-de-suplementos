import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function serverClient() {
  const store = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll: (list) => {
          try {
            list.forEach(({ name, value, options }) => store.set(name, value, options));
          } catch {
            // Los componentes de servidor no pueden escribir cookies; proxy.ts renueva la sesión.
          }
        },
      },
    },
  );
}

/** Para usar al inicio de cada página del panel. */
export async function requireAdmin() {
  const supabase = await serverClient();
  const { data } = await supabase.rpc("is_admin");
  if (data !== true) redirect("/admin/entrar");
  return supabase;
}
