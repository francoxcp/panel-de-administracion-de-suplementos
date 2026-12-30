"use client";

import { useState } from "react";
import { browserClient } from "@/lib/supabase-browser";

export default function LoginPage() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    const supabase = browserClient();
    const { error: failure } = await supabase.auth.signInWithPassword({
      email: String(form.get("email")).trim(),
      password: String(form.get("password")),
    });
    if (failure) {
      setBusy(false);
      return setError(failure.code === "invalid_credentials" ? "El correo o la contraseña no coinciden." : "No se pudo entrar. Revisa tu conexión e inténtalo de nuevo.");
    }
    const { data: isAdmin } = await supabase.rpc("is_admin");
    if (!isAdmin) {
      await supabase.auth.signOut();
      setBusy(false);
      return setError("Esta cuenta no administra la tienda.");
    }
    window.location.assign("/admin");
  }

  return (
    <main className="mx-auto max-w-sm px-4 pt-[14vh]">
      <h1 className="wide text-3xl">Entrar al panel</h1>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block font-semibold">Correo
          <input name="email" type="email" required autoComplete="username" className="field mt-1 font-normal" />
        </label>
        <label className="block font-semibold">Contraseña
          <input name="password" type="password" required autoComplete="current-password" className="field mt-1 font-normal" />
        </label>
        {error && <p role="alert" className="font-semibold text-plate-red">{error}</p>}
        <button disabled={busy} className="btn btn-main w-full">{busy ? "Entrando…" : "Entrar"}</button>
      </form>
      <a href="/" className="mt-4 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Volver a la tienda</a>
    </main>
  );
}
