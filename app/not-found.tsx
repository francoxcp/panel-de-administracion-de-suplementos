import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-4 py-24">
      <h1 className="wide text-3xl">Esta página no existe</h1>
      <p className="mt-3">Puede que el producto ya no esté a la venta.</p>
      <Link href="/" className="btn btn-main mt-6">Ver el catálogo</Link>
    </main>
  );
}
