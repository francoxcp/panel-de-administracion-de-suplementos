"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-4 py-24">
      <h1 className="wide text-3xl">No se pudo cargar la página</h1>
      <p className="mt-3">Revisa tu conexión y vuelve a intentarlo.</p>
      <button onClick={reset} className="btn btn-main mt-6">Reintentar</button>
    </main>
  );
}
