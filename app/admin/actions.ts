"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/supabase-server";

/** Publica los cambios del panel en la tienda al instante. */
export async function refreshStore() {
  await requireAdmin();
  revalidatePath("/", "layout");
}
