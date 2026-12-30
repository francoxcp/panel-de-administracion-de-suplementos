"use client";

import { useState } from "react";
import { browserClient } from "@/lib/supabase-browser";

export function PasswordForm() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const current = String(form.get("current"));
    const next = String(form.get("next"));
    const fail = (text: string) => { setBusy(false); setMessage({ ok: false, text }); };
    if (next.length < 10) return fail("La contraseña nueva debe tener al menos 10 caracteres.");
    if (next !== String(form.get("repeat"))) return fail("Las dos contraseñas nuevas no coinciden.");

    setBusy(true);
    setMessage(null);
    const { auth } = browserClient();
    const { data } = await auth.getUser();
    // Pedir la actual evita que alguien la cambie desde un teléfono que quedó abierto.
    const check = await auth.signInWithPassword({ email: data.user?.email ?? "", password: current });
    if (check.error) return fail(check.error.code === "invalid_credentials" ? "La contraseña actual no es correcta." : "No se pudo revisar la contraseña. Inténtalo de nuevo.");
    const { error } = await auth.updateUser({ password: next });
    if (error) return fail(error.code === "same_password" ? "Escribe una contraseña distinta de la actual." : error.code === "weak_password" ? "Esa contraseña es fácil de adivinar. Usa otra." : "No se pudo cambiar la contraseña. Inténtalo de nuevo.");
    await auth.signOut({ scope: "others" });
    element.reset();
    setBusy(false);
    setMessage({ ok: true, text: "Contraseña cambiada. Se cerró la sesión en los demás dispositivos." });
  }

  return (
    <form onSubmit={submit} className="mt-12 max-w-2xl border-t border-knurl pt-6">
      <h2 className="text-xl font-bold">Cambiar contraseña</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <label className="block font-semibold">Actual
          <input name="current" type="password" required autoComplete="current-password" className="field mt-1 font-normal" />
        </label>
        <label className="block font-semibold">Nueva
          <input name="next" type="password" required autoComplete="new-password" className="field mt-1 font-normal" />
        </label>
        <label className="block font-semibold">Repite la nueva
          <input name="repeat" type="password" required autoComplete="new-password" className="field mt-1 font-normal" />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <button disabled={busy} className="btn btn-quiet">{busy ? "Cambiando…" : "Cambiar contraseña"}</button>
        {message && <p role={message.ok ? "status" : "alert"} className={`font-semibold ${message.ok ? "text-plate-green" : "text-plate-red"}`}>{message.text}</p>}
      </div>
    </form>
  );
}
