"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { refreshStore } from "@/app/admin/actions";
import { fileSize, mediaUrl, parsePrice, slugify } from "@/lib/format";
import { MediaError, prepareMedia, type PreparedMedia } from "@/lib/media";
import { browserClient } from "@/lib/supabase-browser";
import type { Category, Media, Product } from "@/lib/types";

type VariantDraft = { id: string; label: string; price: string; compare: string; stock: string; savedStock: string | null };
type MediaDraft = {
  id: string;
  kind: "image" | "video";
  preview: string | null;
  saved?: Media; // ya está en el almacén
  prepared?: PreparedMedia; // optimizado, falta subirlo
  progress?: number; // optimizándose
};

const emptyVariant = (): VariantDraft => ({ id: crypto.randomUUID(), label: "", price: "", compare: "", stock: "", savedStock: null });

export function ProductForm({ product, categories }: { product: Product | null; categories: Category[] }) {
  const router = useRouter();
  const [id] = useState(() => product?.id ?? crypto.randomUUID());
  const [variants, setVariants] = useState<VariantDraft[]>(() =>
    product?.variants.length
      ? product.variants.map((v) => ({
          id: v.id, label: v.label, price: String(v.price), compare: v.compare_at_price ? String(v.compare_at_price) : "",
          stock: String(v.stock), savedStock: String(v.stock),
        }))
      : [emptyVariant()],
  );
  const [media, setMedia] = useState<MediaDraft[]>(() =>
    (product?.media ?? []).map((m) => ({ id: m.id, kind: m.kind, saved: m, preview: m.thumb_path ? mediaUrl(m.thumb_path) : m.kind === "image" ? mediaUrl(m.path) : null })),
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  const [confirming, setConfirming] = useState(false);
  const previews = useRef<string[]>([]);
  const processing = media.some((m) => m.progress !== undefined);
  const busy = status !== "";

  useEffect(() => () => previews.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const patchVariant = (variantId: string, patch: Partial<VariantDraft>) =>
    setVariants((list) => list.map((v) => (v.id === variantId ? { ...v, ...patch } : v)));
  const patchMedia = (mediaId: string, patch: Partial<MediaDraft>) =>
    setMedia((list) => list.map((m) => (m.id === mediaId ? { ...m, ...patch } : m)));

  async function addFiles(files: File[]) {
    setErrors([]);
    const drafts = files.map((file) => ({
      file,
      draft: { id: crypto.randomUUID(), kind: /^video\//.test(file.type) || /\.(mp4|mov|m4v|webm)$/i.test(file.name) ? "video" : "image", preview: null, progress: 0 } as MediaDraft,
    }));
    setMedia((list) => [...list, ...drafts.map((d) => d.draft)]);
    // Uno por uno: un teléfono se queda sin memoria si procesa varios a la vez.
    for (const { file, draft } of drafts) {
      try {
        const prepared = await prepareMedia(file, (progress) => patchMedia(draft.id, { progress }));
        const preview = prepared.thumb ? URL.createObjectURL(prepared.thumb) : null;
        if (preview) previews.current.push(preview);
        patchMedia(draft.id, { prepared, preview, progress: undefined });
      } catch (error) {
        setMedia((list) => list.filter((m) => m.id !== draft.id));
        setErrors((list) => [...list, error instanceof MediaError ? error.message : `No se pudo agregar "${file.name}".`]);
      }
    }
  }

  function move(index: number, by: number) {
    setMedia((list) => {
      const next = [...list];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });
  }

  function validate() {
    const problems: string[] = [];
    variants.forEach((v, i) => {
      const where = variants.length > 1 ? ` de "${v.label || `presentación ${i + 1}`}"` : "";
      if (!(parsePrice(v.price) > 0)) problems.push(`Escribe el precio${where}.`);
      else if (v.compare.trim() && !(parsePrice(v.compare) > parsePrice(v.price))) problems.push(`El precio anterior${where} debe ser mayor que el precio actual.`);
      if (!/^\d+$/.test(v.stock.trim())) problems.push(`Escribe cuántas piezas tienes${where}. Si no hay, pon 0.`);
      if (variants.length > 1 && !v.label.trim()) problems.push(`Escribe el sabor o tamaño de la presentación ${i + 1}.`);
    });
    return problems;
  }

  async function upload(draft: MediaDraft): Promise<Media> {
    const supabase = browserClient();
    const { prepared } = draft;
    if (!prepared) throw new Error("archivo sin preparar");
    const put = async (name: string, blob: Blob) => {
      const ext = blob.type === "video/mp4" ? "mp4" : blob.type === "image/webp" ? "webp" : "jpg";
      const path = `${id}/${name}.${ext}`;
      const { error } = await supabase.storage.from("media").upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
      // Ya existe: quedó de un intento anterior que se cortó.
      if (error && !/exists/i.test(error.message)) throw error;
      return path;
    };
    const path = await put(draft.id, prepared.file);
    const thumb_path = prepared.thumb ? await put(`${draft.id}-mini`, prepared.thumb) : null;
    return {
      id: draft.id, kind: draft.kind, path, thumb_path, width: prepared.width, height: prepared.height,
      bytes: prepared.file.size + (prepared.thumb?.size ?? 0), position: 0,
    };
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const problems = validate();
    setErrors(problems);
    if (problems.length) return;

    try {
      const supabase = browserClient();
      const saved: Media[] = [];
      const pending = media.filter((m) => !m.saved).length;
      let done = 0;
      for (const draft of media) {
        if (draft.saved) {
          saved.push(draft.saved);
          continue;
        }
        setStatus(`Subiendo ${++done} de ${pending}…`);
        const uploaded = await upload(draft);
        patchMedia(draft.id, { saved: uploaded });
        saved.push(uploaded);
      }
      setStatus("Guardando…");
      const name = String(form.get("name")).trim();
      const { error } = await supabase.rpc("save_product", {
        p: {
          id,
          slug: product?.slug ?? slugify(name, id),
          name,
          brand: String(form.get("brand")).trim(),
          description: String(form.get("description")).trim(),
          category_id: String(form.get("category")) || null,
          active: form.get("active") === "on",
          featured: form.get("featured") === "on",
          variants: variants.map((v) => ({
            id: v.id, label: v.label.trim(), price: parsePrice(v.price),
            compare_at_price: v.compare.trim() ? parsePrice(v.compare) : null,
            stock: v.stock === v.savedStock ? null : Number(v.stock),
          })),
          media: saved,
        },
      });
      if (error) throw error;
      await removeFiles(new Set(saved.flatMap((m) => [m.path, m.thumb_path])));
      await refreshStore();
      router.push("/admin/productos");
      router.refresh();
    } catch (error) {
      console.error(error);
      setStatus("");
      setErrors(["No se pudo guardar. Revisa tu conexión y vuelve a tocar Guardar; no perderás lo que escribiste."]);
    }
  }

  /** Borra del almacén lo que ya no usa este producto, para no ocupar espacio. */
  async function removeFiles(keep: Set<string | null>) {
    const bucket = browserClient().storage.from("media");
    const { data } = await bucket.list(id, { limit: 1000 });
    const unused = (data ?? []).map((f) => `${id}/${f.name}`).filter((path) => !keep.has(path));
    if (unused.length) await bucket.remove(unused);
  }

  async function remove() {
    setStatus("Borrando…");
    const { error } = await browserClient().from("products").delete().eq("id", id);
    if (error) {
      setStatus("");
      return setErrors(["No se pudo borrar el producto. Inténtalo de nuevo."]);
    }
    await removeFiles(new Set());
    await refreshStore();
    router.push("/admin/productos");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl">
      <Link href="/admin/productos" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Volver a productos</Link>
      <h1 className="wide text-3xl">{product ? "Editar producto" : "Agregar producto"}</h1>

      <section className="mt-8">
        <h2 className="text-xl font-bold">Fotos y videos</h2>
        <p className="mt-1 text-steel">Se optimizan solos sin perder calidad visible. El primero es la portada. Videos de hasta 90 segundos.</p>
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {media.map((m, i) => (
            <li key={m.id} className="fade-in">
              <div className="relative aspect-square overflow-hidden rounded-2xl bg-white">
                {m.preview ? <img src={m.preview} alt={`${m.kind === "video" ? "Video" : "Foto"} ${i + 1}`} className="h-full w-full object-cover" /> : (
                  <span className="grid h-full place-items-center px-3 text-center font-semibold" role="status">
                    {m.progress === undefined ? "Video" : `Optimizando${m.kind === "video" ? ` ${Math.round(m.progress * 100)}%` : ""}…`}
                  </span>
                )}
                {i === 0 && m.progress === undefined && <span className="absolute left-2 top-2 rounded-full bg-plate-blue px-2.5 py-0.5 text-sm font-bold text-white">Portada</span>}
                {m.kind === "video" && m.preview && <span className="absolute inset-x-0 bottom-0 bg-iron/85 px-2 py-1 text-sm font-bold text-white">Video</span>}
              </div>
              {m.progress === undefined && (
                <div className="mt-1 flex items-center justify-between">
                  <div>
                    <button type="button" disabled={i === 0 || busy || processing} onClick={() => move(i, -1)} aria-label="Mover antes" className="h-11 w-9 text-xl font-bold disabled:opacity-25">←</button>
                    <button type="button" disabled={i === media.length - 1 || busy || processing} onClick={() => move(i, 1)} aria-label="Mover después" className="h-11 w-9 text-xl font-bold disabled:opacity-25">→</button>
                  </div>
                  <button type="button" disabled={busy} onClick={() => setMedia((list) => list.filter((x) => x.id !== m.id))} className="min-h-11 px-1 font-semibold text-plate-red underline underline-offset-4">Quitar</button>
                </div>
              )}
              {m.prepared && (
                <p className="text-sm text-steel">
                  {m.prepared.file.size < m.prepared.originalBytes * 0.95
                    ? `De ${fileSize(m.prepared.originalBytes)} a ${fileSize(m.prepared.file.size)}`
                    : fileSize(m.prepared.file.size)}
                </p>
              )}
              {m.prepared?.warning && <p className="text-sm font-semibold text-plate-red">{m.prepared.warning}</p>}
            </li>
          ))}
          <li>
            <label className="grid aspect-square cursor-pointer place-items-center rounded-2xl border-2 transition-colors border-dashed border-steel p-3 text-center font-bold hover:border-iron hover:bg-white has-focus-visible:outline-3 has-focus-visible:outline-plate-blue">
              Agregar fotos o videos
              <input type="file" multiple accept="image/*,video/*" disabled={busy || processing} className="sr-only"
                onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; void addFiles(files); }} />
            </label>
          </li>
        </ul>
      </section>

      <section className="mt-10 space-y-4">
        <h2 className="text-xl font-bold">Información</h2>
        <label className="block font-semibold">Nombre
          <input name="name" required maxLength={120} defaultValue={product?.name} placeholder="Ejemplo: Proteína de suero 2 kg" className="field mt-1 font-normal" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block font-semibold">Categoría
            <select name="category" defaultValue={product?.category_id ?? ""} className="field mt-1 font-normal">
              <option value="">Sin categoría</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="block font-semibold">Marca (opcional)
            <input name="brand" maxLength={60} defaultValue={product?.brand} className="field mt-1 font-normal" />
          </label>
        </div>
        <label className="block font-semibold">Descripción
          <textarea name="description" rows={6} maxLength={5000} defaultValue={product?.description} placeholder="Qué es, para qué sirve, cómo se usa, ingredientes o medidas." className="field mt-1 font-normal" />
        </label>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-bold">Precio y existencias</h2>
        <div className="mt-4 space-y-4">
          {variants.map((v, i) => (
            <div key={v.id} className="grid grid-cols-2 gap-4 fade-in rounded-2xl bg-white p-4 sm:grid-cols-3">
              {(variants.length > 1 || v.label) && (
                <div className="col-span-2 flex items-end gap-3 sm:col-span-3">
                  <label className="block flex-1 font-semibold">Sabor o tamaño
                    <input value={v.label} maxLength={60} onChange={(e) => patchVariant(v.id, { label: e.target.value })} placeholder="Ejemplo: Chocolate, 2 kg" className="field mt-1 font-normal" />
                  </label>
                  {variants.length > 1 && (
                    <button type="button" onClick={() => setVariants((list) => list.filter((x) => x.id !== v.id))} aria-label={`Quitar presentación ${i + 1}`} className="min-h-11 font-semibold text-plate-red underline underline-offset-4">Quitar</button>
                  )}
                </div>
              )}
              <label className="block font-semibold">Precio
                <input value={v.price} inputMode="decimal" onChange={(e) => patchVariant(v.id, { price: e.target.value })} className="field tabular mt-1 font-normal" />
              </label>
              <label className="block font-semibold">Piezas disponibles
                <input value={v.stock} inputMode="numeric" onChange={(e) => patchVariant(v.id, { stock: e.target.value })} className="field tabular mt-1 font-normal" />
              </label>
              <label className="col-span-2 block font-semibold sm:col-span-1">Precio anterior (si hay oferta)
                <input value={v.compare} inputMode="decimal" onChange={(e) => patchVariant(v.id, { compare: e.target.value })} className="field tabular mt-1 font-normal" />
              </label>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setVariants((list) => [...list, { ...emptyVariant(), price: list.at(-1)?.price ?? "" }])} className="btn btn-quiet mt-4">
          Agregar otro sabor o tamaño
        </button>
      </section>

      <section className="mt-10 space-y-1">
        <h2 className="text-xl font-bold">En la tienda</h2>
        <label className="flex min-h-11 items-center gap-3 font-semibold">
          <input name="active" type="checkbox" defaultChecked={product?.active ?? true} className="switch" /> Mostrar en la tienda
        </label>
        <label className="flex min-h-11 items-center gap-3 font-semibold">
          <input name="featured" type="checkbox" defaultChecked={product?.featured} className="switch" /> Destacar al inicio del catálogo
        </label>
      </section>

      {product && (
        <section className="mt-10 border-t border-knurl pt-6">
          {confirming ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="w-full font-semibold">Se borrará el producto con sus fotos y videos. No se puede deshacer.</p>
              <button type="button" disabled={busy} onClick={remove} className="btn btn-main">Borrar producto</button>
              <button type="button" disabled={busy} onClick={() => setConfirming(false)} className="btn btn-quiet">Conservar</button>
            </div>
          ) : (
            <button type="button" disabled={busy} onClick={() => setConfirming(true)} className="min-h-11 font-semibold text-plate-red underline underline-offset-4">Borrar producto</button>
          )}
        </section>
      )}

      <div className="fixed inset-x-0 bottom-0 z-10 bg-white/95 shadow-[0_-6px_24px_rgb(22_32_44/0.1)] backdrop-blur">
        <div className="mx-auto flex max-w-3xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-end">
          {errors.length > 0 && (
            <ul role="alert" className="max-h-32 flex-1 overflow-y-auto font-semibold text-plate-red">{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
          )}
          <button disabled={busy || processing} className="btn btn-main shrink-0 sm:min-w-52">
            {status || (processing ? "Optimizando archivos…" : "Guardar producto")}
          </button>
        </div>
      </div>
    </form>
  );
}
