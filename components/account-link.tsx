"use client";

import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase-browser";

/**
 * Lleva al panel; sin sesión, /admin pide el correo y la contraseña.
 * Aquí solo cambia el texto: el permiso se revisa en el servidor y en la base de datos.
 */
export function AccountLink() {
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let current = true;
    async function check() {
      const supabase = browserClient();
      const { data } = await supabase.auth.getSession();
      if (!data.session) return; // los clientes no generan ninguna consulta
      const { data: admin } = await supabase.rpc("is_admin");
      if (current) setIsAdmin(admin === true);
    }
    check().catch(() => {}); // sin conexión se queda en "Entrar"
    return () => { current = false; };
  }, []);

  return (
    <a href="/admin" className="inline-flex min-h-11 items-center rounded-full px-3 font-semibold transition-colors hover:bg-iron/8">
      {isAdmin ? "Panel" : "Entrar"}
    </a>
  );
}
