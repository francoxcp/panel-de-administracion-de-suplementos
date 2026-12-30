import { MAX_BYTES, MAX_SECONDS, planVideo } from "./video-plan";

export type PreparedMedia = {
  kind: "image" | "video";
  file: Blob;
  thumb: Blob | null;
  width: number;
  height: number;
  originalBytes: number;
  warning?: string;
};

const PHOTO_SIDE = 2400;
const THUMB_SIDE = 800;

/** Error con un texto pensado para mostrarse al administrador. */
export class MediaError extends Error {}

function draw(source: CanvasImageSource, w: number, h: number, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d")!;
  // Fondo blanco: una foto recortada con transparencia se ve igual en todos los navegadores.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

async function encode(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  const toBlob = (type: string, q: number) => new Promise<Blob | null>((ok) => canvas.toBlob(ok, type, q));
  const webp = await toBlob("image/webp", quality);
  if (webp?.type === "image/webp") return webp;
  // Safari no siempre codifica WebP y devuelve PNG, que pesa mucho más.
  const jpeg = await toBlob("image/jpeg", quality);
  if (!jpeg) throw new MediaError("No se pudo procesar la foto. Intenta con otra.");
  return jpeg;
}

async function preparePhoto(file: File): Promise<PreparedMedia> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new MediaError(`No se pudo abrir "${file.name}". Usa una foto JPG, PNG o WebP.`);
  }
  const { width, height } = bitmap;
  const full = draw(bitmap, width, height, PHOTO_SIDE);
  const small = draw(bitmap, width, height, THUMB_SIDE);
  bitmap.close();
  return {
    kind: "image",
    file: await encode(full, 0.9),
    thumb: await encode(small, 0.85),
    width: full.width,
    height: full.height,
    originalBytes: file.size,
  };
}

/** Toma un cuadro del video como portada. */
async function poster(blob: Blob): Promise<Blob | null> {
  const url = URL.createObjectURL(blob);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  try {
    const canvas = await new Promise<HTMLCanvasElement>((ok, fail) => {
      const timer = setTimeout(() => fail(new Error("tiempo agotado")), 10_000);
      video.onerror = () => { clearTimeout(timer); fail(new Error("no se pudo leer")); };
      video.onloadeddata = () => { video.currentTime = Math.min(0.5, video.duration / 2); };
      video.onseeked = () => {
        clearTimeout(timer);
        ok(draw(video, video.videoWidth, video.videoHeight, 1280));
      };
      video.src = url;
    });
    return await encode(canvas, 0.85);
  } catch {
    return null;
  } finally {
    video.removeAttribute("src");
    URL.revokeObjectURL(url);
  }
}

async function prepareVideo(file: File, onProgress: (fraction: number) => void): Promise<PreparedMedia> {
  // Se carga solo cuando se sube un video, para que el panel abra rápido.
  const { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output, Quality } =
    await import("mediabunny");
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack().catch(() => null);
    if (!track) throw new MediaError(`No se pudo abrir "${file.name}". Usa un video MP4 o MOV.`);
    const [width, height, seconds, codec] = await Promise.all([
      track.getDisplayWidth(), track.getDisplayHeight(), input.computeDuration(), track.getCodec(),
    ]);
    if (seconds > MAX_SECONDS) {
      throw new MediaError(`El video dura ${Math.round(seconds)} segundos. Recórtalo a ${MAX_SECONDS} o menos.`);
    }

    const plan = planVideo({ width, height, seconds, bytes: file.size, codec });
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
    const conversion = await Conversion.init({
      input,
      output,
      tags: {}, // quita ubicación y otros datos personales del archivo
      showWarnings: false,
      video: plan.copy
        ? {}
        : {
            width: plan.width, height: plan.height, fit: "contain", codec: "avc",
            quality: new Quality({ bitrate: plan.bitrate }), forceTranscode: true, keyFrameInterval: 2,
          },
      audio: { codec: "aac" },
    });
    if (!conversion.isValid || conversion.discardedTracks.some((d) => d.track === track)) {
      throw new MediaError("Este navegador no puede optimizar el video. Prueba con Chrome, Edge o Safari actualizado.");
    }
    conversion.onProgress = onProgress;
    await conversion.execute();

    const result = new Blob([output.target.buffer!], { type: "video/mp4" });
    if (result.size > MAX_BYTES) throw new MediaError("El video sigue siendo muy pesado. Recórtalo un poco.");
    const lostAudio = conversion.discardedTracks.some((d) => d.track.type === "audio");
    return {
      kind: "video",
      file: result,
      thumb: await poster(result),
      width: plan.copy ? width : plan.width,
      height: plan.copy ? height : plan.height,
      originalBytes: file.size,
      warning: lostAudio ? "Este video quedó sin sonido. Para conservarlo, súbelo desde Chrome o Safari." : undefined,
    };
  } catch (error) {
    if (error instanceof MediaError) throw error;
    console.error(error);
    throw new MediaError(`No se pudo optimizar "${file.name}". Prueba con otro video o desde otro navegador.`);
  } finally {
    input.dispose();
  }
}

export function prepareMedia(file: File, onProgress: (fraction: number) => void): Promise<PreparedMedia> {
  const isVideo = file.type.startsWith("video/") || /\.(mp4|mov|m4v|webm)$/i.test(file.name);
  return isVideo ? prepareVideo(file, onProgress) : preparePhoto(file);
}
